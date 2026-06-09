import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import type { GroupStandingRow, Match, MatchResultUpdate, Team, WorldCup2026Standings } from '../../shared/types.js';

const dataDir = path.resolve(process.cwd(), 'data');
const filePath = path.join(dataDir, 'match-results-2026.json');
export const FIFA_2026_STANDINGS_URL = 'https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/standings';
const FIFA_2026_RESULTS_URL = 'https://api.fifa.com/api/v3/calendar/matches?language=en&count=500&idCompetition=17&idSeason=285023';

type StandingRow = GroupStandingRow;

type FifaLocalized = Array<{ Locale: string; Description: string }>;
type FifaTeam = {
  IdTeam?: string;
  TeamName?: FifaLocalized;
};
type FifaMatch = {
  MatchNumber?: number;
  Home?: FifaTeam;
  Away?: FifaTeam;
  HomeTeamScore?: number | null;
  AwayTeamScore?: number | null;
  Winner?: string | null;
};

const teamSlugByFifaName: Record<string, string> = {
  Mexico: 'mexico',
  'South Africa': 'south-africa',
  'Korea Republic': 'south-korea',
  Czechia: 'czechia',
  Canada: 'canada',
  'Bosnia and Herzegovina': 'bosnia-herzegovina',
  Qatar: 'qatar',
  Switzerland: 'switzerland',
  Brazil: 'brazil',
  Morocco: 'morocco',
  Haiti: 'haiti',
  Scotland: 'scotland',
  USA: 'usa',
  Paraguay: 'paraguay',
  Australia: 'australia',
  Türkiye: 'turkiye',
  Germany: 'germany',
  Curaçao: 'curacao',
  "Côte d'Ivoire": 'ivory-coast',
  Ecuador: 'ecuador',
  Netherlands: 'netherlands',
  Japan: 'japan',
  Sweden: 'sweden',
  Tunisia: 'tunisia',
  Belgium: 'belgium',
  Egypt: 'egypt',
  'IR Iran': 'iran',
  'New Zealand': 'new-zealand',
  Spain: 'spain',
  'Cabo Verde': 'cape-verde',
  'Saudi Arabia': 'saudi-arabia',
  Uruguay: 'uruguay',
  France: 'france',
  Senegal: 'senegal',
  Iraq: 'iraq',
  Norway: 'norway',
  Argentina: 'argentina',
  Algeria: 'algeria',
  Austria: 'austria',
  Jordan: 'jordan',
  Portugal: 'portugal',
  'Congo DR': 'dr-congo',
  Uzbekistan: 'uzbekistan',
  Colombia: 'colombia',
  England: 'england',
  Croatia: 'croatia',
  Ghana: 'ghana',
  Panama: 'panama',
};

const localized = (items?: FifaLocalized) => items?.find((item) => item.Locale === 'en-GB')?.Description ?? items?.[0]?.Description ?? '';

async function fetchFifa2026ResultUpdates() {
  const response = await fetch(FIFA_2026_RESULTS_URL, {
    headers: {
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/125 Safari/537.36',
      accept: 'application/json',
    },
  });
  if (!response.ok) throw new Error(`FIFA 2026 API ${response.status}`);
  const data = await response.json() as { Results?: FifaMatch[] };

  return (data.Results ?? []).flatMap((match) => {
    if (!match.MatchNumber || match.HomeTeamScore === null || match.HomeTeamScore === undefined || match.AwayTeamScore === null || match.AwayTeamScore === undefined) return [];
    const matchId = `2026-match-${match.MatchNumber.toString().padStart(3, '0')}`;
    const homeTeamId = teamSlugByFifaName[localized(match.Home?.TeamName)] ? `2026-${teamSlugByFifaName[localized(match.Home?.TeamName)]}` : undefined;
    const awayTeamId = teamSlugByFifaName[localized(match.Away?.TeamName)] ? `2026-${teamSlugByFifaName[localized(match.Away?.TeamName)]}` : undefined;
    const winnerTeamId = match.Winner && match.Winner === match.Home?.IdTeam
      ? homeTeamId
      : match.Winner && match.Winner === match.Away?.IdTeam
        ? awayTeamId
        : match.HomeTeamScore > match.AwayTeamScore
          ? homeTeamId
          : match.HomeTeamScore < match.AwayTeamScore
            ? awayTeamId
            : undefined;

    return [{
      matchId,
      homeScore: match.HomeTeamScore,
      awayScore: match.AwayTeamScore,
      winnerTeamId,
      status: '已完赛' as const,
      updatedAt: new Date().toISOString(),
    }];
  });
}

