import { ActivityBuilderView } from '@/components/views/ActivityBuilderView';

interface EditActivityPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditActivityPage({
  params,
}: EditActivityPageProps) {
  const { id } = await params;
  return <ActivityBuilderView activityId={decodeURIComponent(id)} />;
}
