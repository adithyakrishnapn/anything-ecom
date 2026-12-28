import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { users } from "../../db/schema.js";
import { createCustomerInBackendService } from "../../lib/backendService.js";
import { signSessionToken } from "../../lib/session.js";
import { hashPassword } from "../../lib/utils.js";

export default defineRpc({
  method: "post",
  path: "/auth/signup",
  description: "Register a new user account in the backend database",
  params: a.object({
    name: a.string(),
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
      const name = params.name.trim();
      const email = params.email.trim().toLowerCase();
      if (!name || !email || !email.includes("@")) {
        throw new Error("Valid name and email are required");
      }
      if (params.password.length < 6) {
        throw new Error("Password must be at least 6 characters");
      }

      const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(sql`lower(${users.email}) = ${email}`)
        .limit(1);
      if (existing.length > 0) {
        throw new Error("An account with this email already exists");
      }

      // Link a tenant owner record in backend-service
      let customerId = "";
      try {
        const customer = await createCustomerInBackendService({ name, email });
        customerId = customer.id;
      } catch {
        // backend-service will also create/resolve customer when the first store is provisioned
      }

      const passwordHash = await hashPassword(params.password);
      const [user] = await db
        .insert(users)
        .values({ customerId, name, email, passwordHash })
        .returning();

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
        error: err instanceof Error ? err.message : "Signup failed",
      };
    }
  },
});
