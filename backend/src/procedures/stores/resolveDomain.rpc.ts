import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { resolveDomainInBackendService } from "../../lib/backendService.js";

export default defineRpc({
  method: "post",
  path: "/stores/resolveDomain",
  description: "Resolve a custom domain hostname to a storeSlug via backend-service",
  params: a.object({
    domain: a.string(),
  }),
  response: a.object({
    found: a.boolean(),
    storeSlug: a.string(),
    storeRef: a.string(),
  }),
  handler: async ({ params }) => {
    const resolved = await resolveDomainInBackendService(params.domain);
    if (!resolved) {
      return { found: false, storeSlug: "", storeRef: "" };
    }
    return {
      found: true,
      storeSlug: resolved.storeSlug,
      storeRef: resolved.storeRef,
    };
  },
});
