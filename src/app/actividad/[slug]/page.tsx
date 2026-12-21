import { redirect } from 'next/navigation';

interface LegacyActivityPageProps {
  params: Promise<{ slug: string }>;
}

export default async function LegacyActivityRedirect({
  params,
}: LegacyActivityPageProps) {
  const { slug } = await params;
  redirect(`/activity/${encodeURIComponent(slug)}`);
}
