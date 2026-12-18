export type BracketFormat = 'single_elim' | 'round_robin';

export interface TournamentMatch {
  matchId: string;
  round: number;
  index: number;
  playerA: string | null; // null = pendiente o BYE
  playerB: string | null;
  winner: string | null;
  scoreA: number;
  scoreB: number;
  status: 'pending' | 'ready' | 'playing' | 'done';
  roomCode?: string;
  nextMatchId?: string;
  nextSlot?: 'A' | 'B';
}

export function generateSingleElimination(participants: string[]): TournamentMatch[] {
  if (participants.length < 2) return [];
  let size = 2;
  while (size < participants.length) size *= 2;

  const seeded: Array<string | null> = [...participants];
  while (seeded.length < size) seeded.push(null);

  const matches: TournamentMatch[] = [];
  const roundsCount = Math.log2(size);
  const byRound: TournamentMatch[][] = [];

  for (let r = 0; r < roundsCount; r++) {
    const count = size / Math.pow(2, r + 1);
    const arr: TournamentMatch[] = [];
    for (let i = 0; i < count; i++) {
      arr.push({
        matchId: `r${r + 1}-m${i + 1}`,
        round: r + 1,
        index: i,
        playerA: null,
        playerB: null,
        winner: null,
        scoreA: 0,
        scoreB: 0,
        status: 'pending',
      });
    }
    byRound.push(arr);
  }

  // Enlazamos rondas siguientes
  for (let r = 0; r < roundsCount - 1; r++) {
    for (let i = 0; i < byRound[r].length; i++) {
      const nextIdx = Math.floor(i / 2);
      byRound[r][i].nextMatchId = byRound[r + 1][nextIdx].matchId;
      byRound[r][i].nextSlot = i % 2 === 0 ? 'A' : 'B';
    }
  }

  // Rellenamos ronda 1 con emparejamiento 1 vs N, 2 vs N-1...
  const r0 = byRound[0];
  for (let i = 0; i < r0.length; i++) {
    r0[i].playerA = seeded[i];
    r0[i].playerB = seeded[size - 1 - i];
  }

  for (const roundArr of byRound) {
    for (const m of roundArr) {
      matches.push(m);
    }
  }

  // Resolvemos BYEs de ronda 1 automáticamente
  for (const m of r0) {
    if (m.playerA && !m.playerB) {
      advanceWinner(matches, m.matchId, m.playerA, 0, 0);
    } else if (!m.playerA && m.playerB) {
      advanceWinner(matches, m.matchId, m.playerB, 0, 0);
    } else if (m.playerA && m.playerB) {
      m.status = 'ready';
    }
  }

  return matches;
}

export function generateRoundRobin(participants: string[]): TournamentMatch[] {
  if (participants.length < 2) return [];
  const list: Array<string | null> = [...participants];
  if (list.length % 2 === 1) list.push(null); // bye

  const n = list.length;
  const matches: TournamentMatch[] = [];
  for (let round = 0; round < n - 1; round++) {
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a && b) {
        matches.push({
          matchId: `rr-r${round + 1}-m${i + 1}`,
          round: round + 1,
          index: i,
          playerA: a,
          playerB: b,
          winner: null,
          scoreA: 0,
          scoreB: 0,
          status: 'ready',
        });
      }
    }
    // Rotación círculo (fijo el índice 0)
    const last = list.pop()!;
    list.splice(1, 0, last);
  }
  return matches;
}

export function advanceWinner(
  matches: TournamentMatch[],
  matchId: string,
  winner: string,
  scoreA: number,
  scoreB: number,
): TournamentMatch | null {
  const m = matches.find((x) => x.matchId === matchId);
  if (!m) return null;
  m.winner = winner;
  m.scoreA = scoreA;
  m.scoreB = scoreB;
  m.status = 'done';

  if (m.nextMatchId) {
    const next = matches.find((x) => x.matchId === m.nextMatchId);
    if (next) {
      if (m.nextSlot === 'A') next.playerA = winner;
      else next.playerB = winner;
      if (next.playerA && next.playerB && next.status === 'pending') {
        next.status = 'ready';
      }
    }
  }
  return m;
}
