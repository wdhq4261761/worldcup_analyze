import { readFileSync, existsSync } from 'fs';
import path from 'path';

const DATA_ROOT = path.resolve(process.cwd(), 'data/imports/kaggle');

// ── CSV parsing ───────────────────────────────────────────────────────

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsv(content: string): string[][] {
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
  return lines.map(parseCsvLine);
}

// ── Team appearances data ─────────────────────────────────────────────

interface TeamAppearanceRow {
  team: string;
  year: number;
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
}

let cachedAppearances: TeamAppearanceRow[] | null = null;

function loadTeamAppearances(): TeamAppearanceRow[] {
  if (cachedAppearances) return cachedAppearances;

  const filePath = path.join(DATA_ROOT, 'team_appearances.csv');
  if (!existsSync(filePath)) {
    return [];
  }

  try {
    const content = readFileSync(filePath, 'utf-8');
    const rows = parseCsv(content);
    if (rows.length < 2) return [];

    const header = rows[0];
    const teamIdx = header.findIndex((h) => h.toLowerCase().includes('team'));
    const yearIdx = header.findIndex((h) => h.toLowerCase().includes('year'));
    const gamesIdx = header.findIndex((h) => h.toLowerCase().includes('games') || h.toLowerCase().includes('played'));
    const winsIdx = header.findIndex((h) => h.toLowerCase() === 'wins' || h.toLowerCase().includes('win'));
    const drawsIdx = header.findIndex((h) => h.toLowerCase() === 'draws' || h.toLowerCase().includes('draw'));
    const lossesIdx = header.findIndex((h) => h.toLowerCase() === 'losses' || h.toLowerCase().includes('loss'));
    const gfIdx = header.findIndex((h) => h.toLowerCase().includes('goals_for') || h.toLowerCase().includes('goalsfor'));
    const gaIdx = header.findIndex((h) => h.toLowerCase().includes('goals_against') || h.toLowerCase().includes('goalsagainst'));

    const result: TeamAppearanceRow[] = [];
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (row.length < 2) continue;

      result.push({
        team: teamIdx >= 0 ? row[teamIdx] : row[0],
        year: yearIdx >= 0 ? parseInt(row[yearIdx], 10) : 0,
        gamesPlayed: gamesIdx >= 0 ? parseInt(row[gamesIdx], 10) || 0 : 0,
        wins: winsIdx >= 0 ? parseInt(row[winsIdx], 10) || 0 : 0,
        draws: drawsIdx >= 0 ? parseInt(row[drawsIdx], 10) || 0 : 0,
        losses: lossesIdx >= 0 ? parseInt(row[lossesIdx], 10) || 0 : 0,
        goalsFor: gfIdx >= 0 ? parseInt(row[gfIdx], 10) || 0 : 0,
        goalsAgainst: gaIdx >= 0 ? parseInt(row[gaIdx], 10) || 0 : 0,
      });
    }

    cachedAppearances = result;
    return result;
  } catch {
    return [];
  }
}

// ── Public API ────────────────────────────────────────────────────────

export function loadTeamAppearancesData(): TeamAppearanceRow[] {
  return loadTeamAppearances();
}

export function calculateHistoricalWinRate(teamNameEn: string): number {
  const appearances = loadTeamAppearances().filter(
    (row) => row.team.toLowerCase() === teamNameEn.toLowerCase()
      || row.team.toLowerCase().includes(teamNameEn.toLowerCase())
      || teamNameEn.toLowerCase().includes(row.team.toLowerCase()),
  );

  if (appearances.length === 0) return 0;

  const totalGames = appearances.reduce((sum, row) => sum + row.gamesPlayed, 0);
  const totalWins = appearances.reduce((sum, row) => sum + row.wins, 0);

  return totalGames > 0 ? Math.round((totalWins / totalGames) * 1000) / 1000 : 0;
}

export function getWorldCupAppearances(teamNameEn: string): number {
  const appearances = loadTeamAppearances().filter(
    (row) => row.team.toLowerCase() === teamNameEn.toLowerCase()
      || row.team.toLowerCase().includes(teamNameEn.toLowerCase())
      || teamNameEn.toLowerCase().includes(row.team.toLowerCase()),
  );

  // Count distinct years
  const years = new Set(appearances.map((row) => row.year));
  return years.size;
}

export function calculateHistoricalGoalAvg(teamNameEn: string): {
  goalsForAvg: number;
  goalsAgainstAvg: number;
} {
  const appearances = loadTeamAppearances().filter(
    (row) => row.team.toLowerCase() === teamNameEn.toLowerCase()
      || row.team.toLowerCase().includes(teamNameEn.toLowerCase())
      || teamNameEn.toLowerCase().includes(row.team.toLowerCase()),
  );

  if (appearances.length === 0) return { goalsForAvg: 0, goalsAgainstAvg: 0 };

  const totalGoalsFor = appearances.reduce((sum, row) => sum + row.goalsFor, 0);
  const totalGoalsAgainst = appearances.reduce((sum, row) => sum + row.goalsAgainst, 0);
  const wcCount = new Set(appearances.map((row) => row.year)).size;

  return {
    goalsForAvg: wcCount > 0 ? Math.round((totalGoalsFor / wcCount) * 100) / 100 : 0,
    goalsAgainstAvg: wcCount > 0 ? Math.round((totalGoalsAgainst / wcCount) * 100) / 100 : 0,
  };
}

export function getTeamHistoricalDetails(teamNameEn: string): Array<{
  year: number;
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
}> {
  return loadTeamAppearances()
    .filter(
      (row) => row.team.toLowerCase() === teamNameEn.toLowerCase()
        || row.team.toLowerCase().includes(teamNameEn.toLowerCase())
        || teamNameEn.toLowerCase().includes(row.team.toLowerCase()),
    )
    .map((row) => ({
      year: row.year,
      gamesPlayed: row.gamesPlayed,
      wins: row.wins,
      draws: row.draws,
      losses: row.losses,
      goalsFor: row.goalsFor,
      goalsAgainst: row.goalsAgainst,
    }))
    .sort((a, b) => b.year - a.year);
}

export function isKaggleDataAvailable(): boolean {
  const filePath = path.join(DATA_ROOT, 'team_appearances.csv');
  return existsSync(filePath);
}
