import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { listBlogPosts } from "../../lib/seoStore.js";
import { BlogPostSchema } from "../../schemas/seo.js";

export default defineRpc({
  method: "post",
  path: "/blog/list",
  description: "List blog posts for a store with optional filters",
  params: a.object({
    storeSlug: a.string(),
    status: a.optional(a.string()),
    category: a.optional(a.string()),
    tag: a.optional(a.string()),
    author: a.optional(a.string()),
  }),
  response: a.object({
    posts: a.array(BlogPostSchema),
  }),
  handler: async ({ params }) => {
    let posts = await listBlogPosts(params.storeSlug);
    if (params.status) {
      posts = posts.filter((p) => p.status === params.status);
    }
    if (params.category) {
      const cat = params.category.toLowerCase();
      posts = posts.filter((p) => p.category.toLowerCase() === cat);
    }
    if (params.tag) {
      const tag = params.tag.toLowerCase();
      posts = posts.filter((p) => p.tags.some((t) => t.toLowerCase() === tag));
    }
    if (params.author) {
      const author = params.author.toLowerCase();
      posts = posts.filter((p) => p.author.toLowerCase() === author);
    }
    return { posts };
  },
});
