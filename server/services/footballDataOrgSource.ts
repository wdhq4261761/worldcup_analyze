const FOOTBALL_DATA_BASE_URL = 'https://api.football-data.org/v4';
const COMPETITION_CODE = '2000'; // FIFA World Cup
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const TIMEOUT_MS = 10_000;
const RATE_LIMIT_PER_MINUTE = 10;

// ── State ─────────────────────────────────────────────────────────────

let apiKey: string | null = null;
let requestTimestamps: number[] = [];

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

// ── Rate limiting ─────────────────────────────────────────────────────

function checkRateLimit(): boolean {
  const now = Date.now();
  requestTimestamps = requestTimestamps.filter((ts) => now - ts < 60_000);
  if (requestTimestamps.length >= RATE_LIMIT_PER_MINUTE) {
    return false;
  }
  requestTimestamps.push(now);
  return true;
}

// ── Initialization ────────────────────────────────────────────────────

export function initFootballDataSource(apiKeyParam?: string): void {
  apiKey = apiKeyParam ?? process.env.FOOTBALL_DATA_API_KEY ?? null;
}

function ensureInitialized(): boolean {
  if (!apiKey) {
    apiKey = process.env.FOOTBALL_DATA_API_KEY ?? null;
  }
  return apiKey !== null;
}

// ── Public types ──────────────────────────────────────────────────────

export interface FootballDataMatch {
  id: number;
  competition: { id: number; name: string };
  season: { id: number; startDate: string; endDate: string };
  utcDate: string;
  status: string;
  matchday: number;
  stage: string;
  homeTeam: { id: number; name: string; crest: string };
  awayTeam: { id: number; name: string; crest: string };
  score: {
    winner: string | null;
    duration: string;
    fullTime: { home: number | null; away: number | null };
    halfTime: { home: number | null; away: number | null };
  };
}

export interface FootballDataStanding {
  stage: string;
  type: string;
  group: string | null;
  table: Array<{
    position: number;
    team: { id: number; name: string; crest: string };
    playedGames: number;
    won: number;
    draw: number;
    lost: number;
    points: number;
    goalsFor: number;
    goalsAgainst: number;
    goalDifference: number;
  }>;
}

export interface FootballDataScorer {
  player: { id: number; name: string; nationality: string };
  team: { id: number; name: string; crest: string };
  goals: number;
  assists?: number;
}

// ── Typed caches ──────────────────────────────────────────────────────

let matchesCache: CacheEntry<{ matches: FootballDataMatch[] }> | null = null;
let standingsCache: CacheEntry<{ standings: FootballDataStanding[] }> | null = null;
let scorersCache: CacheEntry<{ scorers: FootballDataScorer[] }> | null = null;

// ── Generic fetch with timeout and cache ──────────────────────────────

async function fetchWithCache<T>(
  url: string,
  getCache: () => CacheEntry<T> | null,
  setCache: (entry: CacheEntry<T>) => void,
  forceRefresh = false,
): Promise<T | null> {
  if (!ensureInitialized()) return null;

  const cached = getCache();

  // Return cache if valid
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.data;
  }

  // Rate limit check
  if (!checkRateLimit()) {
    // Return stale cache if rate limited
    if (cached) return cached.data;
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: {
        'X-Auth-Token': apiKey!,
        'Accept': 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      console.warn(`[football-data.org] API returned ${response.status} for ${url}`);
      return cached?.data ?? null;
    }

    const data = await response.json() as T;
    setCache({ data, fetchedAt: Date.now() });
    return data;
  } catch (error) {
    console.warn('[football-data.org] Fetch failed:', error instanceof Error ? error.message : error);
    return cached?.data ?? null;
  } finally {
    clearTimeout(timeout);
  }
}

// ── Public API ────────────────────────────────────────────────────────

export async function fetchWcMatches(forceRefresh = false): Promise<FootballDataMatch[] | null> {
  const url = `${FOOTBALL_DATA_BASE_URL}/competitions/${COMPETITION_CODE}/matches`;
  const result = await fetchWithCache<{ matches: FootballDataMatch[] }>(
    url,
    () => matchesCache,
    (entry) => { matchesCache = entry; },
    forceRefresh,
  );
  if (!result) return null;
  return result.matches ?? null;
}

export async function fetchWcStandings(): Promise<FootballDataStanding[] | null> {
  const url = `${FOOTBALL_DATA_BASE_URL}/competitions/${COMPETITION_CODE}/standings`;
  const result = await fetchWithCache<{ standings: FootballDataStanding[] }>(
    url,
    () => standingsCache,
    (entry) => { standingsCache = entry; },
    false,
  );
  if (!result) return null;
  return result.standings ?? null;
}

export async function fetchWcScorers(): Promise<FootballDataScorer[] | null> {
  const url = `${FOOTBALL_DATA_BASE_URL}/competitions/${COMPETITION_CODE}/scorers`;
  const result = await fetchWithCache<{ scorers: FootballDataScorer[] }>(
    url,
    () => scorersCache,
    (entry) => { scorersCache = entry; },
    false,
  );
  if (!result) return null;
  return result.scorers ?? null;
}

export function getFootballDataSourceStatus(): {
  configured: boolean;
  matchesCached: boolean;
  standingsCached: boolean;
  scorersCached: boolean;
  lastFetched: string | null;
} {
  const allCaches = [matchesCache, standingsCache, scorersCache].filter(Boolean) as CacheEntry<unknown>[];
  const lastFetched = allCaches.sort((a, b) => b.fetchedAt - a.fetchedAt)[0];

  return {
    configured: ensureInitialized(),
    matchesCached: matchesCache !== null,
    standingsCached: standingsCache !== null,
    scorersCached: scorersCache !== null,
    lastFetched: lastFetched ? new Date(lastFetched.fetchedAt).toISOString() : null,
  };
}
