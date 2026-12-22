'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';

export function GoogleAnalytics({ measurementId }: { measurementId?: string }) {
  const pathname = usePathname();
  const cleanId = (measurementId || '').trim();

  if (!cleanId || pathname?.startsWith('/studio')) {
    return null;
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanId)}`}
        strategy="afterInteractive"
      />
      <Script id={`ga4-init-${cleanId}`} strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', ${JSON.stringify(cleanId)}, { send_page_view: true });`}
      </Script>
    </>
  );
}
