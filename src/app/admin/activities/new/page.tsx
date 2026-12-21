import { ActivityBuilderView } from '@/components/views/ActivityBuilderView';

interface NewActivityPageProps {
  searchParams: Promise<{ videoId?: string }>;
}

export default async function NewActivityPage({
  searchParams,
}: NewActivityPageProps) {
  const { videoId } = await searchParams;
  return <ActivityBuilderView preselectedVideoId={videoId} />;
}
