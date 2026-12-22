import { callArriRpc, requireArriRpc } from './arriRpc';

export interface CatalogCategory {
  id: string;
  name: string;
  slug: string;
}

export interface CatalogProduct {
  id: string;
  title: string;
  price: number;
  category: string;
  image: string;
  stock: number;
  active: boolean;
}

export interface CatalogOrder {
  id: string;
  orderNumber: string;
  customer: string;
  email: string;
  itemsCount: number;
  total: number;
  status: 'pending' | 'paid' | 'shipped' | 'fulfilled';
  createdAt: string;
}

export interface CatalogPayments {
  currency: string;
  taxRate: number;
  stripeEnabled: boolean;
  paypalEnabled: boolean;
  codEnabled: boolean;
}

export interface CatalogDiscount {
  id: string;
  code: string;
  percentOff: number;
  active: boolean;
}

export interface CatalogMarketing {
  freeShippingThreshold: number;
  discounts: CatalogDiscount[];
}

export interface CatalogSettings {
  currency: string;
  taxRate: number;
  freeShippingThreshold: number;
}

export interface StoreCatalog {
  storeSlug: string;
  categories: CatalogCategory[];
  products: CatalogProduct[];
  orders: CatalogOrder[];
  payments: CatalogPayments;
  marketing: CatalogMarketing;
  settings: CatalogSettings;
  updatedAt: string;
}

function emptyCatalogShell(storeSlug: string): StoreCatalog {
  return {
    storeSlug,
    categories: [],
    products: [],
    orders: [],
    payments: {
      currency: 'USD',
      taxRate: 0,
      stripeEnabled: true,
      paypalEnabled: false,
      codEnabled: false,
    },
    marketing: {
      freeShippingThreshold: 100,
      discounts: [],
    },
    settings: {
      currency: 'USD',
      taxRate: 0,
      freeShippingThreshold: 100,
    },
    updatedAt: new Date().toISOString(),
  };
}

export async function loadStoreCatalog(storeSlug: string): Promise<StoreCatalog> {
  const remote = await callArriRpc<{ catalog?: StoreCatalog }>('catalog/get', {
    storeSlug,
  });
  return remote?.catalog ?? emptyCatalogShell(storeSlug);
}

export async function saveStoreCatalog(
  input: Omit<StoreCatalog, 'updatedAt'>
): Promise<StoreCatalog> {
  const remote = await requireArriRpc<{ catalog: StoreCatalog }>('catalog/save', {
    storeSlug: input.storeSlug,
    categories: input.categories,
    products: input.products,
    orders: input.orders,
    payments: input.payments,
    marketing: input.marketing,
    settings: input.settings,
  });
  return remote.catalog;
}
