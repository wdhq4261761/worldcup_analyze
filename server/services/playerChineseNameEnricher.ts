/**
 * 球员中文名扩充服务
 * 利用中文维基百科 API 批量查询球员中文名
 */

import { getChinesePlayerName } from './playerChineseNames.js';
import { getAllWorldCup2026Players } from './worldcup2026Source.js';
import * as repo from '../db/repo.js';

// ── 内存缓存 ────────────────────────────────────────────────────────

let enrichedCache: Record<string, string> | null = null;

async function loadEnrichedCache(): Promise<Record<string, string>> {
  if (enrichedCache) return enrichedCache;
  enrichedCache = await repo.getAllEnrichedChineseNames();
  return enrichedCache;
}

function invalidateCache(): void {
  enrichedCache = null;
}

/**
 * 查询 enriched 缓存中的中文名
 * 先查 playerChineseNames 静态表，再查数据库缓存
 */
export async function getEnrichedChineseName(name: string): Promise<string | undefined> {
  // 1. 先查静态表
  const staticResult = getChinesePlayerName(name);
  if (staticResult) return staticResult;

  // 2. 再查数据库缓存
  const cache = await loadEnrichedCache();
  return cache[name] ?? undefined;
}

// ── 中文维基百科 API ────────────────────────────────────────────────

const WIKI_API_URL = 'https://zh.wikipedia.org/w/api.php';
const REQUEST_INTERVAL_MS = 200;

/** 足球相关关键词，用于验证搜索结果确实是足球运动员 */
const FOOTBALL_KEYWORDS = ['足球', '前锋', '中场', '后卫', '门将', '守门员', '边锋', '国脚', '俱乐部', '联赛', '世界杯', '欧洲杯', '亚洲杯', '非洲杯', '美洲杯', '英超', '西甲', '德甲', '意甲', '法甲', '欧冠', '欧联', '世界杯', 'fifa', 'football', 'soccer'];

interface WikiSearchResult {
  title: string;
  snippet: string;
}

interface WikiSearchResponse {
  query?: {
    search: Array<{
      title: string;
      snippet: string;
    }>;
  };
}

/**
 * 搜索中文维基百科，查找球员的中文名
 * @param playerName 英文球员名
 * @returns 中文名或 null
 */
async function searchChineseWikipedia(playerName: string): Promise<string | null> {
  const url = `${WIKI_API_URL}?action=query&list=search&srsearch=${encodeURIComponent(playerName)}&format=json&srlimit=3&origin=*`;

  try {
    const response = await fetch(url, {
      headers: { 'user-agent': 'WorldCupApp/1.0 (research; educational use)' },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) return null;

    const data = await response.json() as WikiSearchResponse;
    const results = data.query?.search ?? [];

    for (const result of results) {
      // 检查搜索结果的 snippet 是否包含足球相关关键词
      const snippetLower = result.snippet.toLowerCase();
      const isFootballRelated = FOOTBALL_KEYWORDS.some((keyword) => snippetLower.includes(keyword.toLowerCase()));

      if (isFootballRelated) {
        // title 通常是中文名
        const title = result.title;
        // 验证 title 包含中文字符
        if (/[\u4e00-\u9fff]/.test(title)) {
          // 排除过长的标题（可能是完整维基百科条目名，如 "某某（足球运动员）"）
          const cleanTitle = title.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim();
          if (cleanTitle.length >= 2 && cleanTitle.length <= 20) {
            return cleanTitle;
          }
          // 如果清理后太短，用原始标题
          if (title.length >= 2 && title.length <= 20) {
            return title;
          }
        }
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * 延迟函数
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ── 批量扩充 ────────────────────────────────────────────────────────

export interface EnrichResult {
  found: number;
  notFound: string[];
  total: number;
  alreadyHad: number;
  errors: string[];
}

/**
 * 对 2026 世界杯所有球员批量查询中文名
 */
export async function enrichChineseNames(): Promise<EnrichResult> {
  const players = await getAllWorldCup2026Players();
  const result: EnrichResult = {
    found: 0,
    notFound: [],
    total: players.length,
    alreadyHad: 0,
    errors: [],
  };

  // 筛选出没有中文名的球员
  const playersWithoutChineseName: Array<{ name: string; teamId: string }> = [];

  for (const player of players) {
    const staticResult = getChinesePlayerName(player.name);
    if (staticResult) {
      result.alreadyHad++;
      continue;
    }

    // 检查数据库缓存
    const cached = await repo.getEnrichedChineseNameFromDb(player.name);
    if (cached) {
      result.alreadyHad++;
      continue;
    }

    playersWithoutChineseName.push({ name: player.name, teamId: player.teamId });
  }

  console.log(`[enricher] 共 ${players.length} 名球员，已有中文名 ${result.alreadyHad}，待查询 ${playersWithoutChineseName.length}`);

  // 批量查询维基百科
  const foundItems: Array<{ nameEn: string; nameCn: string; source: string }> = [];

  for (let i = 0; i < playersWithoutChineseName.length; i++) {
    const player = playersWithoutChineseName[i];

    try {
      const chineseName = await searchChineseWikipedia(player.name);

      if (chineseName) {
        foundItems.push({ nameEn: player.name, nameCn: chineseName, source: 'wikipedia' });
        result.found++;
        console.log(`[enricher] (${i + 1}/${playersWithoutChineseName.length}) ✓ ${player.name} → ${chineseName}`);
      } else {
        result.notFound.push(player.name);
        console.log(`[enricher] (${i + 1}/${playersWithoutChineseName.length}) ✗ ${player.name}`);
      }
    } catch (error) {
      result.errors.push(`${player.name}: ${error instanceof Error ? error.message : '未知错误'}`);
      console.warn(`[enricher] 查询 ${player.name} 时出错:`, error);
    }

    // 请求间隔，避免被封
    if (i < playersWithoutChineseName.length - 1) {
      await sleep(REQUEST_INTERVAL_MS);
    }
  }

  // 批量保存到数据库
  if (foundItems.length > 0) {
    await repo.saveEnrichedChineseNames(foundItems);
    invalidateCache();
    console.log(`[enricher] 已保存 ${foundItems.length} 条中文名到数据库缓存`);
  }

  return result;
}

/**
 * 获取当前 enriched 缓存的状态
 */
export async function getEnrichedChineseNameStatus(): Promise<{
  cached: number;
  total: number;
  missing: number;
}> {
  const players = await getAllWorldCup2026Players();
  let cached = 0;

  for (const player of players) {
    const staticResult = getChinesePlayerName(player.name);
    if (staticResult) {
      cached++;
      continue;
    }
    const dbResult = await repo.getEnrichedChineseNameFromDb(player.name);
    if (dbResult) {
      cached++;
    }
  }

  return {
    cached,
    total: players.length,
    missing: players.length - cached,
  };
}
