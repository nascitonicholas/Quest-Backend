import { randomBytes, randomInt, randomUUID } from "node:crypto";
import Fastify from "fastify";
import { Server } from "socket.io";
import { acceptPlayers } from "./adapters/in/socket.js";
import type { Runtime, Timing } from "./application/core/contracts.js";
import { Games } from "./application/core/games.js";
import { questions } from "./data/questions.js";

interface Settings {
  origins?: string[];
  timing?: Partial<Timing>;
  tickMs?: number;
}

const localOrigins = ["localhost", "127.0.0.1"].flatMap(host =>
  [5173, 4173, 8080].map(port => `http://${host}:${port}`),
);

const runtime: Runtime = {
  now: Date.now,
  randomIndex: limit => randomInt(limit),
  id: () => randomUUID(),
  token: () => randomBytes(32).toString("base64url"),
};

export function createServer(settings: Settings = {}) {
  const app = Fastify({ logger: false });
  const origins = new Set(settings.origins ?? localOrigins);
  const io = new Server(app.server, {
    transports: ["websocket"],
    serveClient: false,
    maxHttpBufferSize: 4096,
    allowRequest(request, accept) {
      const origin = request.headers.origin;
      accept(null, !origin || origins.has(origin));
    },
  });
  const games = new Games(questions, runtime, {
    room: (socket, state) => io.sockets.sockets.get(socket)?.emit("room", state),
    removed: (socket, reason) => io.sockets.sockets.get(socket)?.emit("removed", reason),
  }, settings.timing);

  app.get("/health", async () => ({ ok: true }));
  acceptPlayers(io, games);
  const interval = setInterval(() => games.tick(), settings.tickMs ?? 100);
  interval.unref();
  app.addHook("preClose", async () => {
    clearInterval(interval);
    io.disconnectSockets(true);
    io.engine.close();
  });
  return app;
}
