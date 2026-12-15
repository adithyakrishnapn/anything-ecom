import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";
import { listStoredStores } from "../../lib/pageStore.js";

export default defineRpc({
  method: "post",
  path: "/stores/list",
  description: "List all store slugs with persisted pages",
  params: a.object({}),
  response: a.object({
    stores: a.array(a.string()),
  }),
  handler: async () => {
    const stores = await listStoredStores();
    return { stores };
  },
});