function readUpdates(): Record<string, MatchResultUpdate> {
  if (!existsSync(filePath)) return {};
  try {
    return JSON.parse(readFileSync(filePath, 'utf-8')) as Record<string, MatchResultUpdate>;
  } catch {
    return {};
  }
}

function writeUpdates(updates: Record<string, MatchResultUpdate>) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(filePath, `${JSON.stringify(updates, null, 2)}\n`, 'utf-8');
}

function slotId(label: string) {
  return `slot:${label}`;
}

function slotLabel(id: string) {
  return id.startsWith('slot:') ? id.slice(5) : id;
}

function matchNumber(matchId: string) {
  return Number(matchId.replace('2026-match-', ''));
}

function getLoser(match: Match) {
  if (!match.winnerTeamId || match.winnerTeamId.startsWith('slot:')) return undefined;
  if (match.homeTeamId === match.winnerTeamId) return match.awayTeamId.startsWith('slot:') ? undefined : match.awayTeamId;
  if (match.awayTeamId === match.winnerTeamId) return match.homeTeamId.startsWith('slot:') ? undefined : match.homeTeamId;
  return undefined;
}

function sortStanding(a: StandingRow, b: StandingRow, teams: Team[]) {
  const strength = (teamId: string) => teams.find((team) => team.id === teamId)?.strength ?? 0;
  return b.points - a.points
    || b.goalDiff - a.goalDiff
    || b.goalsFor - a.goalsFor
    || strength(b.teamId) - strength(a.teamId)
    || a.teamId.localeCompare(b.teamId);
}

function groupStandings(matches: Match[], teams: Team[]) {
  const rows = new Map<string, StandingRow>();
  const ensure = (teamId: string) => {
    const groupName = teams.find((team) => team.id === teamId)?.groupName ?? '';
    if (!rows.has(teamId)) rows.set(teamId, { teamId, groupName, played: 0, wins: 0, draws: 0, losses: 0, points: 0, goalsFor: 0, goalsAgainst: 0, goalDiff: 0 });
    return rows.get(teamId)!;
  };

  matches.filter((match) => match.stage.startsWith('小组赛') && match.homeScore !== undefined && match.awayScore !== undefined).forEach((match) => {
    if (match.homeTeamId.startsWith('slot:') || match.awayTeamId.startsWith('slot:')) return;
    const home = ensure(match.homeTeamId);
    const away = ensure(match.awayTeamId);
    home.played += 1;
    away.played += 1;
    home.goalsFor += match.homeScore!;
    home.goalsAgainst += match.awayScore!;
    away.goalsFor += match.awayScore!;
    away.goalsAgainst += match.homeScore!;
    home.goalDiff = home.goalsFor - home.goalsAgainst;
    away.goalDiff = away.goalsFor - away.goalsAgainst;
    if (match.homeScore! > match.awayScore!) {
      home.wins += 1;
      away.losses += 1;
      home.points += 3;
    } else if (match.homeScore! < match.awayScore!) {
      away.wins += 1;
      home.losses += 1;
      away.points += 3;
    }
    else {
      home.draws += 1;
      away.draws += 1;
      home.points += 1;
      away.points += 1;
    }
  });

  return 'ABCDEFGHIJKL'.split('').reduce<Record<string, StandingRow[]>>((acc, groupName) => {
    acc[groupName] = teams
      .filter((team) => team.year === 2026 && team.groupName === groupName)
      .map((team) => rows.get(team.id) ?? { teamId: team.id, groupName, played: 0, wins: 0, draws: 0, losses: 0, points: 0, goalsFor: 0, goalsAgainst: 0, goalDiff: 0 })
      .sort((a, b) => sortStanding(a, b, teams));
    return acc;
  }, {});
}

function groupComplete(rows: StandingRow[]) {
  return rows.length === 4 && rows.every((row) => row.played === 3);
}

function resolveGroupSlot(label: string, standings: Record<string, StandingRow[]>, usedThirds: Set<string>) {
  const first = /^1st Group ([A-L])$/.exec(label);
  if (first) {
    const rows = standings[first[1]];
    return groupComplete(rows) ? rows[0]?.teamId : undefined;
  }

  const second = /^2nd Group ([A-L])$/.exec(label);
  if (second) {
    const rows = standings[second[1]];
    return groupComplete(rows) ? rows[1]?.teamId : undefined;
  }

  const third = /^Best 3rd \(([^)]+)\)$/.exec(label);
  if (third) {
    const allowedGroups = third[1].split('/');
    if (!allowedGroups.every((groupName) => groupComplete(standings[groupName]))) return undefined;
    const candidate = allowedGroups
      .map((groupName) => standings[groupName][2])
      .filter((row) => row && !usedThirds.has(row.teamId))
      .sort((a, b) => sortStanding(a, b, []))[0];
    if (candidate) {
      usedThirds.add(candidate.teamId);
      return candidate.teamId;
    }
  }

  return undefined;
}

