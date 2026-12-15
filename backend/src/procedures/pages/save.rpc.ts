import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { recordPageSnapshot, saveStoredPage } from "../../lib/pageStore.js";
import { PageRecordSchema } from "../../schemas/page.js";

export default defineRpc({
  method: "post",
  path: "/pages/save",
  description: "Persist a storefront page AST JSON tree and update the session save snapshot",
  params: a.object({
    storeSlug: a.string(),
    pageSlug: a.string(),
    title: a.string(),
    treeJson: a.string(),
    sessionId: a.optional(a.string()),
    summary: a.optional(a.string()),
  }),
  response: PageRecordSchema,
  handler: async ({ params }) => {
    const saved = await saveStoredPage({
      storeSlug: params.storeSlug,
      pageSlug: params.pageSlug,
      title: params.title,
      treeJson: params.treeJson,
    });
    await recordPageSnapshot({
      storeSlug: params.storeSlug,
      pageSlug: params.pageSlug,
      sessionId: params.sessionId || "default",
      source: "save",
      summary: params.summary || "Session save",
      treeJson: params.treeJson,
    });
    return saved;
  },
});
