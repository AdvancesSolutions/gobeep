/**
 * Cartola BEETV (app mobile): dados e regras puras.
 * Jogadores, preços, médias e a liga de amigos são de EXEMPLO.
 * A pontuação é simulada de forma determinística (sem fonte de dados real).
 */

export type Pos = 'GOL' | 'ZAG' | 'MEI' | 'ATA';

export interface Player {
  id: string;
  name: string;
  pos: Pos;
  club: string;
  price: number; // preço inicial (Bips)
  avg: number; // média base de pontos por rodada
}

export interface Formation {
  id: string;
  label: string;
  slots: Record<Pos, number>;
}

export const PLAYERS: Player[] = [
  { id: 'g1', name: 'Goleiro FLA', pos: 'GOL', club: 'Flamengo', price: 9, avg: 5.2 },
  { id: 'g2', name: 'Goleiro PAL', pos: 'GOL', club: 'Palmeiras', price: 7, avg: 4.8 },
  { id: 'g3', name: 'Goleiro COR', pos: 'GOL', club: 'Corinthians', price: 5, avg: 4.1 },
  { id: 'z1', name: 'Zagueiro BOT', pos: 'ZAG', club: 'Botafogo', price: 7, avg: 4.9 },
  { id: 'z2', name: 'Zagueiro SAO', pos: 'ZAG', club: 'São Paulo', price: 5, avg: 3.7 },
  { id: 'z3', name: 'Zagueiro FLU', pos: 'ZAG', club: 'Fluminense', price: 9, avg: 6.1 },
  { id: 'm1', name: 'Meia INT', pos: 'MEI', club: 'Internacional', price: 8, avg: 5.6 },
  { id: 'm2', name: 'Meia GRE', pos: 'MEI', club: 'Grêmio', price: 6, avg: 4.2 },
  { id: 'm3', name: 'Meia CAM', pos: 'MEI', club: 'Atlético-MG', price: 4, avg: 3.5 },
  { id: 'm4', name: 'Meia FOR', pos: 'MEI', club: 'Fortaleza', price: 5, avg: 3.6 },
  { id: 'a1', name: 'Atacante VAS', pos: 'ATA', club: 'Vasco', price: 10, avg: 6.8 },
  { id: 'a2', name: 'Atacante CRU', pos: 'ATA', club: 'Cruzeiro', price: 6, avg: 4.6 },
  { id: 'a3', name: 'Atacante BAH', pos: 'ATA', club: 'Bahia', price: 5, avg: 3.9 },
  { id: 'a4', name: 'Atacante SAN', pos: 'ATA', club: 'Santos', price: 4, avg: 3.1 },
];

export const PLAYERS_BY_ID = new Map(PLAYERS.map((p) => [p.id, p]));

/** Formações com 5 vagas (goleiro sempre 1). Todas têm as quatro posições preenchidas. */
export const FORMATIONS: Formation[] = [
  { id: '1-2-1-1', label: '1-2-1-1', slots: { GOL: 1, ZAG: 2, MEI: 1, ATA: 1 } },
  { id: '1-1-2-1', label: '1-1-2-1', slots: { GOL: 1, ZAG: 1, MEI: 2, ATA: 1 } },
  { id: '1-1-1-2', label: '1-1-1-2', slots: { GOL: 1, ZAG: 1, MEI: 1, ATA: 2 } },
];
export const DEFAULT_FORMATION = FORMATIONS[0].id;

export const getFormation = (id: string): Formation =>
  FORMATIONS.find((f) => f.id === id) ?? FORMATIONS[0];

export const POS_ORDER: Pos[] = ['GOL', 'ZAG', 'MEI', 'ATA'];
export const POS_NAME: Record<Pos, string> = { GOL: 'Goleiro', ZAG: 'Zagueiro', MEI: 'Meia', ATA: 'Atacante' };

export const MAX_SQUAD = 5;
export const CAPTAIN_MULT = 1.5;
export const PALPITE_BONUS = 5; // Bips creditados ao registrar o palpite
export const CHEAP_LIMIT = 5; // "Cabe no bolso": preço até 5 Bips
export const MAX_PRICE_MOVE = 0.1; // ±10% por rodada
export const PRICE_SENSITIVITY = 0.25;
export const PALPITE_MATCH = 'Flamengo x Palmeiras';
export const PALPITE_OPTIONS = ['Flamengo vence', 'Empate', 'Palmeiras vence'];
export const FRIENDS = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa'];

/** Hash determinístico de uma string (usado para simular pontuações). */
function hash(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h;
}

/** Pontuação simulada de um jogador numa rodada (sem capitão). */
export function playerRoundScore(p: Player, round: number): number {
  const factor = 0.5 + ((hash(`${round}:${p.id}`) % 100) / 100) * 1.2;
  return Math.round(p.avg * factor * 10) / 10;
}

/** Pontuação simulada de um amigo numa rodada (exemplo). */
export function friendRoundScore(name: string, round: number): number {
  return 40 + (hash(`${round}:${name}`) % 300) / 10;
}

export const round1 = (n: number) => Math.round(n * 10) / 10;

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Preço da próxima rodada: sobe ou desce conforme a pontuação vs. média, com limite de ±10%. */
export function nextPrice(current: number, p: Player, round: number): number {
  const score = playerRoundScore(p, round);
  const move = clamp((score / p.avg - 1) * PRICE_SENSITIVITY, -MAX_PRICE_MOVE, MAX_PRICE_MOVE);
  return Math.max(1, Math.round(current * (1 + move)));
}
