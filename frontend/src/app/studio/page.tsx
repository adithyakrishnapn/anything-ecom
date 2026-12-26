import { redirect } from 'next/navigation';
import { StudioEditor } from '@/components/studio/StudioEditor';
import { getStorefrontTemplateById } from '@/builder/templates';
import { getServerSession } from '@/lib/auth';
import { loadPersistedPage } from '@/lib/pagePersistence';

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ store?: string; page?: string; template?: string }>;
}) {
  const params = await searchParams;
  const storeSlug = params.store?.trim() || 'demo-store';
  const pageSlug = params.page?.trim() || 'home';

  const session = await getServerSession();
  if (!session) {
    const qs = new URLSearchParams({ store: storeSlug, page: pageSlug });
    if (params.template) qs.set('template', params.template);
    redirect(`/login?next=${encodeURIComponent(`/studio?${qs.toString()}`)}`);
  }

  const template = params.template ? getStorefrontTemplateById(params.template) : undefined;

  const initialDoc = template
    ? template.buildDocument(storeSlug, pageSlug)
    : await loadPersistedPage(storeSlug, pageSlug);

  return <StudioEditor initialDoc={initialDoc} />;
}
