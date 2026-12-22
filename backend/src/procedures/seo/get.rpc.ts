import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import {
  getGlobalSeoSettings,
  listPageSeoOverrides,
} from "../../lib/seoStore.js";
import {
  GlobalSeoSettingsSchema,
  PageSeoOverrideSchema,
} from "../../schemas/seo.js";

export default defineRpc({
  method: "post",
  path: "/seo/get",
  description: "Fetch global SEO settings and per-page SEO overrides for a store",
  params: a.object({
    storeSlug: a.string(),
  }),
  response: a.object({
    global: GlobalSeoSettingsSchema,
    pages: a.array(PageSeoOverrideSchema),
  }),
  handler: async ({ params }) => {
    const [global, pages] = await Promise.all([
      getGlobalSeoSettings(params.storeSlug),
      listPageSeoOverrides(params.storeSlug),
    ]);
    return { global, pages };
  },
});
