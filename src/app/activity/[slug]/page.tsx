import { StudentActivityView } from '@/components/views/StudentActivityView';

interface ActivityPageProps {
  params: Promise<{ slug: string }>;
}

export default async function ActivityPage({ params }: ActivityPageProps) {
  const { slug } = await params;
  return <StudentActivityView slug={decodeURIComponent(slug)} />;
}
