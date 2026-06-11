/**
 * Transfermarkt API 身价查询服务
 * 本地服务地址: http://localhost:8000
 */

const TM_API_URL = 'http://localhost:8000';

// 内存缓存
const marketValueCache = new Map<string, string>();

interface TransfermarktSearchResult {
  id: string;
  name: string;
  position: string;
  club: { id: string; name: string };
  age: number;
  nationalities: string[];
  marketValue?: number;
}

interface TransfermarktSearchResponse {
  updatedAt: string;
  query: string;
  pageNumber: number;
  lastPageNumber: number;
  results: TransfermarktSearchResult[];
}

/**
 * 将Transfermarkt身价数值转换为中文格式
 * 15000000 -> 1500万欧元
 * 100000000 -> 1亿欧元
 */
function formatMarketValue(value: number): string {
  const euro = value / 10000; // 转换为万欧元
  if (euro >= 10000) {
    return `${(euro / 10000).toFixed(1)}亿欧元`.replace('.0亿欧元', '亿欧元');
  }
  return `${Math.round(euro)}万欧元`;
}

/**
 * 通过球员名搜索Transfermarkt获取身价
 */
export async function getMarketValueFromTransfermarkt(name: string): Promise<string | undefined> {
  // 检查缓存
  const cached = marketValueCache.get(name);
  if (cached) return cached;

  try {
    const url = `${TM_API_URL}/players/search/${encodeURIComponent(name)}`;
    const response = await fetch(url, {
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      console.warn(`[transfermarkt] API error for ${name}: ${response.status}`);
      return undefined;
    }

    const data = await response.json() as TransfermarktSearchResponse;

    if (data.results && data.results.length > 0) {
      // 取第一个结果的身价
      const player = data.results[0];
      if (player.marketValue) {
        const formatted = formatMarketValue(player.marketValue);
        marketValueCache.set(name, formatted);
        return formatted;
      }
    }

    return undefined;
  } catch (error) {
    console.warn(`[transfermarkt] Error fetching market value for ${name}:`, error instanceof Error ? error.message : error);
    return undefined;
  }
}

/**
 * 批量获取球员身价
 */
export async function batchGetMarketValues(names: string[]): Promise<Map<string, string>> {
  const results = new Map<string, string>();

  for (const name of names) {
    const mv = await getMarketValueFromTransfermarkt(name);
    if (mv) {
      results.set(name, mv);
    }
    // 请求间隔避免限流
    await sleep(500);
  }

  return results;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 检查Transfermarkt API服务是否可用
 */
export async function isTransfermarktApiAvailable(): Promise<boolean> {
  try {
    const response = await fetch(`${TM_API_URL}/players/search/Messi`, {
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
