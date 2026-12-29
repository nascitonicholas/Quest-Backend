import { type Command, requireRule, roomAlphabet, RuleError } from "../../application/core/contracts.js";

const invalid = "Comando inválido.";
const codePattern = new RegExp(`^[${roomAlphabet}]{5}$`);

function identifier(value: unknown): string {
  requireRule(typeof value === "string" && /^[a-zA-Z0-9_-]{1,96}$/.test(value), invalid);
  return value;
}

function index(value: unknown): number {
  requireRule(typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 4, invalid);
  return value;
}

function profile(value: Record<string, unknown>) {
  requireRule(typeof value.name === "string", invalid);
  const name = value.name.normalize("NFC").trim();
  const size = Array.from(name).length;
  requireRule(size >= 2 && size <= 16 && !/[\p{C}\p{Zl}\p{Zp}]/u.test(name),
    "Use um apelido de 2 a 16 caracteres.");
  return { name, avatar: index(value.avatar) };
}

function code(value: unknown): string {
  requireRule(typeof value === "string" && codePattern.test(value), "Código de sala inválido.");
  return value;
}

function turn(value: Record<string, unknown>) {
  const round = value.round;
  requireRule(typeof round === "number" && Number.isInteger(round) && round >= 1 && round <= 9, invalid);
  return { round, match: identifier(value.match) };
}

export function parseCommand(value: unknown): Command {
  requireRule(value && typeof value === "object" && !Array.isArray(value), invalid);
  const data = value as Record<string, unknown>;
  const type = data.type;
  switch (type) {
    case "create": {
      const seconds = data.seconds === undefined ? 20 : data.seconds;
      requireRule(seconds === 15 || seconds === 20 || seconds === 30,
        "Escolha 15, 20 ou 30 segundos.");
      return { type, ...profile(data), seconds };
    }
    case "join":
      return { type, ...profile(data), code: code(data.code) };
    case "resume":
      return { type, code: code(data.code), token: identifier(data.token) };
    case "start":
    case "leave":
    case "rematch":
      return { type };
    case "kick":
      return { type, playerId: identifier(data.playerId) };
    case "choose":
      requireRule(typeof data.category === "string" && data.category.length <= 100, invalid);
      return { type, ...turn(data), category: data.category };
    case "answer":
      requireRule(typeof data.confident === "boolean", invalid);
      return { type, ...turn(data), choice: index(data.choice), confident: data.confident };
    default:
      throw new RuleError("Comando desconhecido.");
  }
}
