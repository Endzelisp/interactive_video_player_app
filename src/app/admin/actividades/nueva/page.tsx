import { redirect } from 'next/navigation';

export default function LegacyNewActivityRedirect() {
  redirect('/admin/activities/new');
}
