import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { createCustomerInBackendService } from "../../lib/backendService.js";

export default defineRpc({
  method: "post",
  path: "/users/create",
  description:
    "Create a company merchant/user record in backend-service and return userId",
  params: a.object({
    name: a.string(),
    email: a.string(),
  }),
  response: a.object({
    ok: a.boolean(),
    userId: a.string(),
    name: a.string(),
    email: a.string(),
    status: a.string(),
    error: a.optional(a.string()),
  }),
  handler: async ({ params }) => {
    try {
      const customer = await createCustomerInBackendService({
        name: params.name,
        email: params.email,
      });
      return {
        ok: true,
        userId: customer.id,
        name: customer.name,
        email: customer.email,
        status: customer.status,
      };
    } catch (err) {
      return {
        ok: false,
        userId: "",
        name: "",
        email: "",
        status: "",
        error: err instanceof Error ? err.message : "User creation failed",
      };
    }
  },
});
