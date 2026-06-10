import { readFileSync } from 'fs';
import path from 'path';
import type { PlayerXgStats, TeamXgStats } from '../../shared/types.js';

// StatsBomb data directory relative to project root
const DATA_ROOT = path.resolve(process.cwd(), 'data/imports/statsbomb');

// ── Types for StatsBomb data ──────────────────────────────────────────

interface StatsBombMatch {
  match_id: number;
  competition: { competition_id: number; season_id: number };
  home_team: { home_team_id: number; home_team_name: string };
  away_team: { away_team_id: number; away_team_name: string };
  home_score?: number;
  away_score?: number;
}

interface StatsBombEvent {
  id: string;
  type: { name: string };
  team: { id: number; name: string };
  player?: { id: number; name: string };
  shot?: {
    statsbomb_xg?: number;
    outcome?: { name: string };
  };
  goalkeeper?: {
    type?: { name: string };
  };
}

interface GoalkeeperAgg {
  playerName: string;
  teamName: string;
  saves: number;
  goalsConceded: number;
  cleanSheets: number;
  matchesPlayed: Set<number>;
  matchConceded: Map<number, boolean>;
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

export function loadStatsBombMatches(
  competitionId = 43,
  seasonId = 106,
): StatsBombMatch[] {
  const filePath = path.join(DATA_ROOT, 'matches', String(competitionId), `${seasonId}.json`);
  const data = readJsonFile<StatsBombMatch[]>(filePath);
  return data ?? [];
}

export function loadStatsBombEvents(matchId: number): StatsBombEvent[] {
  const filePath = path.join(DATA_ROOT, 'events', `${matchId}.json`);
  const data = readJsonFile<StatsBombEvent[]>(filePath);
  return data ?? [];
}

export interface ExtractedGoalkeeperStat {
  playerName: string;
  teamName: string;
  saves: number;
  goalsConceded: number;
  cleanSheets: number;
  saveRate: number;
}

export function extractGoalkeeperStats(
  competitionId = 43,
  seasonId = 106,
): ExtractedGoalkeeperStat[] {
  const matches = loadStatsBombMatches(competitionId, seasonId);
  if (matches.length === 0) return [];

  const gkMap = new Map<string, GoalkeeperAgg>();

  for (const match of matches) {
    const events = loadStatsBombEvents(match.match_id);
    if (!events) continue;

    // Track which GKs conceded in this match
    const matchGkConceded = new Map<string, boolean>();

    for (const event of events) {
      if (event.type.name === 'Goal Keeper' && event.player && event.goalkeeper) {
        const gkKey = `${event.player.id}`;
        const gkName = event.player.name;
        const teamName = event.team.name;
        const gkType = event.goalkeeper.type?.name ?? '';

        if (!gkMap.has(gkKey)) {
          gkMap.set(gkKey, {
            playerName: gkName,
            teamName,
            saves: 0,
            goalsConceded: 0,
            cleanSheets: 0,
            matchesPlayed: new Set(),
            matchConceded: new Map(),
          });
        }

        const gk = gkMap.get(gkKey)!;
        gk.matchesPlayed.add(match.match_id);

        if (gkType === 'Shot Saved') {
          gk.saves++;
        } else if (gkType === 'Goal Conceded') {
          gk.goalsConceded++;
          matchGkConceded.set(gkKey, true);
          gk.matchConceded.set(match.match_id, true);
        } else if (gkType === 'Collected' || gkType === 'Keeper Sweeper') {
          // Other GK actions — no stat change
        }
      }
    }

    // After processing all events for a match, update clean sheet tracking
    // is done after all matches are processed
  }

  // Calculate clean sheets and save rate
  const results: ExtractedGoalkeeperStat[] = [];
  for (const gk of gkMap.values()) {
    let cleanSheets = 0;
    for (const matchId of gk.matchesPlayed) {
      if (!gk.matchConceded.has(matchId)) {
        cleanSheets++;
      }
    }

    const totalShots = gk.saves + gk.goalsConceded;
    const saveRate = totalShots > 0 ? (gk.saves / totalShots) * 100 : 0;

    results.push({
      playerName: gk.playerName,
      teamName: gk.teamName,
      saves: gk.saves,
      goalsConceded: gk.goalsConceded,
      cleanSheets,
      saveRate: Math.round(saveRate * 10) / 10,
    });
  }

  return results;
}

export function extractPlayerXgStats(
  competitionId = 43,
  seasonId = 106,
): PlayerXgStats[] {
  const matches = loadStatsBombMatches(competitionId, seasonId);
  if (matches.length === 0) return [];

  const playerMap = new Map<string, {
    playerName: string;
    teamName: string;
    teamId: string;
    totalXg: number;
    shots: number;
    goals: number;
  }>();

  for (const match of matches) {
    const events = loadStatsBombEvents(match.match_id);
    if (!events) continue;

    for (const event of events) {
      if (event.type.name !== 'Shot' || !event.player) continue;

      const playerKey = `${event.player.id}`;
      const xg = event.shot?.statsbomb_xg ?? 0;
      const isGoal = event.shot?.outcome?.name === 'Goal';

      if (!playerMap.has(playerKey)) {
        playerMap.set(playerKey, {
          playerName: event.player.name,
          teamName: event.team.name,
          teamId: String(event.team.id),
          totalXg: 0,
          shots: 0,
          goals: 0,
        });
      }

      const entry = playerMap.get(playerKey)!;
      entry.totalXg += xg;
      entry.shots++;
      if (isGoal) entry.goals++;
    }
  }

  return Array.from(playerMap.entries()).map(([playerId, data]) => ({
    playerId,
    playerName: data.playerName,
    teamId: data.teamId,
    teamName: data.teamName,
    totalXg: Math.round(data.totalXg * 100) / 100,
    shots: data.shots,
    goals: data.goals,
    xgPerShot: data.shots > 0 ? Math.round((data.totalXg / data.shots) * 1000) / 1000 : 0,
  }));
}

export function extractTeamXgStats(
  competitionId = 43,
  seasonId = 106,
): TeamXgStats[] {
  const matches = loadStatsBombMatches(competitionId, seasonId);
  if (matches.length === 0) return [];

  const teamMap = new Map<string, {
    teamName: string;
    totalXg: number;
    totalXga: number;
    matchIds: Set<number>;
  }>();

  // Initialize all teams from matches
  for (const match of matches) {
    const homeId = String(match.home_team.home_team_id);
    const awayId = String(match.away_team.away_team_id);

    if (!teamMap.has(homeId)) {
      teamMap.set(homeId, { teamName: match.home_team.home_team_name, totalXg: 0, totalXga: 0, matchIds: new Set() });
    }
    if (!teamMap.has(awayId)) {
      teamMap.set(awayId, { teamName: match.away_team.away_team_name, totalXg: 0, totalXga: 0, matchIds: new Set() });
    }
  }

  // Process events to accumulate xG
  for (const match of matches) {
    const homeId = String(match.home_team.home_team_id);
    const awayId = String(match.away_team.away_team_id);

    teamMap.get(homeId)!.matchIds.add(match.match_id);
    teamMap.get(awayId)!.matchIds.add(match.match_id);

    const events = loadStatsBombEvents(match.match_id);
    if (!events) continue;

    for (const event of events) {
      if (event.type.name !== 'Shot') continue;

      const xg = event.shot?.statsbomb_xg ?? 0;
      const shootingTeamId = String(event.team.id);

      // xG for the shooting team, xG against the opponent
      const shootingTeam = teamMap.get(shootingTeamId);
      if (shootingTeam) {
        shootingTeam.totalXg += xg;
      }

      // The opponent concedes this xG
      const opponentId = shootingTeamId === homeId ? awayId : homeId;
      const opponentTeam = teamMap.get(opponentId);
      if (opponentTeam) {
        opponentTeam.totalXga += xg;
      }
    }
  }

  return Array.from(teamMap.entries()).map(([teamId, data]) => {
    const matchCount = data.matchIds.size;
    return {
      teamId,
      teamName: data.teamName,
      avgXg: matchCount > 0 ? Math.round((data.totalXg / matchCount) * 100) / 100 : 0,
      avgXga: matchCount > 0 ? Math.round((data.totalXga / matchCount) * 100) / 100 : 0,
      totalXg: Math.round(data.totalXg * 100) / 100,
      totalXga: Math.round(data.totalXga * 100) / 100,
      matches: matchCount,
    };
  });
}
