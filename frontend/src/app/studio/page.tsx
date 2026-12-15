import { StudioEditor } from '@/components/studio/StudioEditor';
import { getStorefrontTemplateById } from '@/builder/templates';
import { loadPersistedPage } from '@/lib/pagePersistence';

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ store?: string; page?: string; template?: string }>;
}) {
  const params = await searchParams;
  const storeSlug = params.store?.trim() || 'demo-store';
  const pageSlug = params.page?.trim() || 'home';
  const template = params.template ? getStorefrontTemplateById(params.template) : undefined;

  const initialDoc = template
    ? template.buildDocument(storeSlug, pageSlug)
    : await loadPersistedPage(storeSlug, pageSlug);

  return <StudioEditor initialDoc={initialDoc} />;
}
