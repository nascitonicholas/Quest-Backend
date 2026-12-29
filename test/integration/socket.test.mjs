import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { io } from "socket.io-client";
import { hostGame } from "../client.mjs";

const create = { type: "create", name: "Sol", avatar: 2, seconds: 15 };

test("saúde HTTP, origem e rejeição de mensagens inválidas em uma conexão real", async t => {
  const { url, connect } = await hostGame(t);
  const health = await fetch(`${url}/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true });

  const denied = io(url, {
    autoConnect: false, forceNew: true, reconnection: false, transports: ["websocket"],
    extraHeaders: { Origin: "https://example.invalid" },
  });
  try {
    const failed = once(denied, "connect_error", { signal: AbortSignal.timeout(5000) });
    denied.connect();
    await failed;
    assert.equal(denied.connected, false);
  } finally {
    denied.disconnect();
  }
  const player = await connect();
  for (const command of [{ type: "hack" }, { ...create, seconds: 1 }, { type: "start" }]) {
    const reply = await player.send(command);
    assert.equal(reply.ok, false);
    assert.ok(reply.error);
  }
  await player.ok(create);
  assert.equal(player.state().seconds, 15);
});

test("cada jogador recebe estado privado, com retomada e expulsão limitadas à sala", async t => {
  const { connect, report } = await hostGame(t);
  const first = await connect();
  const guest = await connect();
  const other = await connect();
  const ticket = await first.ok(create);
  assert.match(ticket.code, /^[A-HJ-NP-Z2-9]{5}$/);
  assert.ok(ticket.token.length > 30);
  const second = await other.ok(create);
  assert.notEqual(second.code, ticket.code);
  const duplicate = await guest.send({ type: "join", code: ticket.code, name: "  sOL  ", avatar: 1 });
  assert.equal(duplicate.ok, false);
  assert.match(duplicate.error, /apelido/);
  const entry = await guest.ok({ type: "join", code: ticket.code, name: "Lua", avatar: 2 });
  const both = await first.wait(state => state.players.length === 2);
  assert.equal(both.hostId, both.me);
  assert.notEqual(both.me, guest.state().me);
  assert.notEqual(both.players[0].avatar, both.players[1].avatar);
  assert.equal(JSON.stringify(both).includes(entry.token), false);
  const intruder = await connect();
  assert.equal((await intruder.send({ type: "resume", code: ticket.code, token: second.token })).ok, false);
  assert.equal((await guest.send({ type: "start", playerId: both.me })).ok, false);

  const guestId = guest.state().me;
  guest.socket.disconnect();
  await first.wait(state => state.players.some(p => !p.online));
  const back = await connect();
  await back.ok({ type: "resume", ...entry });
  assert.equal(back.state().me, guestId);
  const notification = once(back.socket, "removed", { signal: AbortSignal.timeout(5000) });
  await first.ok({ type: "kick", playerId: guestId });
  const [message] = await notification;
  assert.match(message, /removeu/);
  assert.equal((await back.send({ type: "resume", ...entry })).ok, false);
  assert.equal(first.state().players.length, 1);
  assert.equal(other.history.length, 1);
  report();
});
