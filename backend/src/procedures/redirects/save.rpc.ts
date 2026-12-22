import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { saveRedirect } from "../../lib/seoStore.js";
import { RedirectRecordSchema } from "../../schemas/seo.js";

export default defineRpc({
  method: "post",
  path: "/redirects/save",
  description: "Create or update a 301/302 redirect with loop detection",
  params: a.object({
    id: a.optional(a.string()),
    storeSlug: a.string(),
    fromPath: a.string(),
    toPath: a.string(),
    statusCode: a.int32(),
  }),
  response: a.object({
    ok: a.boolean(),
    error: a.optional(a.string()),
    redirect: a.nullable(RedirectRecordSchema),
  }),
  handler: async ({ params }) => {
    const result = await saveRedirect(params);
    return {
      ok: result.ok,
      error: result.error,
      redirect: result.redirect ?? null,
    };
  },
});
