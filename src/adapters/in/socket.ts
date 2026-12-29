import type { Server } from "socket.io";
import { type Reply, RuleError } from "../../application/core/contracts.js";
import type { Games } from "../../application/core/games.js";
import { parseCommand } from "./commands.js";

export function acceptPlayers(io: Server, games: Games) {
  io.on("connection", socket => {
    let windowStart = Date.now();
    let received = 0;
    socket.on("command", (value: unknown, acknowledge: unknown) => {
      if (typeof acknowledge !== "function") return;
      const now = Date.now();
      if (now - windowStart >= 1000) {
        windowStart = now;
        received = 0;
      }
      received++;
      if (received > 40) {
        acknowledge({ ok: false, error: "Muitos comandos. Aguarde um instante." });
        return;
      }
      let response: Reply;
      try {
        response = games.handle(socket.id, parseCommand(value));
      } catch (error) {
        response = {
          ok: false,
          error: error instanceof RuleError ? error.message : "Não foi possível executar o comando.",
        };
      }
      acknowledge(response);
    });
    socket.on("disconnect", () => games.disconnect(socket.id));
  });
}
