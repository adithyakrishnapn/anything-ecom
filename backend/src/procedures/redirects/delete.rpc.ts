import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { deleteRedirect } from "../../lib/seoStore.js";

export default defineRpc({
  method: "post",
  path: "/redirects/delete",
  description: "Delete a URL redirect by ID",
  params: a.object({
    storeSlug: a.string(),
    id: a.string(),
  }),
  response: a.object({
    deleted: a.boolean(),
  }),
  handler: async ({ params }) => {
    const deleted = await deleteRedirect(params.storeSlug, params.id);
    return { deleted };
  },
});
