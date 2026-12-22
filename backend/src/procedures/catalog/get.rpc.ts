import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { getStoredCatalog } from "../../lib/catalogStore.js";
import { StoreCatalogSchema } from "../../schemas/catalog.js";

export default defineRpc({
  method: "post",
  path: "/catalog/get",
  description: "Get native store catalog, orders, payments, marketing, and settings",
  params: a.object({
    storeSlug: a.string(),
  }),
  response: a.object({
    catalog: StoreCatalogSchema,
  }),
  handler: async ({ params }) => {
    const catalog = await getStoredCatalog(params.storeSlug);
    return { catalog };
  },
});
