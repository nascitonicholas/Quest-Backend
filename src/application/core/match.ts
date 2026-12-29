import {
  type Answer, type Card, type Command, type Phase, type Player, type Room,
  type Runtime, type Timing, requireRule,
} from "./contracts.js";

function draw<T>(items: readonly T[], random: Runtime): T {
  const item = items[random.randomIndex(items.length)];
  if (item === undefined) throw new Error("Catálogo insuficiente para o sorteio.");
  return item;
}

export function checkCatalog(cards: readonly Card[]) {
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  for (const card of cards) {
    const key = card.text.trim().toLocaleLowerCase("pt-BR");
    if (!key || seen.has(key) || !card.category.trim() || !card.explanation.trim()
      || card.options.length !== 4 || card.options.some(option => !option.trim())
      || new Set(card.options).size !== 4 || !Number.isInteger(card.correct)
      || card.correct < 0 || card.correct > 3) {
      throw new Error("Revise o catálogo de perguntas.");
    }
    seen.add(key);
    counts.set(card.category, (counts.get(card.category) ?? 0) + 1);
  }
  if (Array.from(counts.values()).filter(size => size >= 9).length < 3) {
    throw new Error("São necessários três temas com nove ou mais perguntas.");
  }
}

type Play = Extract<Command, { type: "choose" | "answer" }>;

export class Match {
  phase: Phase = "lobby";
  deadline: number | null = null;
  private round = 0;
  private total = 0;
  private chooserId = "";
  private categories: string[] = [];
  private card?: Card;
  private result?: NonNullable<Room["result"]>;
  private readonly answers = new Map<string, Answer>();
  private readonly used = new Set<string>();

  constructor(
    readonly id: string,
    readonly seconds: number,
    private readonly players: Player[],
    private readonly cards: readonly Card[],
    private readonly runtime: Runtime,
    private readonly timing: Timing,
  ) {}

  start(now: number) {
    requireRule(this.phase === "lobby", "A partida já começou.");
    requireRule(this.players.filter(p => p.online).length >= 2, "Aguarde pelo menos dois jogadores.");
    this.total = this.players.length === 3 ? 9 : 8;
    this.nextRound(now);
  }

  private clearRound() {
    this.answers.clear();
    delete this.card;
    delete this.result;
    this.categories = [];
    for (const player of this.players) {
      player.answered = false;
      player.delta = 0;
    }
  }

  finish() {
    this.clearRound();
    this.phase = "finished";
    this.deadline = null;
    this.chooserId = "";
  }

  private nextRound(now: number) {
    if (this.round >= this.total) return this.finish();
    this.clearRound();
    this.round++;
    this.phase = "category";
    this.deadline = now + this.timing.categoryMs;
    this.rotate();
    const themes = new Set(this.cards.filter(card => !this.used.has(card.text)).map(card => card.category));
    while (this.categories.length < 3) {
      const category = draw([...themes], this.runtime);
      this.categories.push(category);
      themes.delete(category);
    }
  }

  private rotate() {
    const offset = this.players.findIndex(p => p.id === this.chooserId) + 1;
    const order = this.players.slice(offset).concat(this.players.slice(0, offset));
    this.chooserId = order.find(p => p.online)?.id ?? "";
  }

  private ask(category: string, now: number) {
    const available = this.cards.filter(q => q.category === category && !this.used.has(q.text));
    this.card = draw(available, this.runtime);
    this.used.add(this.card.text);
    this.categories = [];
    this.phase = "question";
    this.deadline = now + (this.timing.questionMs ?? this.seconds * 1000);
  }

  play(player: Player, command: Play, now: number) {
    requireRule(command.round === this.round && command.match === this.id, "Esta rodada já passou.");
    if (command.type === "choose") {
      requireRule(this.phase === "category" && this.chooserId === player.id, "Aguarde sua vez de escolher.");
      requireRule(this.categories.includes(command.category), "Escolha um dos temas disponíveis.");
      this.ask(command.category, now);
      return;
    }
    requireRule(this.phase === "question", "A pergunta não está aberta.");
    requireRule(!this.answers.has(player.id), "Sua resposta já foi registrada.");
    requireRule(!command.confident || player.tokens > 0, "Suas fichas acabaram.");
    this.answers.set(player.id, { choice: command.choice, confident: command.confident });
    player.answered = true;
    if (command.confident) player.tokens--;
    this.presenceChanged(now);
  }

  presenceChanged(now: number) {
    if (!this.players.some(p => p.online)) return;
    if (this.phase === "category" && !this.players.some(p => p.online && p.id === this.chooserId)) {
      this.rotate();
    }
    if (this.phase === "question" && this.players.every(p => !p.online || p.answered)) {
      this.reveal(now);
    }
  }

  private reveal(now: number) {
    const card = this.card;
    if (!card) throw new Error("Rodada sem pergunta.");
    const counts = [0, 0, 0, 0];
    for (const player of this.players) {
      const answer = this.answers.get(player.id);
      if (!answer) continue;
      counts[answer.choice] = (counts[answer.choice] ?? 0) + 1;
      if (answer.choice === card.correct) {
        player.delta = answer.confident ? 150 : 100;
        player.score += player.delta;
      }
    }
    this.result = { correct: card.correct, counts, explanation: card.explanation };
    this.phase = "reveal";
    this.deadline = now + this.timing.revealMs;
  }

  advance(now: number): boolean {
    if (this.deadline === null || now < this.deadline) return false;
    if (this.phase === "category") this.ask(draw(this.categories, this.runtime), now);
    else if (this.phase === "question") this.reveal(now);
    else if (this.phase === "reveal") this.nextRound(now);
    return true;
  }

  view(me: string, code: string, hostId: string, revision: number, serverNow: number): Room {
    const view: Room = {
      code, hostId, me, revision, serverNow,
      match: this.id,
      round: this.round,
      phase: this.phase,
      deadline: this.deadline,
      chooserId: this.chooserId,
      categories: [...this.categories],
      total: this.total || (this.players.length === 3 ? 9 : 8),
      seconds: this.seconds,
      players: this.players.map(player => {
        // O saldo não deve denunciar a confiança de outra pessoa durante a pergunta.
        const hidden = player.id !== me && this.phase === "question" && this.answers.get(player.id)?.confident;
        return { ...player, tokens: hidden ? player.tokens + 1 : player.tokens };
      }),
    };
    if (this.card) {
      const { text, category, options } = this.card;
      view.question = { text, category, options: [...options] };
    }
    if (this.result) view.result = { ...this.result, counts: [...this.result.counts] };
    const mine = this.answers.get(me);
    if (mine) view.mine = { ...mine };
    return view;
  }
}
