/**
 * 球员雷达数据服务
 *
 * 从 API-Football 获取真实球员统计数据，映射为 6 维雷达值：
 * attack / creativity / defense / speed / stamina / consistency
 *
 * 降级链：API-Football 真实数据 → 本地缓存 → 按位置模板 + 姓名偏移
 */
import type { RadarValues, PlayerPosition } from '../../shared/types.js';
import { fetchWcPlayers, fetchWcTeams, initApiFootballSource, searchPlayer, fetchPlayerByIdSeason, type ApiFootballPlayer } from './apiFootballSource.js';
import * as repo from '../db/repo.js';

// ── 归一化工具 ────────────────────────────────────────────────────────

/** 将 0~max 范围的值映射到 10~99，输入为 null 时返回 baseline */
const norm = (val: number | null, max: number, baseline: number): number => {
  if (val == null || max <= 0) return baseline;
  return Math.round(Math.max(10, Math.min(99, 10 + (val / max) * 89)));
};

/** 将 0~1 比率映射到 10~99 */
const normRate = (val: number | null, baseline: number): number => {
  if (val == null) return baseline;
  return Math.round(Math.max(10, Math.min(99, 10 + val * 89)));
};

/** 将 API-Football rating (1~10 字符串) 映射到 10~99 */
const normRating = (rating: string | null, baseline: number): number => {
  if (!rating) return baseline;
  const val = parseFloat(rating);
  if (isNaN(val) || val <= 0) return baseline;
  return Math.round(Math.max(10, Math.min(99, 10 + (val / 10) * 89)));
};

// ── 位置基线值（无数据时使用） ────────────────────────────────────────

const positionBaseline: Record<PlayerPosition, RadarValues> = {
  GK: { attack: 18, creativity: 45, defense: 84, speed: 62, stamina: 74, consistency: 78 },
  DF: { attack: 48, creativity: 58, defense: 80, speed: 70, stamina: 78, consistency: 74 },
  MF: { attack: 68, creativity: 76, defense: 68, speed: 72, stamina: 80, consistency: 76 },
  FW: { attack: 82, creativity: 72, defense: 42, speed: 78, stamina: 74, consistency: 72 },
};

// ── API-Football 统计 → 雷达映射 ──────────────────────────────────────

function positionFromApiFootball(pos: string): PlayerPosition {
  if (pos === 'G') return 'GK';
  if (pos === 'D') return 'DF';
  if (pos === 'M') return 'MF';
  return 'FW';
}

/** 从 API-Football 球员统计数据计算 6 维雷达值 */
function statsToRadar(player: ApiFootballPlayer): RadarValues | null {
  const stat = player.statistics[0];
  if (!stat) return null;

  const apps = stat.games.appearances;
  if (apps < 1) return null; // 没出场无法计算

  const per90 = (val: number | null) => (val ?? 0) / (stat.games.minutes / 90 || 1);

  const baseline = positionBaseline[positionFromApiFootball(stat.games.position)];

  // attack: 进球 + 射正 + 过人成功（每90分钟）
  const attackScore = per90(stat.goals.total) * 30 + per90(stat.shots.on) * 8 + per90(stat.dribbles.success) * 5;
  const attack = apps >= 3 ? norm(attackScore, 2.5, baseline.attack) : baseline.attack;

  // creativity: 助攻 + 关键传球 + 传球总数（每90分钟）
  const creativityScore = per90(stat.goals.assists) * 25 + per90(stat.passes.key) * 10 + per90(stat.passes.total) * 0.3;
  const creativity = apps >= 3 ? norm(creativityScore, 4, baseline.creativity) : baseline.creativity;

  // defense: 抢断 + 拦截 + 封堵（每90分钟）
  const defenseScore = per90(stat.tackles.total) * 12 + per90(stat.tackles.interceptions) * 10 + per90(stat.tackles.blocks) * 8;
  const defense = apps >= 3 ? norm(defenseScore, 6, baseline.defense) : baseline.defense;

  // speed: 过人尝试 + 过人成功率 + 对抗胜率
  const dribbleRate = (stat.dribbles.success ?? 0) / (stat.dribbles.attempts || 1);
  const duelRate = (stat.duels.won ?? 0) / (stat.duels.total || 1);
  const speedScore = dribbleRate * 50 + duelRate * 50;
  const speed = apps >= 3 ? normRate(speedScore / 100, baseline.speed) : baseline.speed;

  // stamina: 场均出场时间占比 + 出场次数
  const minutesPerGame = stat.games.minutes / apps;
  const staminaScore = Math.min(minutesPerGame / 90, 1) * 0.6 + Math.min(apps / 7, 1) * 0.4;
  const stamina = normRate(staminaScore, baseline.stamina);

  // consistency: API-Football 自带评分 (1~10)
  const consistency = normRating(stat.games.rating, baseline.consistency);

  return { attack, creativity, defense, speed, stamina, consistency };
}

// ── 缓存 ──────────────────────────────────────────────────────────────

interface PlayerRadarCache {
  playerName: string;
  teamId: string;
  radar: RadarValues;
  source: 'api-football' | 'fallback';
  updatedAt: string;
}

let radarCache: Map<string, PlayerRadarCache> | null = null;
let cacheCheckedAt = 0;
const CACHE_TTL = 1000 * 60 * 60 * 6; // 6小时

