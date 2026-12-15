import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { listStoredPages } from "../../lib/pageStore.js";
import { PageRecordSchema } from "../../schemas/page.js";

export default defineRpc({
  method: "post",
  path: "/pages/list",
  description: "List all persisted pages for a store",
  params: a.object({
    storeSlug: a.string(),
  }),
  response: a.object({
    pages: a.array(PageRecordSchema),
  }),
  handler: async ({ params }) => {
    const pages = await listStoredPages(params.storeSlug);
    return { pages };
  },
});
