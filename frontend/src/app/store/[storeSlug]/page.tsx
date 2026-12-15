import { NodeRenderer } from '@/builder/renderer';
import { loadPersistedPage } from '@/lib/pagePersistence';

export default async function StorefrontPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;
  const pageDoc = await loadPersistedPage(storeSlug, 'home');
  return <NodeRenderer node={pageDoc.root} />;
}
