import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { and, desc, eq, ne, or } from "drizzle-orm";
import { db } from "../../db/index.js";
import { stores } from "../../db/schema.js";
import { verifySessionToken } from "../../lib/session.js";

export default defineRpc({
  method: "post",
  path: "/stores/listByCustomer",
  description: "List all stores owned by the authenticated user",
  params: a.object({
    token: a.string(),
  }),
  response: a.object({
    ok: a.boolean(),
    stores: a.array(
      a.object({
        id: a.string(),
        storeSlug: a.string(),
        storeName: a.string(),
        projectId: a.string(),
        storeRef: a.string(),
        dbName: a.string(),
        serviceUrl: a.string(),
        customDomain: a.string(),
        status: a.string(),
        createdAt: a.string(),
      })
    ),
    error: a.optional(a.string()),
  }),
  handler: async ({ params }) => {
    const payload = verifySessionToken(params.token);
    if (!payload) {
      return { ok: false, stores: [], error: "Unauthorized" };
    }
    try {
      const ownershipFilter = payload.customerId
        ? or(
          eq(stores.userId, payload.userId),
          eq(stores.customerId, payload.customerId)
        )
        : eq(stores.userId, payload.userId);

      const rows = await db
        .select()
        .from(stores)
        .where(and(ne(stores.status, "deleted"), ownershipFilter))
        .orderBy(desc(stores.createdAt));

      return {
        ok: true,
        stores: rows.map((s) => ({
          id: s.id,
          storeSlug: s.storeSlug,
          storeName: s.storeName,
          projectId: s.projectId,
          storeRef: s.storeRef,
          dbName: s.dbName,
          serviceUrl: s.serviceUrl,
          customDomain: s.customDomain,
          status: s.status,
          createdAt: s.createdAt.toISOString(),
        })),
      };
    } catch (err) {
      return {
        ok: false,
        stores: [],
        error: err instanceof Error ? err.message : "Failed to list stores",
      };
    }
  },
});
