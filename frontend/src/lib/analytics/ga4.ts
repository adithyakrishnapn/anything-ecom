'use client';

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (...args: unknown[]) => void;
  }
}

export interface Ga4ProductItem {
  item_id: string;
  item_name: string;
  item_category?: string;
  price?: number;
  quantity?: number;
  currency?: string;
}

function isStudioRoute(): boolean {
  if (typeof window === 'undefined') return true;
  return window.location.pathname.startsWith('/studio');
}

export function trackGa4Event(
  eventName: 'view_item' | 'add_to_cart' | 'begin_checkout' | 'purchase',
  params: {
    currency?: string;
    value?: number;
    transaction_id?: string;
    items: Ga4ProductItem[];
  }
): void {
  if (isStudioRoute() || typeof window.gtag !== 'function') return;
  window.gtag('event', eventName, params);
}
