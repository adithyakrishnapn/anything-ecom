import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { recordPageSnapshot } from "../../lib/pageStore.js";
import { PageSnapshotSchema } from "../../schemas/page.js";

export default defineRpc({
  method: "post",
  path: "/pages/snapshot",
  description: "Record a page snapshot (session save or AI agent edit) up to 20 snapshots",
  params: a.object({
    storeSlug: a.string(),
    pageSlug: a.string(),
    sessionId: a.string(),
    source: a.string(),
    summary: a.string(),
    treeJson: a.string(),
  }),
  response: PageSnapshotSchema,
  handler: async ({ params }) => {
    const source = params.source === "ai" ? "ai" : "save";
    return await recordPageSnapshot({
      storeSlug: params.storeSlug,
      pageSlug: params.pageSlug,
      sessionId: params.sessionId,
      source,
      summary: params.summary,
      treeJson: params.treeJson,
    });
  },
});
