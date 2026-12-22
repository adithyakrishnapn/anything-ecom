import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { saveStoredCatalog } from "../../lib/catalogStore.js";
import {
  CatalogCategorySchema,
  CatalogMarketingSchema,
  CatalogOrderSchema,
  CatalogPaymentsSchema,
  CatalogProductSchema,
  CatalogSettingsSchema,
  StoreCatalogSchema,
} from "../../schemas/catalog.js";

export default defineRpc({
  method: "post",
  path: "/catalog/save",
  description: "Persist native store catalog, orders, payments, marketing, and settings",
  params: a.object({
    storeSlug: a.string(),
    categories: a.array(CatalogCategorySchema),
    products: a.array(CatalogProductSchema),
    orders: a.array(CatalogOrderSchema),
    payments: CatalogPaymentsSchema,
    marketing: CatalogMarketingSchema,
    settings: CatalogSettingsSchema,
  }),
  response: a.object({
    catalog: StoreCatalogSchema,
  }),
  handler: async ({ params }) => {
    const catalog = await saveStoredCatalog(params);
    return { catalog };
  },
});
