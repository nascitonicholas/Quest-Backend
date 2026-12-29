import assert from "node:assert/strict";
import test from "node:test";
import { parseCommand } from "../../dist/adapters/in/commands.js";
import { Games } from "../../dist/application/core/games.js";

const cards = Array.from({ length: 27 }, (_, i) => ({
  category: `Tema ${i % 3}`, text: `Pergunta ${i}`,
  options: ["A", "B", "C", "D"], correct: 0, explanation: "A é a correta.",
}));

function session(size = 2) {
  let now = 0;
  let sequence = 0;
  const states = new Map();
  const removed = new Map();
  const runtime = {
    now: () => now, randomIndex: () => 0,
    id: () => `id-${sequence++}`, token: () => `session-${sequence++}`,
  };
  const games = new Games(cards, runtime, {
    room: (id, state) => states.set(id, state),
    removed: (id, reason) => removed.set(id, reason),
  });
  const send = (id, command) => games.handle(id, parseCommand(command));
  const view = (id = "A") => states.get(id);
  const join = (id) => send(id, { type: "join", name: `Visitante ${id}`, avatar: 0, code: view().code });
  const advance = (ms) => { now += ms; games.tick(); };
  const turn = () => ({ match: view().match, round: view().round });
  const ask = () => {
    const chooser = [...states].find(([, room]) => room.me === view().chooserId);
    send(chooser[0], { type: "choose", ...turn(), category: view().categories[0] });
  };
  const answer = (id, choice = 0, confident = false) =>
    send(id, { type: "answer", ...turn(), choice, confident });
  const ticket = send("A", { type: "create", name: "Ana", avatar: 0 });
  for (const id of ["B", "C", "D"].slice(0, size - 1)) join(id);
  return { games, send, join, view, advance, ask, answer, removed, ticket, turn };
}

test("valida campos recebidos e aplica o tempo padrão", () => {
  const create = { type: "create", name: " Ana ", avatar: 1 };
  assert.deepEqual(parseCommand(create), { ...create, name: "Ana", seconds: 20 });
  for (const input of [null, false, [], {}, { type: "exit" }, { ...create, seconds: 0 },
    { ...create, name: "X" }, { ...create, name: "a".repeat(17) },
    { ...create, name: "A\u202eB" }, { ...create, avatar: 4 },
    { type: "answer", round: 1, match: "id", choice: -1, confident: false },
    { type: "answer", round: 1, match: "id", choice: 0, confident: "true" }]) {
    assert.throws(() => parseCommand(input));
  }
});

test("sala limitada, avatares automáticos e poderes do anfitrião", () => {
  const { send, view, join, removed } = session(1);
  assert.throws(() => send("A", { type: "start" }), /dois/);
  for (const id of ["B", "C", "D"]) join(id);
  assert.equal(view().total, 8);
  assert.deepEqual(view().players.map(p => p.avatar), [0, 1, 2, 3]);
  assert.throws(() => join("E"), /cheia/);
  assert.throws(() => send("B", { type: "start" }), /anfitrião/);
  const target = view("D").me;
  assert.throws(() => send("B", { type: "kick", playerId: target }), /anfitrião/);
  send("A", { type: "kick", playerId: target });
  assert.match(removed.get("D"), /removeu/);
  assert.equal(view().players.length, 3);
  assert.throws(() => send("D", { type: "start" }), /Entre/);
});

test("três pessoas jogam nove rodadas em ordem, sem repetir perguntas e sem vazar respostas", () => {
  const { send, view, ask, answer, advance, turn } = session(3);
  send("A", { type: "start" });
  const seen = new Set();
  const oldMatch = view().match;
  assert.equal(view().total, 9);
  for (let i = 0; i < 9; i++) {
    assert.equal(view().phase, "category");
    assert.equal(view().chooserId, view().players[i % 3].id);
    assert.equal(new Set(view().categories).size, 3);
    ask();
    assert.equal(view().phase, "question");
    assert.equal(view().question.correct, undefined);
    assert.equal(view().result, undefined);
    seen.add(view().question.text);
    if (i > 1) assert.throws(() => answer("A", 0, true), /fichas/);
    answer("A", 0, i < 2);
    assert.deepEqual(view().mine, { choice: 0, confident: i < 2 });
    assert.equal(view("B").mine, undefined);
    assert.equal(view("B").players[0].score, view().players[0].score);
    assert.throws(() => answer("A"), /registrada/);
    answer("B", 1, i < 2);
    answer("C", 0);
    assert.equal(view().phase, "reveal");
    assert.deepEqual(view().result.counts, [2, 1, 0, 0]);
    assert.deepEqual(view().players.map(p => p.delta), [i < 2 ? 150 : 100, 0, 100]);
    advance(7000);
  }
  assert.equal(seen.size, 9);
  assert.equal(view().phase, "finished");
  assert.equal(view().result, undefined);
  assert.deepEqual(view().players.map(p => p.score), [1000, 0, 900]);
  assert.deepEqual(view().players.map(p => p.tokens), [0, 0, 2]);
  assert.throws(() => send("B", { type: "rematch" }), /anfitrião/);
  send("A", { type: "rematch" });
  assert.notEqual(view().match, oldMatch);
  assert.ok(view().players.every(p => p.tokens === 2 && p.score === 0));
  send("A", { type: "start" });
  assert.throws(() => send("A", { type: "choose", ...turn(), match: oldMatch, category: view().categories[0] }), /passou/);
});

