import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { getBlogPost } from "../../lib/seoStore.js";
import { BlogPostSchema } from "../../schemas/seo.js";

export default defineRpc({
  method: "post",
  path: "/blog/get",
  description: "Get a blog post by slug or ID",
  params: a.object({
    storeSlug: a.string(),
    slugOrId: a.string(),
  }),
  response: a.object({
    found: a.boolean(),
    post: a.nullable(BlogPostSchema),
  }),
  handler: async ({ params }) => {
    const post = await getBlogPost(params.storeSlug, params.slugOrId);
    return { found: Boolean(post), post };
  },
});
