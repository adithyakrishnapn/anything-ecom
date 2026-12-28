import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { users } from "../../db/schema.js";
import { signSessionToken } from "../../lib/session.js";
import { verifyPassword } from "../../lib/utils.js";

export default defineRpc({
  method: "post",
  path: "/auth/login",
  description: "Authenticate a user against the backend database",
  params: a.object({
    email: a.string(),
    password: a.string(),
  }),
  response: a.object({
    ok: a.boolean(),
    token: a.string(),
    user: a.object({
      id: a.string(),
      customerId: a.string(),
      name: a.string(),
      email: a.string(),
      status: a.string(),
    }),
    error: a.optional(a.string()),
  }),
  handler: async ({ params }) => {
    try {
      const email = params.email.trim().toLowerCase();
      if (!email || !params.password) {
        throw new Error("Email and password are required");
      }

      const [user] = await db
        .select()
        .from(users)
        .where(
          and(sql`lower(${users.email}) = ${email}`, eq(users.status, "active"))
        )
        .limit(1);
      if (!user) {
        throw new Error("Invalid email or password");
      }

      const valid = await verifyPassword(params.password, user.passwordHash);
      if (!valid) {
        throw new Error("Invalid email or password");
      }

      const token = signSessionToken({
        id: user.id,
        customerId: user.customerId,
        name: user.name,
        email: user.email,
      });

      return {
        ok: true,
        token,
        user: {
          id: user.id,
          customerId: user.customerId,
          name: user.name,
          email: user.email,
          status: user.status,
        },
      };
    } catch (err) {
      return {
        ok: false,
        token: "",
        user: { id: "", customerId: "", name: "", email: "", status: "" },
        error: err instanceof Error ? err.message : "Login failed",
      };
    }
  },
});
