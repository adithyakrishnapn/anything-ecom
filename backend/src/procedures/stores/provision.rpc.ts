import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";

export default defineRpc({
  method: "post",
  path: "/stores/provision",
  description:
    "Provisions an isolated multi-tenant project for a merchant store via backend-service",
  params: a.object({
    storeName: a.string(),
    customerId: a.string(),
  }),
  response: a.object({
    ok: a.boolean(),
    projectRef: a.string(),
    message: a.string(),
  }),
  handler: async ({ params }) => {
    const controlUrl = process.env.BACKEND_SERVICE_URL || "http://localhost:8080";
    const adminToken = process.env.ADMIN_API_TOKEN || "";
    if (!adminToken) {
      return {
        ok: false,
        projectRef: "",
        message:
          "Set ADMIN_API_TOKEN and BACKEND_SERVICE_URL to provision isolated tenant DBs.",
      };
    }
    const res = await fetch(`${controlUrl}/api/control/projects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: params.storeName,
        customer_id: params.customerId,
      }),
    });
    if (!res.ok) {
      return {
        ok: false,
        projectRef: "",
        message: `Control plane returned HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as { project_ref?: string };
    return {
      ok: true,
      projectRef: data.project_ref ?? "",
      message: "Provisioned isolated tenant project in backend-service.",
    };
  },
});
