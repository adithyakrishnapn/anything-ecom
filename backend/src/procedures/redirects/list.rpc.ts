import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { listRedirects } from "../../lib/seoStore.js";
import { RedirectRecordSchema } from "../../schemas/seo.js";

export default defineRpc({
  method: "post",
  path: "/redirects/list",
  description: "List URL redirects for a store",
  params: a.object({
    storeSlug: a.string(),
  }),
  response: a.object({
    redirects: a.array(RedirectRecordSchema),
  }),
  handler: async ({ params }) => {
    const redirects = await listRedirects(params.storeSlug);
    return { redirects };
  },
});
