import {
  type Card, type Command, type Events, type Player, type Reply,
  type Runtime, type Timing, requireRule, roomAlphabet, RuleError,
} from "./contracts.js";
import { checkCatalog, Match } from "./match.js";

interface Seat {
  player: Player;
  token: string;
  socket: string | null;
  droppedAt: number | null;
}

interface Table {
  code: string;
  players: Player[];
  seats: Map<string, Seat>;
  match: Match;
  hostId: string;
  revision: number;
  updated: number;
}

const defaults: Timing = {
  categoryMs: 10_000,
  revealMs: 7_000,
  emptyMs: 120_000,
  idleMs: 30 * 60_000,
};

const onlyHost = "Só o anfitrião pode fazer isso.";
const expired = "A sala expirou. Crie uma nova sala.";

export class Games {
  private readonly tables = new Map<string, Table>();
  private readonly connections = new Map<string, { table: Table; seat: Seat }>();
  private readonly timing: Timing;

  constructor(
    private readonly cards: readonly Card[],
    private readonly runtime: Runtime,
    private readonly events: Events,
    timing: Partial<Timing> = {},
  ) {
    checkCatalog(cards);
    this.timing = { ...defaults, ...timing };
  }

  private create(seconds: number, now: number): Table {
    requireRule(this.tables.size < 500, "Não há salas livres agora. Tente novamente em instantes.");
    for (let attempt = 0; attempt < 10; attempt++) {
      let code = "";
      for (let i = 0; i < 5; i++) {
        code += roomAlphabet.charAt(this.runtime.randomIndex(roomAlphabet.length));
      }
      if (this.tables.has(code)) continue;
      const players: Player[] = [];
      const match = new Match(this.runtime.id(), seconds, players, this.cards, this.runtime, this.timing);
      const table: Table = {
        code, players, match, seats: new Map(), revision: 0, updated: now, hostId: "",
      };
      this.tables.set(code, table);
      return table;
    }
    throw new RuleError("Não foi possível reservar um código. Tente de novo.");
  }

  private register(table: Table, name: string, preferred: number): Seat {
    requireRule(table.match.phase === "lobby", "A partida já começou.");
    requireRule(table.players.length < 4, "Esta sala está cheia.");
    const key = name.toLocaleLowerCase("pt-BR");
    requireRule(!table.players.some(p => p.name.toLocaleLowerCase("pt-BR") === key),
      "Este apelido já está em uso na sala. Escolha outro.");
    const occupied = new Set(table.players.map(p => p.avatar));
    const avatar = [preferred, 0, 1, 2, 3].find(n => !occupied.has(n));
    requireRule(avatar !== undefined, "Esta sala está cheia.");
    const player: Player = {
      id: this.runtime.id(), name, avatar,
      score: 0, tokens: 2, delta: 0, answered: false, online: true,
    };
    table.players.push(player);
    const seat = { player, socket: null, token: this.runtime.token(), droppedAt: null };
    table.seats.set(player.id, seat);
    return seat;
  }

  private enter(socket: string, command: Extract<Command, {type: "join" | "create" | "resume"}>, now: number): Reply {
    const existing = this.connections.get(socket);
    if (existing && command.type === "resume" && existing.table.code === command.code
      && existing.seat.token === command.token) {
      requireRule(this.refresh(existing.table, now), expired);
      this.send(existing.table, existing.seat, now);
      return { ok: true, code: command.code, token: command.token };
    }
    requireRule(!existing, "Saia da sala atual primeiro.");
    const table = command.type === "create" ? this.create(command.seconds, now) : this.tables.get(command.code);
    requireRule(table, "Sala não encontrada.");
    requireRule(this.refresh(table, now), expired);
    let seat: Seat;
    if (command.type === "resume") {
      const found = [...table.seats.values()].find(candidate => candidate.token === command.token);
      requireRule(found, "Esta sessão expirou. Entre novamente.");
      seat = found;
      if (seat.socket) {
        this.connections.delete(seat.socket);
        this.events.removed(seat.socket, "Sessão retomada em outra conexão.");
      }
    } else {
      seat = this.register(table, command.name, command.avatar);
    }
    seat.socket = socket;
    seat.player.online = true;
    seat.droppedAt = null;
    this.connections.set(socket, { table, seat });
    this.publish(table, now);
    return { ok: true, code: table.code, token: seat.token };
  }

