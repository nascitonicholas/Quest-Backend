import assert from "node:assert/strict";
import { once } from "node:events";
import { io } from "socket.io-client";
import { createServer } from "../dist/server.js";

export async function hostGame(t, settings = {}) {
  const app = createServer({ tickMs: 5, ...settings });
  const url = await app.listen({ host: "127.0.0.1", port: 0 });
  const sockets = [];
  const samples = new Map();
  let bytes = 0;
  let events = 0;
  t.after(async () => {
    for (const socket of sockets) socket.disconnect();
    await app.close();
  });

  async function connect() {
    const socket = io(url, {
      autoConnect: false,
      transports: ["websocket"],
      forceNew: true,
      reconnection: false,
      extraHeaders: { Origin: "http://localhost:5173" },
    });
    sockets.push(socket);
    const history = [];
    socket.on("room", state => {
      history.push(state);
      bytes += Buffer.byteLength(JSON.stringify(state));
      events++;
    });
    const ready = once(socket, "connect", { signal: AbortSignal.timeout(5000) });
    socket.connect();
    await ready;

    async function send(command) {
      const start = performance.now();
      const result = await socket.timeout(4000).emitWithAck("command", command);
      const elapsed = performance.now() - start;
      const list = samples.get(command.type) ?? [];
      list.push(elapsed);
      samples.set(command.type, list);
      return result;
    }

    async function ok(command) {
      const result = await send(command);
      assert.equal(result.ok, true, result.error);
      return result;
    }

    async function wait(predicate) {
      const found = history.findLast(predicate);
      if (found) return found;
      const signal = AbortSignal.timeout(5000);
      for (;;) {
        const [next] = await once(socket, "room", { signal });
        if (predicate(next)) return next;
      }
    }
    return { socket, send, ok, wait, state: () => history.at(-1), history };
  }

  function report() {
    const timings = {};
    for (const [action, list] of samples) {
      list.sort((a, b) => a - b);
      const percentile = p => Number(list[Math.ceil(list.length * p) - 1].toFixed(2));
      timings[action] = { n: list.length, p50ms: percentile(0.5), p95ms: percentile(0.95) };
    }
    t.diagnostic(JSON.stringify({ timings, roomEvents: events, roomJsonBytes: bytes }));
  }
  return { url, connect, report };
}
