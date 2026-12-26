import { redirect } from 'next/navigation';
import { callArriRpc } from '@/lib/arriRpc';
import { getServerSession } from '@/lib/auth';
import {
  DashboardClient,
  type DashboardStore,
} from '@/components/dashboard/DashboardClient';

export default async function DashboardPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/login?next=/dashboard');
  }

  const data = await callArriRpc<{
    ok: boolean;
    stores: DashboardStore[];
  }>('stores/listByCustomer', { token: session.token });

  return (
    <DashboardClient
      user={session.user}
      initialStores={data?.ok ? data.stores : []}
    />
  );
}
