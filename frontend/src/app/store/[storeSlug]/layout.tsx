import type { ReactNode } from 'react';
import { GoogleAnalytics } from '@/components/analytics/GoogleAnalytics';
import { getStoreSeoBundle } from '@/lib/seoPersistence';

export default async function StoreLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;
  const { global } = await getStoreSeoBundle(storeSlug);

  return (
    <>
      <GoogleAnalytics measurementId={global.ga4MeasurementId} />
      {children}
    </>
  );
}
