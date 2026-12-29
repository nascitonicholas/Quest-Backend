import { createServer } from "./server.js";

const port = Number(process.env.PORT ?? 8787);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT deve estar entre 1 e 65535.");
}
const host = process.env.HOST ?? "127.0.0.1";
const origins = process.env.CLIENT_ORIGINS?.split(",").map(entry => entry.trim()).filter(Boolean);
const app = createServer(origins ? { origins } : {});
const address = await app.listen({ host, port });
console.info("Quest em execução em", address);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    void app.close();
  });
}
