import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { restorePageSnapshot } from "../../lib/pageStore.js";

export default defineRpc({
  method: "post",
  path: "/pages/restore",
  description: "Rollback a page to a persisted snapshot by snapshotId",
  params: a.object({
    storeSlug: a.string(),
    pageSlug: a.string(),
    snapshotId: a.string(),
  }),
  response: a.object({
    restored: a.boolean(),
    treeJson: a.string(),
    summary: a.string(),
  }),
  handler: async ({ params }) => {
    const res = await restorePageSnapshot(
      params.storeSlug,
      params.pageSlug,
      params.snapshotId
    );
    if (!res.restored || !res.snapshot) {
      return { restored: false, treeJson: "", summary: "" };
    }
    return {
      restored: true,
      treeJson: res.snapshot.treeJson,
      summary: res.snapshot.summary,
    };
  },
});
