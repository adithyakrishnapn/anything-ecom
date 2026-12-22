import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { saveGlobalSeoSettings } from "../../lib/seoStore.js";
import {
  AiCrawlerRulesSchema,
  GlobalSeoSettingsSchema,
} from "../../schemas/seo.js";

export default defineRpc({
  method: "post",
  path: "/seo/saveGlobal",
  description: "Save global SEO settings for a store",
  params: a.object({
    storeSlug: a.string(),
    siteName: a.string(),
    titleTemplate: a.string(),
    defaultDescription: a.string(),
    defaultOgImage: a.string(),
    twitterHandle: a.string(),
    organizationName: a.string(),
    organizationLogo: a.string(),
    organizationEmail: a.string(),
    organizationPhone: a.string(),
    sameAs: a.array(a.string()),
    googleSiteVerification: a.string(),
    ga4MeasurementId: a.string(),
    customDomain: a.string(),
    llmsIntroText: a.string(),
    aiCrawlers: AiCrawlerRulesSchema,
  }),
  response: GlobalSeoSettingsSchema,
  handler: async ({ params }) => {
    return saveGlobalSeoSettings(params);
  },
});
