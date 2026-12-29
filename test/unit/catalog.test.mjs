import assert from "node:assert/strict";
import test from "node:test";
import { checkCatalog } from "../../dist/application/core/match.js";
import { questions } from "../../dist/data/questions.js";

test("o catálogo de produção é íntegro e traz fontes para os temas", () => {
  checkCatalog(questions);
  assert.equal(questions.length, 200);
  const topics = new Map();
  for (const question of questions) {
    assert.ok(question.source.trim());
    topics.set(question.category, (topics.get(question.category) ?? 0) + 1);
  }
  assert.equal(topics.size, 8);
  for (const count of topics.values()) assert.equal(count, 25);
});

test("não permite enunciado duplicado, índice inválido ou sorteio sem temas suficientes", () => {
  assert.throws(() => checkCatalog([...questions, questions[0]]), /catálogo/);
  assert.throws(() => checkCatalog([{ ...questions[0], correct: 4 }]), /catálogo/);
  assert.throws(() => checkCatalog(questions.slice(0, 2)), /temas/);
});
