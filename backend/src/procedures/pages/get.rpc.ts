import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { getStoredPage } from "../../lib/pageStore.js";

export default defineRpc({
  method: "post",
  path: "/pages/get",
  description: "Fetch a persisted storefront page by storeSlug and pageSlug",
  params: a.object({
    storeSlug: a.string(),
    pageSlug: a.string(),
  }),
  response: a.object({
    found: a.boolean(),
    id: a.string(),
    storeSlug: a.string(),
    pageSlug: a.string(),
    title: a.string(),
    treeJson: a.string(),
    updatedAt: a.string(),
  }),
  handler: async ({ params }) => {
    const page = await getStoredPage(params.storeSlug, params.pageSlug);
    if (!page) {
      return {
        found: false,
        id: "",
        storeSlug: params.storeSlug,
        pageSlug: params.pageSlug,
        title: "",
        treeJson: "",
        updatedAt: "",
      };
    }
    return { found: true, ...page };
  },
});
