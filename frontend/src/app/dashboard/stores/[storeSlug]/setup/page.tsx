import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth';
import { StoreSetupClient } from '@/components/dashboard/StoreSetupClient';

export default async function StoreSetupPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeSlug: string }>;
  searchParams: Promise<{ name?: string }>;
}) {
  const { storeSlug } = await params;
  const query = await searchParams;

  const session = await getServerSession();
  if (!session) {
    redirect(
      `/login?next=${encodeURIComponent(`/dashboard/stores/${storeSlug}/setup`)}`
    );
  }

  const displayName =
    query.name?.trim() ||
    storeSlug
      .split('-')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ') ||
    storeSlug;

  return <StoreSetupClient storeSlug={storeSlug} storeName={displayName} />;
}
