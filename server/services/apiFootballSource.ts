const API_FOOTBALL_BASE_URL = 'https://v3.football.api-sports.io';
const WC_LEAGUE_ID = 1; // FIFA World Cup
const WC_SEASON = 2026;
const TIMEOUT_MS = 10_000;
const DAILY_QUOTA = 100;

// ── State ─────────────────────────────────────────────────────────────

let apiKey: string | null = null;
let dailyUsage = 0;
let usageResetDate: string = new Date().toISOString().slice(0, 10);

// ── Quota management ──────────────────────────────────────────────────

function resetQuotaIfNeeded(): void {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== usageResetDate) {
    dailyUsage = 0;
    usageResetDate = today;
  }
}

function canMakeRequest(): boolean {
  resetQuotaIfNeeded();
  return dailyUsage < DAILY_QUOTA;
}

function incrementUsage(): void {
  resetQuotaIfNeeded();
  dailyUsage++;
}

// ── Initialization ────────────────────────────────────────────────────

export function initApiFootballSource(apiKeyParam?: string): void {
  apiKey = apiKeyParam ?? process.env.API_FOOTBALL_KEY ?? null;
}

function ensureInitialized(): boolean {
  if (!apiKey) {
    apiKey = process.env.API_FOOTBALL_KEY ?? null;
  }
  return apiKey !== null;
}

// ── Generic fetch ─────────────────────────────────────────────────────

async function fetchFromApi<T>(endpoint: string): Promise<T | null> {
  if (!ensureInitialized()) return null;
  if (!canMakeRequest()) {
    console.warn('[api-football] Daily quota exceeded');
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const url = `${API_FOOTBALL_BASE_URL}${endpoint}`;
    const response = await fetch(url, {
      headers: {
        'x-apisports-key': apiKey!,
      },
      signal: controller.signal,
    });

    incrementUsage();

    if (!response.ok) {
      console.warn(`[api-football] API returned ${response.status} for ${endpoint}`);
      return null;
    }

    const data = await response.json() as { response: T };
    return data.response;
  } catch (error) {
    console.warn('[api-football] Fetch failed:', error instanceof Error ? error.message : error);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// ── Response types ────────────────────────────────────────────────────

export interface ApiFootballTeam {
  id: number;
  name: string;
  logo: string;
  country: string;
}

export interface ApiFootballPlayer {
  player: {
    id: number;
    name: string;
    firstname: string;
    lastname: string;
    age: number;
    nationality: string;
    photo: string;
  };
  statistics: Array<{
    team: { id: number; name: string; logo: string };
    league: { id: number; name: string };
    games: { appearances: number; minutes: number; number: number | null; position: string; rating: string | null; captain: boolean };
    substitutes: { in: number; out: number; bench: number };
    shots: { total: number | null; on: number | null };
    goals: { total: number | null; conceded: number | null; assists: number | null; saves: number | null };
    passes: { total: number | null; key: number | null; accuracy: string | null };
    tackles: { total: number | null; blocks: number | null; interceptions: number | null };
    duels: { total: number | null; won: number | null };
    dribbles: { attempts: number | null; success: number | null; past: number | null };
    fouls: { drawn: number | null; committed: number | null };
    cards: { yellow: number; yellowred: number; red: number };
    penalty: { won: number | null; committed: number | null; scored: number | null; missed: number | null; saved: number | null };
  }>;
}

export interface ApiFootballFixture {
  fixture: {
    id: number;
    date: string;
    status: string;
    shortName?: string;
  };
  league: {
    id: number;
    name: string;
    round: string;
  };
  teams: {
    home: { id: number; name: string; logo: string; winner: boolean | null };
    away: { id: number; name: string; logo: string; winner: boolean | null };
  };
  goals: {
    home: number | null;
    away: number | null;
  };
}

export interface ApiFootballStanding {
  league: {
    id: number;
    name: string;
    standings: Array<Array<{
      rank: number;
      team: { id: number; name: string; logo: string };
      points: number;
      goalsDiff: number;
      all: {
        played: number;
        win: number;
        draw: number;
        lose: number;
        goals: { for: number; against: number };
      };
    }>>;
  };
}

// ── Public API ────────────────────────────────────────────────────────

export async function fetchWcTeams(): Promise<ApiFootballTeam[] | null> {
  return fetchFromApi<ApiFootballTeam[]>(`/teams?league=${WC_LEAGUE_ID}&season=${WC_SEASON}`);
}

export async function fetchWcPlayers(teamId: number): Promise<ApiFootballPlayer[] | null> {
  return fetchFromApi<ApiFootballPlayer[]>(`/players?league=${WC_LEAGUE_ID}&season=${WC_SEASON}&team=${teamId}`);
}

export async function fetchWcFixtures(): Promise<ApiFootballFixture[] | null> {
  return fetchFromApi<ApiFootballFixture[]>(`/fixtures?league=${WC_LEAGUE_ID}&season=${WC_SEASON}`);
}

export async function fetchWcStandings(): Promise<ApiFootballStanding[] | null> {
  return fetchFromApi<ApiFootballStanding[]>(`/standings?league=${WC_LEAGUE_ID}&season=${WC_SEASON}`);
}

/** 按球员姓名搜索球员 */
export async function searchPlayer(name: string): Promise<ApiFootballPlayer[] | null> {
  return fetchFromApi<ApiFootballPlayer[]>(`/players?search=${encodeURIComponent(name)}&season=2024`);
}

/** 按球员ID和赛季获取详细统计 */
export async function fetchPlayerByIdSeason(playerId: number, season: number = 2024): Promise<ApiFootballPlayer | null> {
  const results = await fetchFromApi<ApiFootballPlayer[]>(`/players?id=${playerId}&season=${season}`);
  return results?.[0] ?? null;
}

export function getApiFootballStatus(): {
  configured: boolean;
  dailyQuota: number;
  dailyUsed: number;
  quotaResetDate: string;
} {
  resetQuotaIfNeeded();
  return {
    configured: ensureInitialized(),
    dailyQuota: DAILY_QUOTA,
    dailyUsed: dailyUsage,
    quotaResetDate: usageResetDate,
  };
}
