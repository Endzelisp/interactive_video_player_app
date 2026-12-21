import { NextResponse } from 'next/server';
import {
  getSupabaseServerClient,
  isUuid,
  supabaseNotConfiguredResponse,
} from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(supabaseNotConfiguredResponse(), { status: 503 });
  }

  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: 'Invalid activity ID.' }, { status: 400 });
  }

  let body: { is_published?: unknown };
  try {
    body = (await request.json()) as { is_published?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  if (typeof body.is_published !== 'boolean') {
    return NextResponse.json(
      { error: 'is_published must be a boolean.' },
      { status: 400 },
    );
  }

  const { data, error } = await supabase
    .from('activities')
    .update({ is_published: body.is_published })
    .eq('id', id)
    .select('id, is_published')
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || 'Could not update activity status.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ activity: data });
}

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
    return NextResponse.json({ error: 'Invalid activity ID.' }, { status: 400 });
  }

  const { error } = await supabase.from('activities').delete().eq('id', id);
  if (error) {
    return NextResponse.json(
      { error: error.message || 'Could not delete activity from Supabase.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
