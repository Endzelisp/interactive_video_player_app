import { redirect } from 'next/navigation';

interface LegacyEditPageProps {
  params: Promise<{ id: string }>;
}

export default async function LegacyEditActivityRedirect({
  params,
}: LegacyEditPageProps) {
  const { id } = await params;
  redirect(`/admin/activities/${encodeURIComponent(id)}/edit`);
}
