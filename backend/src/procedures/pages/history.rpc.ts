import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { listPageSnapshots } from "../../lib/pageStore.js";
import { PageSnapshotSchema } from "../../schemas/page.js";

export default defineRpc({
  method: "post",
  path: "/pages/history",
  description: "List up to 20 persisted snapshots (session saves and AI agent edits) for a page",
  params: a.object({
    storeSlug: a.string(),
    pageSlug: a.string(),
  }),
  response: a.object({
    snapshots: a.array(PageSnapshotSchema),
  }),
  handler: async ({ params }) => {
    const snapshots = await listPageSnapshots(params.storeSlug, params.pageSlug);
    return { snapshots };
  },
});
