import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { stores } from "../../db/schema.js";
import { provisionStoreInBackendService } from "../../lib/backendService.js";
import { verifySessionToken } from "../../lib/session.js";

export default defineRpc({
  method: "post",
  path: "/stores/provision",
  description:
    "Creates a store in the backend DB and provisions its isolated multi-tenant DB in backend-service",
  params: a.object({
    storeSlug: a.string(),
    storeName: a.optional(a.string()),
    customerId: a.optional(a.string()),
    customerEmail: a.optional(a.string()),
    customDomain: a.optional(a.string()),
    token: a.optional(a.string()),
  }),
  response: a.object({
    ok: a.boolean(),
    storeSlug: a.string(),
    customerId: a.string(),
    projectId: a.string(),
    storeRef: a.string(),
    dbName: a.string(),
    serviceUrl: a.string(),
    message: a.string(),
  }),
  handler: async ({ params }) => {
    try {
      let userId: string | null = null;
      let customerId = params.customerId;
      let customerEmail = params.customerEmail;

      if (params.token) {
        const session = verifySessionToken(params.token);
        if (!session) {
          return {
            ok: false,
            storeSlug: params.storeSlug,
            customerId: "",
            projectId: "",
            storeRef: "",
            dbName: "",
            serviceUrl: "",
            message: "Unauthorized: invalid or expired session",
          };
        }
        userId = session.userId;
        customerId = session.customerId || undefined;
        customerEmail = session.email;
      }

      const ctx = await provisionStoreInBackendService({
        storeSlug: params.storeSlug,
        storeName: params.storeName,
        customerId,
        customerEmail,
        customDomain: params.customDomain,
      });

      const storeName = params.storeName?.trim() || ctx.storeSlug;
      const dbName = ctx.dbName ?? `proj_${ctx.storeRef}`;
      const customDomain = params.customDomain?.trim() || ctx.customDomain || "";
      const serviceUrl = process.env.BACKEND_SERVICE_URL || "http://localhost";

      await db
        .insert(stores)
        .values({
          userId,
          customerId: ctx.customerId,
          storeSlug: ctx.storeSlug,
          storeName,
          projectId: ctx.projectId,
          storeRef: ctx.storeRef,
          dbName,
          serviceUrl,
          customDomain,
          status: ctx.status,
        })
        .onConflictDoUpdate({
          target: stores.storeSlug,
          set: {
            userId: sql`COALESCE(EXCLUDED.user_id, ${stores.userId})`,
            customerId: ctx.customerId,
            storeName,
            projectId: ctx.projectId,
            storeRef: ctx.storeRef,
            dbName,
            serviceUrl,
            customDomain: customDomain ? customDomain : stores.customDomain,
            status: ctx.status,
            updatedAt: new Date(),
          },
        });

      return {
        ok: true,
        storeSlug: ctx.storeSlug,
        customerId: ctx.customerId,
        projectId: ctx.projectId,
        storeRef: ctx.storeRef,
        dbName,
        serviceUrl,
        message: "Store created and initialized.",
      };
    } catch (err) {
      return {
        ok: false,
        storeSlug: params.storeSlug,
        customerId: "",
        projectId: "",
        storeRef: "",
        dbName: "",
        serviceUrl: "",
        message: err instanceof Error ? err.message : "Store creation failed",
      };
    }
  },
});
