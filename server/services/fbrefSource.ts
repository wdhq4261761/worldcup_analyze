import { readFileSync } from 'fs';
import path from 'path';

const DATA_ROOT = path.resolve(process.cwd(), 'data/imports');

// ── FBref data types ──────────────────────────────────────────────────

export interface FbrefGoalkeeper {
  player: string;
  nation?: string;
  team: string;
  age?: number;
  born?: number;
  matchesPlayed?: number;
  goalsAgainst?: number;
  goalsAgainstPer90?: number;
  saves?: number;
  savePct?: number;
  cleanSheets?: number;
  cleanSheetPct?: number;
  psxg?: number;
  [key: string]: unknown;
}

export interface FbrefPlayerStats {
  player: string;
  nation?: string;
  team: string;
  position?: string;
  age?: number;
  matchesPlayed?: number;
  goals?: number;
  assists?: number;
  xg?: number;
  xgAssist?: number;
  [key: string]: unknown;
}

export interface FbrefMatch {
  date: string;
  homeTeam: string;
  awayTeam: string;
  homeScore?: number;
  awayScore?: number;
  round?: string;
  venue?: string;
  [key: string]: unknown;
}

// ── File reading helpers ──────────────────────────────────────────────

function readJsonFile<T>(filePath: string): T | null {
  try {
    const content = readFileSync(filePath, 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

// ── Public API ────────────────────────────────────────────────────────

export function loadFbrefGoalkeepers(year: number): FbrefGoalkeeper[] | null {
  const filePath = path.join(DATA_ROOT, `fbref-goalkeepers-${year}.json`);
  return readJsonFile<FbrefGoalkeeper[]>(filePath);
}

export function loadFbrefPlayerStats(year: number): FbrefPlayerStats[] | null {
  const filePath = path.join(DATA_ROOT, `fbref-players-${year}.json`);
  return readJsonFile<FbrefPlayerStats[]>(filePath);
}

export function loadFbrefMatches(year: number): FbrefMatch[] | null {
  const filePath = path.join(DATA_ROOT, `fbref-matches-${year}.json`);
  return readJsonFile<FbrefMatch[]>(filePath);
}
