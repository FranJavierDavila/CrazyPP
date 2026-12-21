import { randomBytes } from 'node:crypto';
import type { ServerStore } from '../store/store.js';
import {
  advanceWinner,
  generateRoundRobin,
  generateSingleElimination,
  type BracketFormat,
  type TournamentMatch,
} from './bracket.js';

export interface Tournament {
  id: string;
  name: string;
  format: BracketFormat;
  status: 'open' | 'running' | 'finished';
  participants: string[];
  matches: TournamentMatch[];
  createdAt: number;
  winner?: string | null;
}

export class TournamentService {
  constructor(
    private readonly store: ServerStore,
    private readonly onUpdate?: (t: Tournament) => void,
  ) {}

  async createTournament(name: string, format: BracketFormat = 'single_elim'): Promise<Tournament> {
    const id = randomBytes(6).toString('hex');
    const t: Tournament = {
      id,
      name: name.trim().slice(0, 48) || `Torneo ${id}`,
      format,
      status: 'open',
      participants: [],
      matches: [],
      createdAt: Date.now(),
    };
    await this.store.setTournament(id, t);
    this.onUpdate?.(t);
    return t;
  }

  async registerParticipant(id: string, playerId: string): Promise<Tournament | null> {
    const t = await this.store.getTournament<Tournament>(id);
    if (!t || t.status !== 'open') return null;
    const clean = playerId.trim().slice(0, 32);
    if (!clean) return null;
    if (!t.participants.includes(clean)) {
      t.participants.push(clean);
      await this.store.setTournament(id, t);
      this.onUpdate?.(t);
    }
    return t;
  }

  async startTournament(id: string): Promise<Tournament | null> {
    const t = await this.store.getTournament<Tournament>(id);
    if (!t || t.status !== 'open' || t.participants.length < 2) return null;
    t.matches =
      t.format === 'round_robin'
        ? generateRoundRobin(t.participants)
        : generateSingleElimination(t.participants);
    t.status = 'running';
    await this.store.setTournament(id, t);
    this.onUpdate?.(t);
    return t;
  }

  async reportMatchResult(
    id: string,
    matchId: string,
    winner: string,
    scoreA: number,
    scoreB: number,
  ): Promise<Tournament | null> {
    const t = await this.store.getTournament<Tournament>(id);
    if (!t || t.status !== 'running') return null;
    const updated = advanceWinner(t.matches, matchId, winner, scoreA, scoreB);
    if (!updated) return null;

    if (t.matches.every((m) => m.status === 'done')) {
      t.status = 'finished';
      if (t.format === 'single_elim') {
        const finalMatch = t.matches[t.matches.length - 1];
        t.winner = finalMatch?.winner ?? winner;
      }
    }
    await this.store.setTournament(id, t);
    this.onUpdate?.(t);
    return t;
  }

  async getTournament(id: string): Promise<Tournament | null> {
    return this.store.getTournament<Tournament>(id);
  }

  async listTournaments(): Promise<Tournament[]> {
    return this.store.listTournaments<Tournament>();
  }
}
