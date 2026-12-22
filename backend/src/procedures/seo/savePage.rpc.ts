import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { savePageSeoOverride } from "../../lib/seoStore.js";
import { PageSeoOverrideSchema } from "../../schemas/seo.js";

export default defineRpc({
  method: "post",
  path: "/seo/savePage",
  description: "Create or update a per-page SEO override for a store",
  params: a.object({
    id: a.optional(a.string()),
    storeSlug: a.string(),
    targetType: a.string(),
    targetKey: a.string(),
    metaTitle: a.string(),
    metaDescription: a.string(),
    canonicalOverride: a.string(),
    noindex: a.boolean(),
    nofollow: a.boolean(),
    ogImage: a.string(),
  }),
  response: PageSeoOverrideSchema,
  handler: async ({ params }) => {
    const allowed = ["page", "product", "collection", "blog", "static"] as const;
    const targetType = allowed.includes(
      params.targetType as (typeof allowed)[number]
    )
      ? (params.targetType as (typeof allowed)[number])
      : "page";
    return savePageSeoOverride({
      ...params,
      targetType,
    });
  },
});