async function readRadarCache(): Promise<Map<string, PlayerRadarCache> | null> {
  const cached = await repo.getPlayerCache(0, 'radar-api-football');
  if (!cached) return null;
  const items = cached as PlayerRadarCache[];
  return new Map(items.map((item) => [`${item.teamId}:${item.playerName.toLowerCase()}`, item]));
}

async function writeRadarCache(cache: Map<string, PlayerRadarCache>): Promise<void> {
  const items = [...cache.values()];
  await repo.savePlayerCache('player-radar-api-football', 0, 'radar-api-football', items);
}

// ── 公开 API ──────────────────────────────────────────────────────────

/** 项目内 teamId → API-Football teamId 映射 */
const teamIdToApiFootballId: Record<string, number> = {};
let teamIdMapLoaded = false;

async function loadTeamIdMap(): Promise<void> {
  if (teamIdMapLoaded) return;
  teamIdMapLoaded = true;
  // 从 API-Football 获取世界杯球队列表，建立映射
  initApiFootballSource();
  const teams = await fetchWcTeams();
  if (!teams) return;
  for (const team of teams) {
    // 尝试通过队名匹配
    const slug = team.name.toLowerCase().replace(/\s+/g, '-');
    teamIdToApiFootballId[`2026-${slug}`] = team.id;
  }
}

/** 批量拉取球员雷达值（通过搜索球员名 + 最近赛季俱乐部数据） */
export async function refreshPlayerRadarFromApi(players?: Array<{ teamId: string; name: string }>): Promise<{ fetched: number; cached: number; failed: number }> {
  initApiFootballSource();

  let fetched = 0;
  let cached = 0;
  let failed = 0;

  const radarMap = radarCache ?? (await readRadarCache()) ?? new Map();

  // 如果传入了球员列表，使用新逻辑：按球员名搜索
  if (players && players.length > 0) {
    console.log(`[radar] 开始通过搜索获取 ${players.length} 名球员的雷达数据`);
    
    for (let i = 0; i < players.length; i++) {
      const { teamId, name } = players[i];
      const cacheKey = `${teamId}:${name.toLowerCase()}`;
      
      // 已有缓存则跳过
      if (radarMap.has(cacheKey)) { cached++; continue; }
      
      try {
        // 1. 搜索球员获取 ID
        const searchResults = await searchPlayer(name);
        if (!searchResults || searchResults.length === 0) { failed++; continue; }
        
        // 取第一个匹配结果
        const apiPlayer = searchResults[0];
        const playerId = apiPlayer.player.id;
        
        // 2. 获取该球员最近赛季的统计（取第一个有统计的赛季）
        let radar: RadarValues | null = null;
        // searchPlayer 返回的数据本身包含 statistics，直接使用
        radar = statsToRadar(apiPlayer);
        
        if (radar) {
          radarMap.set(cacheKey, {
            playerName: name,
            teamId,
            radar,
            source: 'api-football',
            updatedAt: new Date().toISOString(),
          });
          fetched++;
          if (fetched % 10 === 0) console.log(`[radar] 进度 ${i + 1}/${players.length}，已获取 ${fetched} 条`);
        } else {
          failed++;
        }
      } catch {
        failed++;
      }
    }
  } else {
    // 旧逻辑：通过世界杯球队列表获取（保留兼容）
    await loadTeamIdMap();
    for (const [teamId, apiTeamId] of Object.entries(teamIdToApiFootballId)) {
      try {
        const wcPlayers = await fetchWcPlayers(apiTeamId);
        if (!wcPlayers) { failed++; continue; }
        for (const player of wcPlayers) {
          const r = statsToRadar(player);
          if (r) {
            radarMap.set(`${teamId}:${player.player.name.toLowerCase()}`, {
              playerName: player.player.name,
              teamId,
              radar: r,
              source: 'api-football',
              updatedAt: new Date().toISOString(),
            });
            fetched++;
          } else {
            cached++;
          }
        }
      } catch {
        failed++;
      }
    }
  }

  radarCache = radarMap;
  cacheCheckedAt = Date.now();
  await writeRadarCache(radarMap);

  return { fetched, cached, failed };
}

/** 查找球员的真实雷达值，找不到返回 null */
export async function getPlayerRadar(teamId: string, playerName: string): Promise<RadarValues | null> {
  // 检查内存缓存
  if (radarCache && Date.now() - cacheCheckedAt < CACHE_TTL) {
    const key = `${teamId}:${playerName.toLowerCase()}`;
    const entry = radarCache.get(key);
    if (entry) return entry.radar;
  }

  // 从数据库缓存加载
  const dbCache = await readRadarCache();
  if (dbCache) {
    radarCache = dbCache;
    cacheCheckedAt = Date.now();
    const key = `${teamId}:${playerName.toLowerCase()}`;
    const entry = dbCache.get(key);
    if (entry) return entry.radar;
  }

  return null;
}

/** 获取雷达数据状态 */
export function getRadarDataStatus(): { source: string; cached: number; lastUpdated: string | null } {
  if (!radarCache) return { source: '未加载', cached: 0, lastUpdated: null };
  const items = [...radarCache.values()];
  const apiCount = items.filter((i) => i.source === 'api-football').length;
  return {
    source: apiCount > 0 ? 'API-Football' : '降级模板',
    cached: items.length,
    lastUpdated: items[0]?.updatedAt ?? null,
  };
}
