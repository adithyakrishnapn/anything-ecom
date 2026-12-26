import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { and, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { users } from "../../db/schema.js";
import { verifySessionToken } from "../../lib/session.js";

export default defineRpc({
  method: "post",
  path: "/auth/me",
  description: "Verify a session token against the backend database",
  params: a.object({
    token: a.string(),
  }),
  response: a.object({
    ok: a.boolean(),
    user: a.object({
      id: a.string(),
      customerId: a.string(),
      name: a.string(),
      email: a.string(),
    }),
    error: a.optional(a.string()),
  }),
  handler: async ({ params }) => {
    const payload = verifySessionToken(params.token);
    if (!payload) {
      return {
        ok: false,
        user: { id: "", customerId: "", name: "", email: "" },
        error: "Invalid or expired session",
      };
    }

    const [user] = await db
      .select()
      .from(users)
      .where(and(eq(users.id, payload.userId), eq(users.status, "active")))
      .limit(1)
      .catch(() => []);

    if (!user) {
      return {
        ok: false,
        user: { id: "", customerId: "", name: "", email: "" },
        error: "User not found",
      };
    }

    return {
      ok: true,
      user: {
        id: user.id,
        customerId: user.customerId,
        name: user.name,
        email: user.email,
      },
    };
  },
});
