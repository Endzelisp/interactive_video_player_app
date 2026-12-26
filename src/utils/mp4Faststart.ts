/**
 * Lossless client-side MP4/MOV/M4V "faststart" optimizer (equivalent to
 * `qt-faststart` / FFmpeg `-movflags +faststart` / HandBrake "Web Optimized").
 *
 * Moves the top-level `moov` index box before `mdat` and shifts every `stco`
 * and `co64` chunk offset accordingly without re-encoding or loading `mdat`
 * into JS memory (uses zero-copy `Blob.slice` parts).
 *
 * If the file is already faststart, is not a standard non-fragmented MP4/MOV,
 * or contains any unexpected structure, the original Blob is returned safely.
 */

export type FaststartReason =
  | 'optimized'
  | 'already_faststart'
  | 'unsupported_format'
  | 'fragmented_mp4'
  | 'missing_boxes'
  | 'offset_overflow'
  | 'invalid_structure'
  | 'error';

export interface FaststartResult {
  blob: Blob;
  optimized: boolean;
  reason: FaststartReason;
}

interface BoxHeader {
  type: string;
  start: number;
  end: number;
  size: number;
  headerSize: number;
}

const CONTAINER_BOX_TYPES = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);
const VALID_FOURCC_RE = /^[a-zA-Z0-9 _.-]{4}$/;
const MAX_MOOV_BYTES = 64 * 1024 * 1024; // Safety cap: 64 MB metadata index
const MAX_UINT32 = BigInt(0xffffffff);
const MIN_HEADER_BYTES = 16;

function readFourCC(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}

function isLikelyMp4OrMov(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  if (
    mime === 'video/mp4' ||
    mime === 'video/quicktime' ||
    mime === 'video/x-m4v' ||
    mime === 'application/mp4'
  ) {
    return true;
  }
  return /\.(mp4|m4v|mov)$/i.test(file.name || '');
}

async function parseTopLevelBoxes(file: File): Promise<BoxHeader[] | null> {
  const boxes: BoxHeader[] = [];
  const fileSize = file.size;
  let offset = 0;

  // Hard guard against malformed files creating huge loops.
  const MAX_TOP_LEVEL_BOXES = 1024;

  while (offset < fileSize) {
    if (boxes.length >= MAX_TOP_LEVEL_BOXES) return null;
    if (offset + 8 > fileSize) return null;

    const headLen = Math.min(MIN_HEADER_BYTES, fileSize - offset);
    const headBuf = await file.slice(offset, offset + headLen).arrayBuffer();
    const view = new DataView(headBuf);

    const size32 = view.getUint32(0, false);
    const type = readFourCC(view, 4);

    if (!VALID_FOURCC_RE.test(type)) {
      return null;
    }

    let boxSize: number;
    let headerSize: number;

    if (size32 === 1) {
      if (headLen < 16) return null;
      const extSize = view.getBigUint64(8, false);
      if (extSize < BigInt(16) || extSize > BigInt(Number.MAX_SAFE_INTEGER)) {
        return null;
      }
      boxSize = Number(extSize);
      headerSize = 16;
    } else if (size32 === 0) {
      boxSize = fileSize - offset;
      headerSize = 8;
    } else {
      boxSize = size32;
      headerSize = 8;
    }

    if (boxSize < headerSize || offset + boxSize > fileSize) {
      return null;
    }

    boxes.push({
      type,
      start: offset,
      end: offset + boxSize,
      size: boxSize,
      headerSize,
    });

    offset += boxSize;
  }

  return offset === fileSize ? boxes : null;
}

function findContainingBoxIndex(boxes: BoxHeader[], byteOffset: bigint): number {
  for (let i = 0; i < boxes.length; i += 1) {
    if (byteOffset >= BigInt(boxes[i].start) && byteOffset < BigInt(boxes[i].end)) {
      return i;
    }
  }
  return -1;
}

interface PatchContext {
  view: DataView;
  boxes: BoxHeader[];
  insertIndex: number;
  moovIndex: number;
  shift: bigint;
  updatedOffsets: number;
  error: FaststartReason | null;
}

