import { ArriApp, defineMiddleware, handleCors } from "@arrirpc/server";

const app = new ArriApp({
  rpcRoutePrefix: "/rpc",
  appInfo: {
    title: "PlasmicShop Arri API",
    version: "1.0.0",
  },
});

app.use(
  defineMiddleware((event) => {
    handleCors(event, {
      origin: "*",
      methods: ["GET", "POST", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization"],
    });
    const method = event.node.req.method ?? "UNKNOWN";
    const url = event.node.req.url ?? "";
    const startedAt = Date.now();
    event.node.res.on("finish", () => {
      const ms = Date.now() - startedAt;
      console.log(`[rpc] ${method} ${url} -> ${event.node.res.statusCode} (${ms}ms)`);
    });
  })
);

export default app;
