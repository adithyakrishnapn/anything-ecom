import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { deleteBlogPost } from "../../lib/seoStore.js";

export default defineRpc({
  method: "post",
  path: "/blog/delete",
  description: "Delete a blog post by ID or slug",
  params: a.object({
    storeSlug: a.string(),
    idOrSlug: a.string(),
  }),
  response: a.object({
    deleted: a.boolean(),
  }),
  handler: async ({ params }) => {
    const deleted = await deleteBlogPost(params.storeSlug, params.idOrSlug);
    return { deleted };
  },
});
