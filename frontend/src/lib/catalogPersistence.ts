import fs from 'node:fs/promises';
import path from 'node:path';

const LOCAL_CATALOG_DIR = path.resolve(process.cwd(), '.data', 'catalog');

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

function defaultCatalog(storeSlug: string): StoreCatalog {
  return {
    storeSlug,
    categories: [
      { id: 'cat_apparel', name: 'Apparel', slug: 'apparel' },
      { id: 'cat_knitwear', name: 'Knitwear', slug: 'knitwear' },
      { id: 'cat_accessories', name: 'Accessories', slug: 'accessories' },
    ],
    products: [
      {
        id: 'prod_1',
        title: 'Heavyweight Organic Hoodie',
        price: 98,
        category: 'Apparel',
        image:
          'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=600&q=80',
        stock: 24,
        active: true,
      },
      {
        id: 'prod_2',
        title: 'Merino Knit Crewneck',
        price: 124,
        category: 'Knitwear',
        image:
          'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=600&q=80',
        stock: 16,
        active: true,
      },
      {
        id: 'prod_3',
        title: 'Canvas Everyday Tote',
        price: 54,
        category: 'Accessories',
        image:
          'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80',
        stock: 40,
        active: true,
      },
    ],
    orders: [
      {
        id: 'ord_1',
        orderNumber: '#1042',
        customer: 'Maya Lin',
        email: 'maya@example.com',
        itemsCount: 2,
        total: 222,
        status: 'paid',
        createdAt: new Date(Date.now() - 3600 * 1000 * 3).toISOString(),
      },
      {
        id: 'ord_2',
        orderNumber: '#1041',
        customer: 'Liam Patel',
        email: 'liam@example.com',
        itemsCount: 1,
        total: 98,
        status: 'shipped',
        createdAt: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
      },
      {
        id: 'ord_3',
        orderNumber: '#1040',
        customer: 'Sofia Alvarez',
        email: 'sofia@example.com',
        itemsCount: 3,
        total: 276,
        status: 'fulfilled',
        createdAt: new Date(Date.now() - 3600 * 1000 * 48).toISOString(),
      },
    ],
    payments: {
      currency: 'USD',
      taxRate: 0,
      stripeEnabled: true,
      paypalEnabled: false,
      codEnabled: false,
    },
    marketing: {
      freeShippingThreshold: 100,
      discounts: [
        { id: 'disc_1', code: 'WELCOME10', percentOff: 10, active: true },
        { id: 'disc_2', code: 'VIP20', percentOff: 20, active: false },
      ],
    },
    settings: {
      currency: 'USD',
      taxRate: 0,
      freeShippingThreshold: 100,
    },
    updatedAt: new Date().toISOString(),
  };
}

function catalogFilePath(storeSlug: string): string {
  const safeStore = storeSlug.replace(/[^a-z0-9_-]/gi, '_');
  return path.join(LOCAL_CATALOG_DIR, `${safeStore}.json`);
}

export async function loadStoreCatalog(storeSlug: string): Promise<StoreCatalog> {
  const defaults = defaultCatalog(storeSlug);
  try {
    const raw = await fs.readFile(catalogFilePath(storeSlug), 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreCatalog>;
    return {
      ...defaults,
      ...parsed,
      storeSlug,
      payments: { ...defaults.payments, ...(parsed.payments ?? {}) },
      marketing: { ...defaults.marketing, ...(parsed.marketing ?? {}) },
      settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return defaults;
  }
}

export async function saveStoreCatalog(
  input: Omit<StoreCatalog, 'updatedAt'>
): Promise<StoreCatalog> {
  const next: StoreCatalog = {
    ...input,
    updatedAt: new Date().toISOString(),
  };
  const filePath = catalogFilePath(input.storeSlug);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(next, null, 2), 'utf8');
  return next;
}