function patchOffsetsRecursive(ctx: PatchContext, start: number, end: number): void {
  let offset = start;

  while (offset < end && ctx.error === null) {
    if (offset + 8 > end) {
      ctx.error = 'invalid_structure';
      return;
    }

    const size32 = ctx.view.getUint32(offset, false);
    const type = readFourCC(ctx.view, offset + 4);

    let boxSize: number;
    let headerSize: number;

    if (size32 === 1) {
      if (offset + 16 > end) {
        ctx.error = 'invalid_structure';
        return;
      }
      const extSize = ctx.view.getBigUint64(offset + 8, false);
      if (extSize < BigInt(16) || extSize > BigInt(end - offset)) {
        ctx.error = 'invalid_structure';
        return;
      }
      boxSize = Number(extSize);
      headerSize = 16;
    } else if (size32 === 0) {
      boxSize = end - offset;
      headerSize = 8;
    } else {
      boxSize = size32;
      headerSize = 8;
    }

    if (boxSize < headerSize || offset + boxSize > end) {
      ctx.error = 'invalid_structure';
      return;
    }

    const payloadStart = offset + headerSize;
    const boxEnd = offset + boxSize;

    if (CONTAINER_BOX_TYPES.has(type)) {
      patchOffsetsRecursive(ctx, payloadStart, boxEnd);
    } else if (type === 'stco' || type === 'co64') {
      if (payloadStart + 8 > boxEnd) {
        ctx.error = 'invalid_structure';
        return;
      }
      const version = ctx.view.getUint8(payloadStart);
      if (version !== 0) {
        ctx.error = 'invalid_structure';
        return;
      }
      const entryCount = ctx.view.getUint32(payloadStart + 4, false);
      const entrySize = type === 'stco' ? 4 : 8;
      const entriesStart = payloadStart + 8;

      if (entriesStart + entryCount * entrySize > boxEnd) {
        ctx.error = 'invalid_structure';
        return;
      }

      for (let i = 0; i < entryCount; i += 1) {
        const entryPos = entriesStart + i * entrySize;
        const originalOffset =
          type === 'stco'
            ? BigInt(ctx.view.getUint32(entryPos, false))
            : ctx.view.getBigUint64(entryPos, false);

        const ownerIdx = findContainingBoxIndex(ctx.boxes, originalOffset);
        if (ownerIdx === -1) {
          ctx.error = 'invalid_structure';
          return;
        }

        const shouldShift = ownerIdx >= ctx.insertIndex && ownerIdx < ctx.moovIndex;
        if (!shouldShift) {
          continue;
        }

        const shiftedOffset = originalOffset + ctx.shift;
        if (type === 'stco') {
          if (shiftedOffset > MAX_UINT32) {
            ctx.error = 'offset_overflow';
            return;
          }
          ctx.view.setUint32(entryPos, Number(shiftedOffset), false);
        } else {
          ctx.view.setBigUint64(entryPos, shiftedOffset, false);
        }
        ctx.updatedOffsets += 1;
      }
    }

    offset = boxEnd;
  }
}

export async function optimizeMp4ForWeb(file: File): Promise<FaststartResult> {
  if (!isLikelyMp4OrMov(file)) {
    return { blob: file, optimized: false, reason: 'unsupported_format' };
  }

  try {
    const boxes = await parseTopLevelBoxes(file);
    if (!boxes || boxes.length < 2) {
      return { blob: file, optimized: false, reason: 'invalid_structure' };
    }

    if (boxes.some((b) => b.type === 'moof' || b.type === 'mfra' || b.type === 'sidx')) {
      return { blob: file, optimized: false, reason: 'fragmented_mp4' };
    }

    const moovIndices = boxes
      .map((b, idx) => (b.type === 'moov' ? idx : -1))
      .filter((idx) => idx !== -1);
    const firstMdatIndex = boxes.findIndex((b) => b.type === 'mdat');

    if (moovIndices.length !== 1 || firstMdatIndex === -1) {
      return { blob: file, optimized: false, reason: 'missing_boxes' };
    }

    const moovIndex = moovIndices[0];
    if (moovIndex < firstMdatIndex) {
      return { blob: file, optimized: false, reason: 'already_faststart' };
    }

    const moovBox = boxes[moovIndex];
    if (moovBox.size > MAX_MOOV_BYTES) {
      return { blob: file, optimized: false, reason: 'invalid_structure' };
    }

    const insertIndex = boxes[0].type === 'ftyp' ? 1 : 0;
    const insertOffset = insertIndex === 1 ? boxes[0].end : 0;

    // Copy only the small `moov` metadata atom into memory.
    const moovBuffer = await file.slice(moovBox.start, moovBox.end).arrayBuffer();
    const moovView = new DataView(moovBuffer);

    const ctx: PatchContext = {
      view: moovView,
      boxes,
      insertIndex,
      moovIndex,
      shift: BigInt(moovBox.size),
      updatedOffsets: 0,
      error: null,
    };

    patchOffsetsRecursive(ctx, 0, moovBuffer.byteLength);

    if (ctx.error !== null) {
      return { blob: file, optimized: false, reason: ctx.error };
    }

    if (ctx.updatedOffsets === 0) {
      return { blob: file, optimized: false, reason: 'invalid_structure' };
    }

    // Assemble zero-copy Blob parts so large `mdat` streams stay on disk.
    const parts: BlobPart[] = [];
    if (insertOffset > 0) {
      parts.push(file.slice(0, insertOffset));
    }
    parts.push(moovBuffer);
    parts.push(file.slice(insertOffset, moovBox.start));
    if (moovBox.end < file.size) {
      parts.push(file.slice(moovBox.end, file.size));
    }

    const optimizedBlob = new Blob(parts, {
      type: file.type || 'video/mp4',
    });

    if (optimizedBlob.size !== file.size) {
      return { blob: file, optimized: false, reason: 'invalid_structure' };
    }

    return {
      blob: optimizedBlob,
      optimized: true,
      reason: 'optimized',
    };
  } catch {
    return { blob: file, optimized: false, reason: 'error' };
  }
}
