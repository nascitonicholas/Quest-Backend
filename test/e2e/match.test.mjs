import assert from "node:assert/strict";
import test from "node:test";
import { hostGame } from "../client.mjs";

test("dois clientes Socket.IO completam a partida e pedem revanche", async t => {
  const { connect, report } = await hostGame(t, {
    timing: { categoryMs: 3000, questionMs: 3000, revealMs: 100 },
  });
  const a = await connect();
  const b = await connect();
  const { code } = await a.ok({ type: "create", name: "Aurora", avatar: 0, seconds: 20 });
  await b.ok({ type: "join", name: "Brisa", avatar: 1, code });
  await a.ok({ type: "start" });
  const match = a.state().match;
  const seen = new Set();
  const scores = [0, 0];
  for (let round = 1; round <= 8; round++) {
    const choosing = room => room.phase === "category" && room.round === round;
    const chooser = round % 2 === 1 ? a : b;
    const turn = await chooser.wait(choosing);
    assert.equal(turn.me, turn.chooserId);
    assert.equal(turn.total, 8);
    await chooser.ok({ type: "choose", match, round, category: turn.categories[0] });
    const asking = room => room.phase === "question" && room.round === round;
    const [one, two] = await Promise.all([a.wait(asking), b.wait(asking)]);
    assert.deepEqual(one.question, two.question);
    assert.deepEqual(Object.keys(one.question).sort(), ["category", "options", "text"]);
    assert.equal(one.result, undefined);
    seen.add(one.question.text);
    const confident = round <= 2;
    await a.ok({ type: "answer", match, round, choice: 0, confident });
    const waiting = await b.wait(room => asking(room) && room.players[0].answered);
    assert.equal(waiting.mine, undefined);
    assert.equal(waiting.players[0].tokens, Math.max(0, 3 - round));
    assert.equal(waiting.result, undefined);
    assert.deepEqual(a.state().mine, { choice: 0, confident });
    await b.ok({ type: "answer", match, round, choice: 1, confident: false });
    const reveal = room => room.phase === "reveal" && room.round === round;
    const [left, right] = await Promise.all([a.wait(reveal), b.wait(reveal)]);
    assert.deepEqual(left.result, right.result);
    assert.equal(right.players[0].tokens, Math.max(0, 2 - round));
    assert.deepEqual(left.result.counts, [1, 1, 0, 0]);
    assert.ok(left.result.explanation);
    if (left.result.correct === 0) scores[0] += confident ? 150 : 100;
    if (left.result.correct === 1) scores[1] += 100;
    assert.deepEqual(left.players.map(player => player.score), scores);
  }
  assert.equal(seen.size, 8);
  const finished = state => state.phase === "finished";
  for (const client of [a, b]) {
    const final = await client.wait(finished);
    assert.deepEqual(final.players.map(player => player.score), scores);
    assert.deepEqual(final.players.map(player => player.tokens), [0, 2]);
    assert.equal(final.deadline, null);
    assert.equal(final.result, undefined);
    assert.ok(client.history.every((state, i, all) => !i || state.revision > all[i - 1].revision));
  }
  await a.ok({ type: "rematch" });
  const lobby = await b.wait(state => state.phase === "lobby" && state.match !== match);
  assert.ok(lobby.players.every(player => player.score === 0 && player.tokens === 2));
  report();
});
