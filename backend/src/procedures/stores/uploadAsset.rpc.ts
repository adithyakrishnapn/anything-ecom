import crypto from "node:crypto";
import path from "node:path";
import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import {
  ensureStoreContext,
  uploadStoreAssetToBackendService,
} from "../../lib/backendService.js";

export default defineRpc({
  method: "post",
  path: "/stores/uploadAsset",
  description: "Upload a store asset to backend-service SeaweedFS S3 storage",
  params: a.object({
    storeSlug: a.string(),
    filename: a.string(),
    contentType: a.string(),
    base64Data: a.string(),
  }),
  response: a.object({
    ok: a.boolean(),
    url: a.string(),
    error: a.optional(a.string()),
  }),
  handler: async ({ params }) => {
    try {
      const ctx = await ensureStoreContext(params.storeSlug);
      const buffer = Buffer.from(params.base64Data, "base64");
      const ext = path.extname(params.filename) || ".png";
      const base = path
        .basename(params.filename, ext)
        .replace(/[^a-z0-9_-]/gi, "_")
        .slice(0, 40);
      const hash = crypto.randomBytes(6).toString("hex");
      const objectPath = `${ctx.storeSlug}/${Date.now().toString(36)}_${hash}_${base}${ext}`;
      const url = await uploadStoreAssetToBackendService(
        ctx,
        objectPath,
        params.contentType,
        buffer
      );
      return { ok: true, url };
    } catch (err) {
      return {
        ok: false,
        url: "",
        error: err instanceof Error ? err.message : "Asset upload failed",
      };
    }
  },
});
