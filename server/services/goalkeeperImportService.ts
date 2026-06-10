import { extractGoalkeeperStats as extractSbGkStats, extractPlayerXgStats, extractTeamXgStats } from './statsbombSource.js';
import { loadFbrefGoalkeepers } from './fbrefSource.js';
import { teams } from '../data/worldcupData.js';
import { getWorldCup2026Teams } from './worldcup2026Source.js';
import { getBaidu2022Teams } from './baidu2022Source.js';
import type { GoalkeeperStat } from '../../shared/types.js';

// ── Team name fuzzy matching ──────────────────────────────────────────

function findTeamIdByName(teamName: string, year: number): string | null {
  const allTeams = year === 2026
    ? getWorldCup2026Teams()
    : year === 2022
      ? getBaidu2022Teams()
      : teams.filter((t) => t.year === year);

  const searchName = teamName.toLowerCase().trim();

  // Exact match first
  const exact = allTeams.find((t) => t.nameEn.toLowerCase() === searchName);
  if (exact) return exact.id;

  // Includes match
  const includes = allTeams.find(
    (t) => t.nameEn.toLowerCase().includes(searchName) || searchName.includes(t.nameEn.toLowerCase()),
  );
  if (includes) return includes.id;

  return null;
}

// ── Import from StatsBomb ─────────────────────────────────────────────

export interface ImportResult {
  source: string;
  imported: number;
  skipped: number;
  errors: string[];
}

export async function importGoalkeeperStatsFromStatsBomb(year = 2022): Promise<ImportResult> {
  const result: ImportResult = { source: 'StatsBomb', imported: 0, skipped: 0, errors: [] };

  // StatsBomb competition 43 = FIFA World Cup, season 106 = 2022
  const competitionId = 43;
  const seasonId = year === 2022 ? 106 : 0;

  if (seasonId === 0) {
    result.errors.push(`No StatsBomb season mapping for year ${year}`);
    return result;
  }

  try {
    const gkStats = extractSbGkStats(competitionId, seasonId);

    for (const gk of gkStats) {
      const teamId = findTeamIdByName(gk.teamName, year);
      if (!teamId) {
        result.skipped++;
        result.errors.push(`Team not found: ${gk.teamName}`);
        continue;
      }

      // Write to goalkeeper stats via the in-memory data store
      const existing = teams.find((t) => t.id === teamId);
      if (!existing) {
        result.skipped++;
        continue;
      }

      // We store imported GK stats in the goalkeepers array in worldcupData
      const { goalkeepers } = await import('../data/worldcupData.js');
      const existingIdx = goalkeepers.findIndex(
        (g) => g.teamId === teamId && g.playerName.toLowerCase() === gk.playerName.toLowerCase(),
      );

      const stat: GoalkeeperStat = {
        id: `sb-gk-${teamId}-${gk.playerName.replace(/\s+/g, '-').toLowerCase()}`,
        teamId,
        playerName: gk.playerName,
        saves: gk.saves,
        goalsConceded: gk.goalsConceded,
        cleanSheets: gk.cleanSheets,
        saveRate: gk.saveRate,
      };

      if (existingIdx >= 0) {
        goalkeepers[existingIdx] = stat;
      } else {
        goalkeepers.push(stat);
      }
      result.imported++;
    }
  } catch (error) {
    result.errors.push(error instanceof Error ? error.message : 'Unknown error');
  }

  return result;
}

// ── Import from FBref ─────────────────────────────────────────────────

export async function importGoalkeeperStatsFromFbref(year = 2022): Promise<ImportResult> {
  const result: ImportResult = { source: 'FBref', imported: 0, skipped: 0, errors: [] };

  try {
    const fbrefData = loadFbrefGoalkeepers(year);
    if (!fbrefData) {
      result.errors.push(`No FBref goalkeeper data found for year ${year}`);
      return result;
    }

    const { goalkeepers } = await import('../data/worldcupData.js');

    for (const gk of fbrefData) {
      const teamName = gk.team ?? '';
      const teamId = findTeamIdByName(teamName, year);
      if (!teamId) {
        result.skipped++;
        result.errors.push(`Team not found: ${teamName}`);
        continue;
      }

      const playerName = gk.player ?? '';
      const saves = gk.saves ?? 0;
      const goalsConceded = gk.goalsAgainst ?? 0;
      const cleanSheets = gk.cleanSheets ?? 0;
      const totalShots = saves + goalsConceded;
      const saveRate = totalShots > 0 && gk.savePct != null
        ? gk.savePct
        : totalShots > 0
          ? Math.round((saves / totalShots) * 1000) / 10
          : 0;

      const existingIdx = goalkeepers.findIndex(
        (g) => g.teamId === teamId && g.playerName.toLowerCase() === playerName.toLowerCase(),
      );

      const stat: GoalkeeperStat = {
        id: `fb-gk-${teamId}-${playerName.replace(/\s+/g, '-').toLowerCase()}`,
        teamId,
        playerName,
        saves,
        goalsConceded,
        cleanSheets,
        saveRate,
        psxg: gk.psxg ?? undefined,
      };

      if (existingIdx >= 0) {
        goalkeepers[existingIdx] = stat;
      } else {
        goalkeepers.push(stat);
      }
      result.imported++;
    }
  } catch (error) {
    result.errors.push(error instanceof Error ? error.message : 'Unknown error');
  }

  return result;
}

// ── xG import ─────────────────────────────────────────────────────────

export async function importXgStats(year = 2022): Promise<{
  playerXg: ImportResult;
  teamXg: ImportResult;
}> {
  const competitionId = 43;
  const seasonId = year === 2022 ? 106 : 0;

  const playerResult: ImportResult = { source: 'StatsBomb-PlayerXg', imported: 0, skipped: 0, errors: [] };
  const teamResult: ImportResult = { source: 'StatsBomb-TeamXg', imported: 0, skipped: 0, errors: [] };

  if (seasonId === 0) {
    playerResult.errors.push(`No StatsBomb season mapping for year ${year}`);
    teamResult.errors.push(`No StatsBomb season mapping for year ${year}`);
    return { playerXg: playerResult, teamXg: teamResult };
  }

  try {
    const playerXg = extractPlayerXgStats(competitionId, seasonId);
    playerResult.imported = playerXg.length;

    const teamXg = extractTeamXgStats(competitionId, seasonId);
    teamResult.imported = teamXg.length;
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    playerResult.errors.push(msg);
    teamResult.errors.push(msg);
  }

  return { playerXg: playerResult, teamXg: teamResult };
}