  private send(table: Table, seat: Seat, now: number) {
    if (!seat.socket) return;
    const state = table.match.view(seat.player.id, table.code, table.hostId, table.revision, now);
    this.events.room(seat.socket, state);
  }

  private publish(table: Table, now: number) {
    table.revision++;
    table.updated = now;
    if (!table.players.some(p => p.online && p.id === table.hostId)) {
      table.hostId = table.players.find(p => p.online)?.id ?? "";
    }
    table.match.presenceChanged(now);
    for (const seat of table.seats.values()) this.send(table, seat, now);
  }

  private remove(table: Table, seat: Seat) {
    if (seat.socket) this.connections.delete(seat.socket);
    seat.player.online = false;
    table.seats.delete(seat.player.id);
    const phase = table.match.phase;
    if (phase === "lobby") {
      const index = table.players.indexOf(seat.player);
      if (index >= 0) table.players.splice(index, 1);
    } else if (phase !== "finished" && table.seats.size < 2) {
      table.match.finish();
    }
    if (table.seats.size === 0) this.tables.delete(table.code);
  }

  disconnect(socket: string) {
    const connection = this.connections.get(socket);
    if (!connection) return;
    const { table, seat } = connection;
    this.connections.delete(socket);
    seat.socket = null;
    seat.player.online = false;
    const now = this.runtime.now();
    seat.droppedAt = now;
    this.publish(table, now);
  }

  private rematch(table: Table) {
    requireRule(table.match.phase === "finished", "A partida ainda não terminou.");
    table.players = table.players.filter(p => table.seats.has(p.id));
    for (const p of table.players) {
      p.score = 0;
      p.delta = 0;
      p.tokens = 2;
      p.answered = false;
    }
    table.match = new Match(this.runtime.id(), table.match.seconds, table.players, this.cards, this.runtime, this.timing);
  }

  private manage(table: Table, command: Extract<Command, { type: "start" | "rematch" | "kick" }>, now: number) {
    if (command.type === "start") return table.match.start(now);
    if (command.type === "rematch") return this.rematch(table);
    requireRule(table.match.phase === "lobby", "Só é possível remover jogadores no saguão.");
    const target = table.seats.get(command.playerId);
    requireRule(target && target.player.id !== table.hostId, "Escolha outro jogador.");
    if (target.socket) this.events.removed(target.socket, "O anfitrião removeu você da sala.");
    this.remove(table, target);
  }

  handle(socket: string, command: Command): Reply {
    const now = this.runtime.now();
    if (command.type === "create" || command.type === "join" || command.type === "resume") {
      return this.enter(socket, command, now);
    }
    const connection = this.connections.get(socket);
    requireRule(connection, "Entre em uma sala para jogar.");
    const { table, seat } = connection;
    requireRule(this.refresh(table, now), expired);
    if (command.type === "leave") this.remove(table, seat);
    else if (command.type === "choose" || command.type === "answer") {
      table.match.play(seat.player, command, now);
    } else {
      requireRule(table.hostId === seat.player.id, onlyHost);
      this.manage(table, command, now);
    }
    this.publish(table, now);
    return { ok: true };
  }

  private refresh(table: Table, now: number) {
    const active = table.players.some(player => player.online);
    if (now - table.updated >= (active ? this.timing.idleMs : this.timing.emptyMs)) {
      for (const seat of table.seats.values()) {
        if (!seat.socket) continue;
        this.connections.delete(seat.socket);
        this.events.removed(seat.socket, expired);
      }
      this.tables.delete(table.code);
      return false;
    }
    let changed = active && table.match.advance(now);
    if (table.match.phase === "lobby" || table.match.phase === "finished") {
      for (const seat of table.seats.values()) {
        if (seat.droppedAt !== null && now - seat.droppedAt >= this.timing.emptyMs) {
          this.remove(table, seat);
          changed = true;
        }
      }
    }
    if (changed && active) this.publish(table, now);
    return this.tables.has(table.code);
  }

  tick() {
    const now = this.runtime.now();
    for (const table of this.tables.values()) this.refresh(table, now);
  }
}
