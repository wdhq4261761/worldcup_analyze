import type { FifaRankingItem, FifaRankingResponse } from '../../shared/types.js';
import { findCountryCodeByTeamName, findTeamIdByCountryCode } from './fifaCountryCodeMap.js';
import { listFifaRankings, saveFifaRankings } from '../db/repo.js';

const FIFA_RANKINGS_URL = 'https://api.fifa.com/api/v3/rankings?count=250&gender=1&language=en';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface CachedRanking {
  data: FifaRankingItem[];
  fetchedAt: number;
  source: 'fifa-api' | 'cache' | 'fallback';
}

let memoryCache: CachedRanking | null = null;

// FIFA API response item structure
interface FifaApiRankingItem {
  rankingItem: {
    rank: number;
    tag: string; // 3-letter country code
    name: string; // team English name
    confederation: string;
    totalPoints: number;
    decimalTotalPoints: number;
    rankingMovement: number;
    prevRank: number;
    matches: number;
    pubDate: string;
  };
}

interface FifaApiResponse {
  rankings: FifaApiRankingItem[];
}

function parseFifaApiResponse(apiData: FifaApiResponse): FifaRankingItem[] {
  if (!apiData?.rankings || !Array.isArray(apiData.rankings)) return [];
  return apiData.rankings.map((item) => {
    const r = item.rankingItem;
    const countryCode = r.tag;
    const teamId = findTeamIdByCountryCode(countryCode) ?? null;
    return {
      rank: r.rank,
      teamNameEn: r.name,
      teamId,
      countryCode,
      confederation: r.confederation,
      totalPoints: r.totalPoints,
      rankingMovement: r.rankingMovement,
      prevRank: r.prevRank,
      matches: r.matches,
      pubDate: r.pubDate,
    };
  });
}

async function fetchFromApi(): Promise<{ items: FifaRankingItem[]; source: 'fifa-api' }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const response = await fetch(FIFA_RANKINGS_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/125 Safari/537.36',
        'Accept': 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`FIFA API returned ${response.status}`);
    }

    const apiData = await response.json() as FifaApiResponse;
    const items = parseFifaApiResponse(apiData);
    return { items, source: 'fifa-api' };
  } finally {
    clearTimeout(timeout);
  }
}

async function loadFromDb(): Promise<FifaRankingItem[]> {
  try {
    const rows = await listFifaRankings();
    if (rows.length === 0) return [];
    return rows.map((row) => ({
      rank: row.rank,
      teamNameEn: row.teamNameEn,
      teamId: findTeamIdByCountryCode(row.id) ?? null,
      countryCode: row.id,
      confederation: row.confederation ?? '',
      totalPoints: row.totalPoints ?? 0,
      rankingMovement: row.rankingMovement ?? 0,
      prevRank: row.prevRank ?? 0,
      matches: row.matches ?? 0,
      pubDate: row.pubDate ?? '',
    }));
  } catch {
    return [];
  }
}

async function persistToDb(items: FifaRankingItem[]): Promise<void> {
  try {
    const now = new Date().toISOString();
    await saveFifaRankings(items.map((item) => ({
      id: item.countryCode,
      rank: item.rank,
      teamNameEn: item.teamNameEn,
      confederation: item.confederation,
      totalPoints: item.totalPoints,
      decimalTotalPoints: item.totalPoints,
      rankingMovement: item.rankingMovement,
      prevRank: item.prevRank,
      matches: item.matches,
      pubDate: item.pubDate,
      updatedAt: now,
    })));
  } catch (error) {
    console.error('[fifa-ranking] Failed to persist rankings to DB:', error);
  }
}

export async function fetchFifaRankings(forceRefresh = false): Promise<FifaRankingResponse> {
  const now = Date.now();

  // Return memory cache if valid and not forced
  if (!forceRefresh && memoryCache && now - memoryCache.fetchedAt < CACHE_TTL_MS) {
    return {
      rankings: memoryCache.data,
      updatedAt: new Date(memoryCache.fetchedAt).toISOString(),
      source: memoryCache.source,
    };
  }

  // Try fetching from API
  try {
    const { items, source } = await fetchFromApi();
    if (items.length > 0) {
      memoryCache = { data: items, fetchedAt: now, source };
      await persistToDb(items);
      return {
        rankings: items,
        updatedAt: new Date(now).toISOString(),
        source,
      };
    }
  } catch (error) {
    console.warn('[fifa-ranking] API fetch failed:', error instanceof Error ? error.message : error);
  }

  // Fallback: try DB cache
  const dbItems = await loadFromDb();
  if (dbItems.length > 0) {
    memoryCache = { data: dbItems, fetchedAt: now, source: 'cache' };
    return {
      rankings: dbItems,
      updatedAt: new Date(now).toISOString(),
      source: 'cache',
    };
  }

  // Fallback: return stale memory cache or empty
  if (memoryCache) {
    return {
      rankings: memoryCache.data,
      updatedAt: new Date(memoryCache.fetchedAt).toISOString(),
      source: 'fallback',
    };
  }

  return {
    rankings: [],
    updatedAt: new Date(now).toISOString(),
    source: 'fallback',
  };
}

export function getFifaRankByTeamName(teamNameEn: string): number | undefined {
  if (!memoryCache) return undefined;
  const item = memoryCache.data.find((r) => r.teamNameEn === teamNameEn);
  return item?.rank;
}

export function getFifaRankByCountryCode(countryCode: string): number | undefined {
  if (!memoryCache) return undefined;
  const item = memoryCache.data.find((r) => r.countryCode === countryCode);
  return item?.rank;
}

export function getRankingMovement(teamNameEn: string): number | undefined {
  if (!memoryCache) return undefined;
  const item = memoryCache.data.find((r) => r.teamNameEn === teamNameEn);
  return item?.rankingMovement;
}

export function calculateStrengthFromPoints(
  decimalPoints: number,
  maxPoints: number,
  minPoints: number,
): number {
  if (maxPoints === minPoints) return 50;
  const normalized = (decimalPoints - minPoints) / (maxPoints - minPoints);
  return Math.round(normalized * 40 + 60); // maps to 60-100 range
}

export function getFifaRankingStatus(): { cached: boolean; itemCount: number; fetchedAt: string | null; source: string | null } {
  return {
    cached: memoryCache !== null,
    itemCount: memoryCache?.data.length ?? 0,
    fetchedAt: memoryCache ? new Date(memoryCache.fetchedAt).toISOString() : null,
    source: memoryCache?.source ?? null,
  };
}