function resolveProgressSlot(label: string, matchesByNumber: Map<number, Match>) {
  const winner = /^Winner M(\d+)$/.exec(label);
  if (winner) {
    const match = matchesByNumber.get(Number(winner[1]));
    return match?.winnerTeamId?.startsWith('slot:') ? undefined : match?.winnerTeamId;
  }
  const loser = /^Loser M(\d+)$/.exec(label);
  if (loser) {
    const match = matchesByNumber.get(Number(loser[1]));
    return match ? getLoser(match) : undefined;
  }
  return undefined;
}

function applyScores(matches: Match[], updates: Record<string, MatchResultUpdate>) {
  return matches.map((match) => {
    const update = updates[match.id];
    if (!update || update.status !== '已完赛') return match;
    const winnerTeamId = update.winnerTeamId
      ?? (update.homeScore !== undefined && update.awayScore !== undefined && update.homeScore !== update.awayScore
        ? update.homeScore > update.awayScore ? match.homeTeamId : match.awayTeamId
        : undefined);
    return {
      ...match,
      homeScore: update.homeScore,
      awayScore: update.awayScore,
      winnerTeamId,
    };
  });
}

function resolveSlots(matches: Match[], teams: Team[]) {
  const standings = groupStandings(matches, teams);
  let resolved = matches;

  for (let i = 0; i < 4; i += 1) {
    const usedThirds = new Set<string>();
    const matchesByNumber = new Map(resolved.map((match) => [matchNumber(match.id), match]));
    resolved = resolved.map((match) => {
      const resolve = (teamId: string) => {
        if (!teamId.startsWith('slot:')) return teamId;
        const label = slotLabel(teamId);
        return resolveGroupSlot(label, standings, usedThirds) ?? resolveProgressSlot(label, matchesByNumber) ?? teamId;
      };
      return {
        ...match,
        homeSlot: match.homeSlot ?? (match.homeTeamId.startsWith('slot:') ? match.homeTeamId : undefined),
        awaySlot: match.awaySlot ?? (match.awayTeamId.startsWith('slot:') ? match.awayTeamId : undefined),
        homeTeamId: resolve(match.homeTeamId),
        awayTeamId: resolve(match.awayTeamId),
        winnerSlot: match.winnerTeamId?.startsWith('slot:') ? match.winnerTeamId : undefined,
      };
    });
  }

  return resolved;
}

export function applyWorldCup2026Results(matches: Match[], teams: Team[]) {
  return resolveSlots(applyScores(matches, readUpdates()), teams);
}

export function getWorldCup2026Standings(matches: Match[], teams: Team[]): WorldCup2026Standings {
  const resolvedMatches = applyWorldCup2026Results(matches, teams);
  return {
    sourceUrl: FIFA_2026_STANDINGS_URL,
    updatedAt: new Date().toISOString(),
    groups: groupStandings(resolvedMatches, teams),
    knockout: resolvedMatches.filter((match) => !match.stage.startsWith('小组赛')),
  };
}

export function listWorldCup2026ResultUpdates() {
  return Object.values(readUpdates()).sort((a, b) => a.matchId.localeCompare(b.matchId));
}

export function saveWorldCup2026ResultUpdate(input: Omit<MatchResultUpdate, 'updatedAt'>) {
  const updates = readUpdates();
  const update: MatchResultUpdate = { ...input, updatedAt: new Date().toISOString() };
  updates[input.matchId] = update;
  writeUpdates(updates);
  return update;
}

export async function refreshWorldCup2026Results() {
  let officialUpdates: MatchResultUpdate[] = [];
  let sourceError: string | undefined;
  try {
    const updates = readUpdates();
    officialUpdates = await fetchFifa2026ResultUpdates();
    officialUpdates.forEach((update) => {
      updates[update.matchId] = update;
    });
    if (officialUpdates.length) writeUpdates(updates);
  } catch (error) {
    sourceError = error instanceof Error ? error.message : '未知错误';
  }

  return {
    success: !sourceError,
    source: FIFA_2026_RESULTS_URL,
    message: sourceError
      ? `FIFA 官方 API 暂时不可用：${sourceError}。已保留现有本地赛果。`
      : officialUpdates.length
      ? '已从 FIFA 官方 API 刷新 2026 赛果，本地结果文件会在下一次读取赛程时合并并解析晋级席位。'
      : '已连接 FIFA 官方 API；当前未发现已完赛比分，保留现有本地赛果。',
    records: Object.keys(readUpdates()).length,
    officialRecords: officialUpdates.length,
    checkedAt: new Date().toISOString(),
  };
}
