import { defineConfig, generators, servers } from "arri";

export default defineConfig({
  server: servers.tsServer({
    port: 3001,
  }),
  generators: [
    generators.typescriptClient({
      clientName: "ArriPlatformClient",
      outputFile: "../frontend/src/lib/arriClient.ts",
    }),
  ],
});
