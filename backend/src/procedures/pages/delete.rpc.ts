import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { deleteStoredPage } from "../../lib/pageStore.js";

export default defineRpc({
  method: "post",
  path: "/pages/delete",
  description: "Delete a persisted storefront page",
  params: a.object({
    storeSlug: a.string(),
    pageSlug: a.string(),
  }),
  response: a.object({
    deleted: a.boolean(),
  }),
  handler: async ({ params }) => {
    const deleted = await deleteStoredPage(params.storeSlug, params.pageSlug);
    return { deleted };
  },
});
