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
  })
);

export default app;
