export type Phase = "lobby" | "category" | "question" | "reveal" | "finished";

export interface Player {
  id: string;
  name: string;
  avatar: number;
  score: number;
  tokens: number;
  online: boolean;
  answered: boolean;
  delta: number;
}

export interface Answer {
  choice: number;
  confident: boolean;
}

export interface Room {
  code: string;
  match: string;
  phase: Phase;
  revision: number;
  round: number;
  total: number;
  seconds: number;
  players: Player[];
  hostId: string;
  chooserId: string;
  categories: string[];
  deadline: number | null;
  serverNow: number;
  question?: { category: string; text: string; options: string[] };
  result?: { correct: number; counts: number[]; explanation: string };
  me: string;
  mine?: Answer;
}

export type Command =
  | { type: "create"; name: string; avatar: number; seconds: number }
  | { type: "join"; code: string; name: string; avatar: number }
  | { type: "resume"; code: string; token: string }
  | { type: "leave" }
  | { type: "start" }
  | { type: "choose"; category: string; round: number; match: string }
  | { type: "answer"; round: number; choice: number; confident: boolean; match: string }
  | { type: "rematch" }
  | { type: "kick"; playerId: string };

export type Reply =
  | { ok: true; code?: string; token?: string }
  | { ok: false; error: string };

export interface Card {
  category: string;
  text: string;
  options: string[];
  correct: number;
  explanation: string;
}

export interface Events {
  room(connection: string, view: Room): void;
  removed(connection: string, reason: string): void;
}

export interface Runtime {
  now(): number;
  randomIndex(limit: number): number;
  id(): string;
  token(): string;
}

export interface Timing {
  categoryMs: number;
  questionMs?: number;
  revealMs: number;
  emptyMs: number;
  idleMs: number;
}

export const roomAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class RuleError extends Error {}

export function requireRule(condition: unknown, message: string): asserts condition {
  if (!condition) throw new RuleError(message);
}
