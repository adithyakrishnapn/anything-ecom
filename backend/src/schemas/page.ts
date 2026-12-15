import { a } from "@arrirpc/schema";

export const PageRecordSchema = a.object({
  id: a.string(),
  storeSlug: a.string(),
  pageSlug: a.string(),
  title: a.string(),
  treeJson: a.string(),
  updatedAt: a.string(),
});

export const PageSnapshotSchema = a.object({
  id: a.string(),
  storeSlug: a.string(),
  pageSlug: a.string(),
  sessionId: a.string(),
  source: a.string(),
  summary: a.string(),
  treeJson: a.string(),
  createdAt: a.string(),
});