test("relógio automático não penaliza omissão e rejeita comando atrasado", () => {
  const { send, view, advance, answer, turn } = session();
  send("A", { type: "start" });
  assert.equal(view().deadline, 10_000);
  assert.throws(() => send("B", { type: "choose", ...turn(), category: view().categories[0] }), /vez/);
  assert.throws(() => send("A", { type: "choose", ...turn(), category: "Inexistente" }), /temas/);
  advance(10_000);
  assert.equal(view().deadline, 30_000);
  answer("B", 2, true);
  advance(20_000);
  assert.equal(view().phase, "reveal");
  assert.throws(() => answer("A"), /aberta/);
  assert.deepEqual(view().players.map(p => [p.score, p.tokens]), [[0, 2], [0, 1]]);
  assert.deepEqual(view().result.counts, [0, 0, 1, 0]);
  advance(7000);
  assert.equal(view().round, 2);
  assert.equal(view().mine, undefined);
  assert.equal(view().question, undefined);
});

test("queda transfere a vez e o anfitrião, retomada revoga o socket anterior", () => {
  const { games, send, view, ticket, removed } = session();
  send("A", { type: "start" });
  games.disconnect("A");
  assert.equal(view("B").hostId, view("B").me);
  assert.equal(view("B").chooserId, view("B").me);
  const resume = { type: "resume", code: ticket.code, token: ticket.token };
  send("X", resume);
  assert.equal(view("X").me, view().me);
  send("Y", resume);
  assert.match(removed.get("X"), /retomada/);
  assert.throws(() => send("X", { type: "leave" }), /Entre/);
  games.disconnect("X");
  assert.ok(view("Y").players.every(p => p.online));
  send("Y", { type: "leave" });
  assert.equal(view("B").phase, "finished");
  assert.throws(() => send("X", resume), /expirou/);
});

test("saída do vencedor preserva o placar até a revanche", () => {
  const { send, ask, answer, advance, view } = session();
  send("A", { type: "start" });
  for (let i = 0; i < 8; i++) {
    ask();
    answer("A", 0);
    answer("B", 1);
    advance(7000);
  }
  send("A", { type: "leave" });
  assert.equal(view("B").phase, "finished");
  assert.deepEqual(view("B").players.map(p => [p.score, p.online]), [[800, false], [0, true]]);
  send("B", { type: "rematch" });
  assert.equal(view("B").players.length, 1);
});

test("o prazo de uma vaga no saguão não recomeça quando a última pessoa cai", () => {
  const { games, ticket, advance, send, join, view } = session(1);
  const second = join("B");
  games.disconnect("A");
  advance(60_000);
  games.disconnect("B");
  advance(60_000);
  assert.throws(() => send("X", { type: "resume", ...ticket }), /expirou/);
  send("Y", { type: "resume", ...second });
  assert.equal(view("Y").players.length, 1);
  assert.equal(view("Y").hostId, view("Y").me);
});

test("salas vazias e inativas expiram e descartam credenciais", () => {
  const { games, ticket, advance, send } = session(1);
  games.disconnect("A");
  advance(120_000);
  assert.throws(() => send("B", { type: "resume", ...ticket }), /encontrada/);
  const idle = session();
  idle.advance(30 * 60_000);
  assert.match(idle.removed.get("A"), /expirou/);
  assert.throws(() => idle.send("B", { type: "start" }), /Entre/);
});
