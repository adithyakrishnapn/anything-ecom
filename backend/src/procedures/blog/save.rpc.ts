import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { saveBlogPost } from "../../lib/seoStore.js";
import {
  BlogFaqItemSchema,
  BlogPostSchema,
  RedirectRecordSchema,
} from "../../schemas/seo.js";

export default defineRpc({
  method: "post",
  path: "/blog/save",
  description: "Create or update a blog post with slug validation and automatic 301 redirect",
  params: a.object({
    id: a.optional(a.string()),
    storeSlug: a.string(),
    slug: a.string(),
    title: a.string(),
    excerpt: a.string(),
    contentHtml: a.string(),
    coverImage: a.string(),
    coverAlt: a.string(),
    status: a.string(),
    publishedAt: a.string(),
    author: a.string(),
    category: a.string(),
    tags: a.array(a.string()),
    seoTitle: a.string(),
    seoDescription: a.string(),
    canonicalOverride: a.string(),
    noindex: a.boolean(),
    nofollow: a.boolean(),
    ogImage: a.string(),
    faqs: a.array(BlogFaqItemSchema),
    relatedProductHandles: a.array(a.string()),
  }),
  response: a.object({
    ok: a.boolean(),
    error: a.optional(a.string()),
    post: a.nullable(BlogPostSchema),
    createdRedirect: a.nullable(RedirectRecordSchema),
  }),
  handler: async ({ params }) => {
    const status =
      params.status === "published" || params.status === "scheduled"
        ? params.status
        : "draft";
    const result = await saveBlogPost({
      ...params,
      status,
    });
    return {
      ok: result.ok,
      error: result.error,
      post: result.post ?? null,
      createdRedirect: result.createdRedirect ?? null,
    };
  },
});
