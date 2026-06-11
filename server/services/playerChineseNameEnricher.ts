/**
 * 球员中文名扩充服务
 * 利用中文维基百科 API 批量查询球员中文名
 */

import { getChinesePlayerName } from './playerChineseNames.js';
import { getPlayerMarketValue } from './playerMarketValues.js';
import { getAllWorldCup2026Players } from './worldcup2026Source.js';
import { getMarketValueFromTransfermarkt, isTransfermarktApiAvailable } from './transfermarktService.js';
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

/** 清理中文维基条目标题 */
function cleanChineseTitle(title: string): string | null {
  // 移除消歧义括号，如 "卡洛斯·罗德里格斯（足球运动员）" → "卡洛斯·罗德里格斯"
  let clean = title.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim();
  // 移除多余空格
  clean = clean.replace(/\s+/g, ' ').trim();
  // 验证包含中文字符
  if (!/[\u4e00-\u9fff]/.test(clean)) return null;
  // 长度检查
  if (clean.length < 2 || clean.length > 20) return null;
  return clean;
}

/**
 * 通过英文维基百科 langlinks 批量获取球员中文名
 * 单次最多 50 个标题，返回 Map<英文名, 中文名>
 */
async function batchGetChineseNamesFromEnWiki(playerNames: string[]): Promise<Map<string, string>> {
  const results = new Map<string, string>();
  const BATCH_SIZE = 50;
  const WIKI_API = 'https://en.wikipedia.org/w/api.php';

  for (let i = 0; i < playerNames.length; i += BATCH_SIZE) {
    const batch = playerNames.slice(i, i + BATCH_SIZE);
    const titles = batch.join('|');
    const url = `${WIKI_API}?action=query&prop=langlinks&titles=${encodeURIComponent(titles)}&lllang=zh&format=json&origin=*`;

    try {
      const response = await fetch(url, {
        headers: { 'user-agent': 'WorldCupApp/1.0 (research; educational use)' },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;

      const data = await response.json() as {
        query: {
          pages: Record<string, {
            pageid?: number;
            title: string;
            langlinks?: Array<{ lang: string; '*': string }>;
            missing?: string;
          }>;
        };
      };

      for (const page of Object.values(data.query.pages)) {
        if (page.missing || !page.langlinks || page.langlinks.length === 0) continue;
        const zhTitle = page.langlinks[0]['*'];
        const cleanName = cleanChineseTitle(zhTitle);
        if (cleanName) {
          results.set(page.title, cleanName);
        }
      }
    } catch (error) {
      console.warn('[enricher] enwiki langlinks 请求失败:', error instanceof Error ? error.message : error);
    }

    // 请求间隔
    if (i + BATCH_SIZE < playerNames.length) {
      await sleep(500);
    }
  }

  return results;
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

  // 过滤掉明显脏数据的球员名（长度异常、包含无关文本）
  const isCleanName = (name: string) =>
    name.length >= 3 && name.length <= 45 &&
    !/FIFA|World Cup|Group |squad|Cookie|Privacy|Terms|Copyright|highlight|medal|Olympic|replay|Forwards|Midfielders|Goalkeepers/i.test(name) &&
    !/^(who |on \d|while |and |he |with |As |All |from |the |was |after |before |during |for |in |to |of |relentless )/i.test(name) &&
    !/\d{4}/.test(name) &&
    !/;\s/.test(name) &&  // 包含分号的多人拼接
    !/\(loan|Bayern|Madrid|captain|vice/i.test(name);  // 括号中的俱乐部说明

  const cleanPlayers = playersWithoutChineseName.filter(p => isCleanName(p.name));
  const dirtyCount = playersWithoutChineseName.length - cleanPlayers.length;
  console.log(`[enricher] 过滤掉 ${dirtyCount} 条脏数据，剩余 ${cleanPlayers.length} 条有效球员名`);

  // 批量通过英文维基 langlinks 查询中文名
  const playerNames = cleanPlayers.map(p => p.name);
  console.log(`[enricher] 开始批量查询 ${playerNames.length} 名球员的中文名（通过英文维基 langlinks）`);

  const wikiResults = await batchGetChineseNamesFromEnWiki(playerNames);
  console.log(`[enricher] 英文维基返回 ${wikiResults.size} 条中文名`);

  // 用于模糊匹配的标准化函数
  const normalizeForMatch = (name: string) =>
    name.replace(/[\s''.`\-·.]/g, '').toLowerCase();

  const foundItems: Array<{ nameEn: string; nameCn: string; source: string }> = [];

  for (const player of playersWithoutChineseName) {
    // 精确匹配
    let chineseName = wikiResults.get(player.name);
    // 模糊匹配：维基返回的 title 标准化后与球员名标准化后比较
    if (!chineseName) {
      const playerNorm = normalizeForMatch(player.name);
      for (const [wikiTitle, cnName] of wikiResults) {
        if (normalizeForMatch(wikiTitle) === playerNorm) {
          chineseName = cnName;
          break;
        }
      }
    }
    if (chineseName) {
      foundItems.push({ nameEn: player.name, nameCn: chineseName, source: 'wikipedia-enwiki-langlinks' });
      result.found++;
    } else {
      result.notFound.push(player.name);
    }
  }
  
  console.log(`[enricher] 批量查询完成：找到 ${result.found} 条，未找到 ${result.notFound.length} 条`);

  // 批量保存到数据库
  if (foundItems.length > 0) {
    await repo.saveEnrichedChineseNames(foundItems);
    invalidateCache();
    console.log(`[enricher] 已保存 ${foundItems.length} 条中文名到数据库缓存`);
  }

  return result;
}

/**
 * 获取球员身价
 * 优先使用 Transfermarkt API，fallback 到静态数据
 * @param name 球员英文名
 * @returns 身价字符串，如 "5000万欧元"，未找到返回 undefined
 */
export async function getPlayerMarketValueByName(name: string): Promise<string | undefined> {
  // 1. 先查静态数据
  const staticValue = getPlayerMarketValue(name);
  if (staticValue) return staticValue;

  // 2. 尝试 Transfermarkt API
  if (await isTransfermarktApiAvailable()) {
    const tmValue = await getMarketValueFromTransfermarkt(name);
    if (tmValue) return tmValue;
  }

  return undefined;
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
