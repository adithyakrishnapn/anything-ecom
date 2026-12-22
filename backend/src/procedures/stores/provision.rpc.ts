import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { provisionStoreInBackendService } from "../../lib/backendService.js";

export default defineRpc({
  method: "post",
  path: "/stores/provision",
  description:
    "Provisions or fetches an isolated multi-tenant store + Postgres DB in backend-service",
  params: a.object({
    storeSlug: a.string(),
    storeName: a.optional(a.string()),
    customerId: a.optional(a.string()),
    customerEmail: a.optional(a.string()),
    customDomain: a.optional(a.string()),
  }),
  response: a.object({
    ok: a.boolean(),
    storeSlug: a.string(),
    customerId: a.string(),
    projectRef: a.string(),
    message: a.string(),
  }),
  handler: async ({ params }) => {
    try {
      const ctx = await provisionStoreInBackendService({
        storeSlug: params.storeSlug,
        storeName: params.storeName,
        customerId: params.customerId,
        customerEmail: params.customerEmail,
        customDomain: params.customDomain,
      });
      return {
        ok: true,
        storeSlug: ctx.storeSlug,
        customerId: ctx.customerId,
        projectRef: ctx.projectRef,
        message: "Store provisioned and schema initialized in backend-service.",
      };
    } catch (err) {
      return {
        ok: false,
        storeSlug: params.storeSlug,
        customerId: "",
        projectRef: "",
        message: err instanceof Error ? err.message : "Provisioning failed",
      };
    }
  },
});
