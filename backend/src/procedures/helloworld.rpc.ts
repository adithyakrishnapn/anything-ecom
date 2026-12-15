import { defineRpc } from "@arrirpc/server";
import { a } from "@arrirpc/schema";

const HelloParams = a.object({
  name: a.optional(a.string()),
});

const HelloResponse = a.object({
  message: a.string(),
});

export default defineRpc({
  method: "get",
  path: "/hello",
  description: "Returns a Hello World greeting",
  params: HelloParams,
  response: HelloResponse,
  handler: ({ params }) => {
    const target = params.name?.trim() || "World";
    return {
      message: `Hello, ${target}!`,
    };
  },
});
