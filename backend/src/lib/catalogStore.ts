import {
  ensureStoreContext,
  restDelete,
  restSelect,
  restUpsert,
  type StoreContext,
} from "./backendService.js";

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
  status: string;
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

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
}

interface ProductRow {
  id: string;
  title: string;
  price: number | string;
  category: string;
  image: string;
  stock: number;
  active: boolean;
}

interface OrderRow {
  id: string;
  order_number: string;
  customer: string;
  email: string;
  items_count: number;
  total: number | string;
  status: string;
  created_at: string;
}

interface StoreConfigRow {
  id: string;
  payments: CatalogPayments;
  marketing: CatalogMarketing;
  settings: CatalogSettings;
  updated_at: string;
}

export function defaultCatalog(storeSlug: string): StoreCatalog {
  return {
    storeSlug,
    categories: [
      { id: "cat_apparel", name: "Apparel", slug: "apparel" },
      { id: "cat_knitwear", name: "Knitwear", slug: "knitwear" },
      { id: "cat_accessories", name: "Accessories", slug: "accessories" },
    ],
    products: [
      {
        id: "prod_1",
        title: "Heavyweight Organic Hoodie",
        price: 98,
        category: "Apparel",
        image:
          "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=600&q=80",
        stock: 24,
        active: true,
      },
      {
        id: "prod_2",
        title: "Merino Knit Crewneck",
        price: 124,
        category: "Knitwear",
        image:
          "https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=600&q=80",
        stock: 16,
        active: true,
      },
      {
        id: "prod_3",
        title: "Canvas Everyday Tote",
        price: 54,
        category: "Accessories",
        image:
          "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80",
        stock: 40,
        active: true,
      },
    ],
    orders: [
      {
        id: "ord_1",
        orderNumber: "#1042",
        customer: "Maya Lin",
        email: "maya@example.com",
        itemsCount: 2,
        total: 222,
        status: "paid",
        createdAt: new Date(Date.now() - 3600 * 1000 * 3).toISOString(),
      },
      {
        id: "ord_2",
        orderNumber: "#1041",
        customer: "Liam Patel",
        email: "liam@example.com",
        itemsCount: 1,
        total: 98,
        status: "shipped",
        createdAt: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
      },
    ],
    payments: {
      currency: "USD",
      taxRate: 0,
      stripeEnabled: true,
      paypalEnabled: false,
      codEnabled: false,
    },
    marketing: {
      freeShippingThreshold: 100,
      discounts: [
        { id: "disc_1", code: "WELCOME10", percentOff: 10, active: true },
        { id: "disc_2", code: "VIP20", percentOff: 20, active: false },
      ],
    },
    settings: {
      currency: "USD",
      taxRate: 0,
      freeShippingThreshold: 100,
    },
    updatedAt: new Date().toISOString(),
  };
}

async function persistCatalogForContext(
  ctx: StoreContext,
  input: Omit<StoreCatalog, "updatedAt">
): Promise<StoreCatalog> {
  const now = new Date().toISOString();

  // Sync categories
  const existingCats = await restSelect<CategoryRow>(ctx, "catalog_categories");
  const keepCatIds = new Set(input.categories.map((c) => c.id));
  for (const old of existingCats) {
    if (!keepCatIds.has(old.id)) {
      await restDelete(
        ctx,
        "catalog_categories",
        `id=eq.${encodeURIComponent(old.id)}`
      );
    }
  }
  if (input.categories.length > 0) {
    await restUpsert(
      ctx,
      "catalog_categories",
      input.categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
      "id"
    );
  }

  // Sync products
  const existingProds = await restSelect<ProductRow>(ctx, "catalog_products");
  const keepProdIds = new Set(input.products.map((p) => p.id));
  for (const old of existingProds) {
    if (!keepProdIds.has(old.id)) {
      await restDelete(
        ctx,
        "catalog_products",
        `id=eq.${encodeURIComponent(old.id)}`
      );
    }
  }
  if (input.products.length > 0) {
    await restUpsert(
      ctx,
      "catalog_products",
      input.products.map((p) => ({
        id: p.id,
        title: p.title,
        price: p.price,
        category: p.category,
        image: p.image,
        stock: p.stock,
        active: p.active,
        updated_at: now,
      })),
      "id"
    );
  }

  // Sync orders
  if (input.orders.length > 0) {
    await restUpsert(
      ctx,
      "catalog_orders",
      input.orders.map((o) => ({
        id: o.id,
        order_number: o.orderNumber,
        customer: o.customer,
        email: o.email,
        items_count: o.itemsCount,
        total: o.total,
        status: o.status,
        created_at: o.createdAt,
      })),
      "id"
    );
  }

  // Sync store_config (payments, marketing, settings)
  await restUpsert(
    ctx,
    "store_config",
    {
      id: "default",
      payments: JSON.stringify(input.payments),
      marketing: JSON.stringify(input.marketing),
      settings: JSON.stringify(input.settings),
      updated_at: now,
    },
    "id"
  );

  return {
    ...input,
    storeSlug: ctx.storeSlug,
    updatedAt: now,
  };
}

export async function getStoredCatalog(storeSlug: string): Promise<StoreCatalog> {
  const ctx = await ensureStoreContext(storeSlug);
  const [catRows, prodRows, orderRows, cfgRows] = await Promise.all([
    restSelect<CategoryRow>(ctx, "catalog_categories", "order=created_at.asc"),
    restSelect<ProductRow>(ctx, "catalog_products", "order=updated_at.desc"),
    restSelect<OrderRow>(ctx, "catalog_orders", "order=created_at.desc"),
    restSelect<StoreConfigRow>(ctx, "store_config", "id=eq.default&limit=1"),
  ]);

  // First time this isolated store DB is accessed -> seed starter catalog into Postgres
  if (cfgRows.length === 0) {
    const starter = defaultCatalog(ctx.storeSlug);
    return persistCatalogForContext(ctx, starter);
  }

  const defaults = defaultCatalog(ctx.storeSlug);
  const cfg = cfgRows[0];

  return {
    storeSlug: ctx.storeSlug,
    categories: catRows.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
    products: prodRows.map((p) => ({
      id: p.id,
      title: p.title,
      price: Number(p.price),
      category: p.category,
      image: p.image,
      stock: Number(p.stock),
      active: Boolean(p.active),
    })),
    orders: orderRows.map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      customer: o.customer,
      email: o.email,
      itemsCount: Number(o.items_count),
      total: Number(o.total),
      status: o.status,
      createdAt: o.created_at,
    })),
    payments: { ...defaults.payments, ...(cfg.payments ?? {}) },
    marketing: { ...defaults.marketing, ...(cfg.marketing ?? {}) },
    settings: { ...defaults.settings, ...(cfg.settings ?? {}) },
    updatedAt: cfg.updated_at || defaults.updatedAt,
  };
}

export async function saveStoredCatalog(
  input: Omit<StoreCatalog, "updatedAt">
): Promise<StoreCatalog> {
  const ctx = await ensureStoreContext(input.storeSlug);
  return persistCatalogForContext(ctx, input);
}
