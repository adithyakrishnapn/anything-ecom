import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { publishDueBlogPosts } from "../../lib/seoStore.js";

export default defineRpc({
  method: "post",
  path: "/blog/publishDue",
  description: "Publish scheduled blog posts whose publishedAt timestamp has arrived",
  params: a.object({
    storeSlug: a.optional(a.string()),
  }),
  response: a.object({
    published: a.array(
      a.object({
        storeSlug: a.string(),
        slug: a.string(),
        id: a.string(),
      })
    ),
  }),
  handler: async ({ params }) => {
    const published = await publishDueBlogPosts(params.storeSlug);
    return { published };
  },
});
