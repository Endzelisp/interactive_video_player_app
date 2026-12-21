import { NextResponse } from 'next/server';
import {
  getSupabaseServerClient,
  isUuid,
  supabaseNotConfiguredResponse,
} from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(supabaseNotConfiguredResponse(), { status: 503 });
  }

  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: 'Invalid video ID.' }, { status: 400 });
  }

  const { count, error: countError } = await supabase
    .from('activities')
    .select('id', { count: 'exact', head: true })
    .eq('video_id', id);

  if (countError) {
    return NextResponse.json(
      { error: countError.message || 'Could not verify video usage.' },
      { status: 500 },
    );
  }

  if ((count ?? 0) > 0) {
    return NextResponse.json(
      {
        error: `This video is linked to ${count} activit${count === 1 ? 'y' : 'ies'}. Remove or reassign those activities first.`,
      },
      { status: 409 },
    );
  }

  const { error } = await supabase.from('videos').delete().eq('id', id);
  if (error) {
    return NextResponse.json(
      { error: error.message || 'Could not delete video from Supabase.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
