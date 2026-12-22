import { a } from "@arrirpc/schema";

export const CatalogCategorySchema = a.object({
  id: a.string(),
  name: a.string(),
  slug: a.string(),
});

export const CatalogProductSchema = a.object({
  id: a.string(),
  title: a.string(),
  price: a.float64(),
  category: a.string(),
  image: a.string(),
  stock: a.int32(),
  active: a.boolean(),
});

export const CatalogOrderSchema = a.object({
  id: a.string(),
  orderNumber: a.string(),
  customer: a.string(),
  email: a.string(),
  itemsCount: a.int32(),
  total: a.float64(),
  status: a.string(),
  createdAt: a.string(),
});

export const CatalogPaymentsSchema = a.object({
  currency: a.string(),
  taxRate: a.float64(),
  stripeEnabled: a.boolean(),
  paypalEnabled: a.boolean(),
  codEnabled: a.boolean(),
});

export const CatalogDiscountSchema = a.object({
  id: a.string(),
  code: a.string(),
  percentOff: a.int32(),
  active: a.boolean(),
});

export const CatalogMarketingSchema = a.object({
  freeShippingThreshold: a.float64(),
  discounts: a.array(CatalogDiscountSchema),
});

export const CatalogSettingsSchema = a.object({
  currency: a.string(),
  taxRate: a.float64(),
  freeShippingThreshold: a.float64(),
});

export const StoreCatalogSchema = a.object({
  storeSlug: a.string(),
  categories: a.array(CatalogCategorySchema),
  products: a.array(CatalogProductSchema),
  orders: a.array(CatalogOrderSchema),
  payments: CatalogPaymentsSchema,
  marketing: CatalogMarketingSchema,
  settings: CatalogSettingsSchema,
  updatedAt: a.string(),
});
