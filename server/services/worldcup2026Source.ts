import type { DataStatusItem, Match, Player, PlayerPosition, RadarValues, Team } from '../../shared/types.js';
import { matches as localMatches, players as localPlayers, teams as localTeams } from '../data/worldcupData.js';
import { getChinesePlayerName } from './playerChineseNames.js';
import { getEnrichedChineseName } from './playerChineseNameEnricher.js';
import { getPlayerRadar } from './playerRadarService.js';
import { applyWorldCup2026Results } from './worldcup2026Results.js';
import * as repo from '../db/repo.js';

// 合规说明：2026 赛程数据参考 FIFA 官方公开页面整理，球员名单从 Olympics.com 公开页面解析。
// 使用前请确认目标站点使用条款是否允许自动化访问；本项目仅用于个人学习和数据分析，不用于商业用途。
// 如目标站点禁止爬取，应改为手动导入 CSV/JSON 数据。
export const FIFA_2026_SCHEDULE_URL = 'https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/match-schedule-fixtures-results-teams-stadiums';
export const OLYMPICS_2026_SQUADS_URL = 'https://www.olympics.com/en/news/2026-fifa-world-cup-football-teams-squads-players-complete-list';

export type WorldCup2026SourceStatus = {
  sourceUrl: string;
  reachable: boolean;
  mode: 'live' | 'fallback';
  message: string;
  checkedAt: string;
};

type TeamSeed = {
  slug: string;
  nameCn: string;
  nameEn: string;
  groupName: string;
  confederation: string;
  fifaRank: number;
  worldCupAppearances: number;
  strength: number;
  style: string;
  aliases?: string[];
};

const teamSeeds: TeamSeed[] = [
  { slug: 'mexico', nameCn: '墨西哥', nameEn: 'Mexico', groupName: 'A', confederation: 'CONCACAF', fifaRank: 15, worldCupAppearances: 17, strength: 79, style: '东道主，主场氛围强，边路压迫积极' },
  { slug: 'south-africa', nameCn: '南非', nameEn: 'South Africa', groupName: 'A', confederation: 'CAF', fifaRank: 60, worldCupAppearances: 3, strength: 72, style: '身体对抗和反击速度突出' },
  { slug: 'south-korea', nameCn: '韩国', nameEn: 'Republic of Korea', groupName: 'A', confederation: 'AFC', fifaRank: 25, worldCupAppearances: 10, strength: 78, style: '高强度跑动，边前场转换快', aliases: ['South Korea', 'Korea Republic', 'Republic of Korea'] },
  { slug: 'czechia', nameCn: '捷克', nameEn: 'Czechia', groupName: 'A', confederation: 'UEFA', fifaRank: 41, worldCupAppearances: 9, strength: 76, style: '欧洲传统力量，定位球和中路对抗稳定' },
  { slug: 'canada', nameCn: '加拿大', nameEn: 'Canada', groupName: 'B', confederation: 'CONCACAF', fifaRank: 30, worldCupAppearances: 2, strength: 81, style: '东道主，边路速度和年轻冲击力明显' },
  { slug: 'bosnia-herzegovina', nameCn: '波黑', nameEn: 'Bosnia and Herzegovina', groupName: 'B', confederation: 'UEFA', fifaRank: 65, worldCupAppearances: 1, strength: 76, style: '前场经验和身体对抗结合', aliases: ['Bosnia & Herzegovina', 'Bosnia and Herzegovina'] },
  { slug: 'qatar', nameCn: '卡塔尔', nameEn: 'Qatar', groupName: 'B', confederation: 'AFC', fifaRank: 55, worldCupAppearances: 1, strength: 73, style: '亚洲杯冠军底色，技术配合熟练' },
  { slug: 'switzerland', nameCn: '瑞士', nameEn: 'Switzerland', groupName: 'B', confederation: 'UEFA', fifaRank: 19, worldCupAppearances: 12, strength: 82, style: '防线成熟，比赛稳定性高' },
  { slug: 'brazil', nameCn: '巴西', nameEn: 'Brazil', groupName: 'C', confederation: 'CONMEBOL', fifaRank: 6, worldCupAppearances: 22, strength: 90, style: '边路天赋、个人突破和禁区创造力' },
  { slug: 'morocco', nameCn: '摩洛哥', nameEn: 'Morocco', groupName: 'C', confederation: 'CAF', fifaRank: 8, worldCupAppearances: 6, strength: 84, style: '低位防守、边翼卫推进和团队纪律' },
  { slug: 'haiti', nameCn: '海地', nameEn: 'Haiti', groupName: 'C', confederation: 'CONCACAF', fifaRank: 83, worldCupAppearances: 1, strength: 68, style: '首次阶段压力较大，依赖反击效率' },
  { slug: 'scotland', nameCn: '苏格兰', nameEn: 'Scotland', groupName: 'C', confederation: 'UEFA', fifaRank: 43, worldCupAppearances: 7, strength: 77, style: '硬朗防守，定位球威胁高' },
  { slug: 'usa', nameCn: '美国', nameEn: 'USA', groupName: 'D', confederation: 'CONCACAF', fifaRank: 16, worldCupAppearances: 11, strength: 82, style: '东道主，体能覆盖和转换速度强', aliases: ['United States of America', 'United States', 'USA'] },
  { slug: 'paraguay', nameCn: '巴拉圭', nameEn: 'Paraguay', groupName: 'D', confederation: 'CONMEBOL', fifaRank: 40, worldCupAppearances: 8, strength: 77, style: '南美硬度，防守反击坚决' },
  { slug: 'australia', nameCn: '澳大利亚', nameEn: 'Australia', groupName: 'D', confederation: 'AFC', fifaRank: 27, worldCupAppearances: 6, strength: 76, style: '身体优势和定位球能力明显' },
  { slug: 'turkiye', nameCn: '土耳其', nameEn: 'Türkiye', groupName: 'D', confederation: 'UEFA', fifaRank: 22, worldCupAppearances: 2, strength: 80, style: '中前场技术活跃，节奏变化多', aliases: ['Turkey', 'Türkiye'] },
  { slug: 'germany', nameCn: '德国', nameEn: 'Germany', groupName: 'E', confederation: 'UEFA', fifaRank: 10, worldCupAppearances: 20, strength: 87, style: '组织纪律、压迫和禁区效率' },
  { slug: 'curacao', nameCn: '库拉索', nameEn: 'Curaçao', groupName: 'E', confederation: 'CONCACAF', fifaRank: 82, worldCupAppearances: 0, strength: 67, style: '新军姿态，依赖防守紧凑度', aliases: ['Curacao', 'Curaçao'] },
  { slug: 'ivory-coast', nameCn: '科特迪瓦', nameEn: "Côte d'Ivoire", groupName: 'E', confederation: 'CAF', fifaRank: 34, worldCupAppearances: 3, strength: 79, style: '身体冲击和前场爆点兼备', aliases: ["Côte d'Ivoire", 'Ivory Coast'] },
  { slug: 'ecuador', nameCn: '厄瓜多尔', nameEn: 'Ecuador', groupName: 'E', confederation: 'CONMEBOL', fifaRank: 23, worldCupAppearances: 4, strength: 80, style: '年轻防线、对抗强度和速度优势' },
  { slug: 'netherlands', nameCn: '荷兰', nameEn: 'Netherlands', groupName: 'F', confederation: 'UEFA', fifaRank: 7, worldCupAppearances: 10, strength: 86, style: '三中卫体系成熟，边路推进强' },
  { slug: 'japan', nameCn: '日本', nameEn: 'Japan', groupName: 'F', confederation: 'AFC', fifaRank: 18, worldCupAppearances: 7, strength: 82, style: '整体压迫、技术传控和换人深度' },
  { slug: 'sweden', nameCn: '瑞典', nameEn: 'Sweden', groupName: 'F', confederation: 'UEFA', fifaRank: 38, worldCupAppearances: 12, strength: 79, style: '身体高度和攻防纪律兼具' },
  { slug: 'tunisia', nameCn: '突尼斯', nameEn: 'Tunisia', groupName: 'F', confederation: 'CAF', fifaRank: 44, worldCupAppearances: 6, strength: 74, style: '防守韧性和中场拦截突出' },
  { slug: 'belgium', nameCn: '比利时', nameEn: 'Belgium', groupName: 'G', confederation: 'UEFA', fifaRank: 9, worldCupAppearances: 13, strength: 84, style: '经验与新生代并存，前场创造力强' },
  { slug: 'egypt', nameCn: '埃及', nameEn: 'Egypt', groupName: 'G', confederation: 'CAF', fifaRank: 29, worldCupAppearances: 3, strength: 80, style: '核心球星驱动，边路速度突出' },
  { slug: 'iran', nameCn: '伊朗', nameEn: 'IR Iran', groupName: 'G', confederation: 'AFC', fifaRank: 21, worldCupAppearances: 6, strength: 76, style: '防守强硬，锋线终结效率可观', aliases: ['Islamic Republic of Iran', 'Iran', 'IR Iran'] },
  { slug: 'new-zealand', nameCn: '新西兰', nameEn: 'New Zealand', groupName: 'G', confederation: 'OFC', fifaRank: 85, worldCupAppearances: 2, strength: 67, style: '身体对抗和定位球是主要武器' },
  { slug: 'spain', nameCn: '西班牙', nameEn: 'Spain', groupName: 'H', confederation: 'UEFA', fifaRank: 2, worldCupAppearances: 16, strength: 89, style: '控球压迫、年轻边锋和中场创造力' },
  { slug: 'cape-verde', nameCn: '佛得角', nameEn: 'Cabo Verde', groupName: 'H', confederation: 'CAF', fifaRank: 69, worldCupAppearances: 0, strength: 70, style: '历史性晋级，反击和团队凝聚力强', aliases: ['Cape Verde', 'Cabo Verde'] },
  { slug: 'saudi-arabia', nameCn: '沙特阿拉伯', nameEn: 'Saudi Arabia', groupName: 'H', confederation: 'AFC', fifaRank: 61, worldCupAppearances: 6, strength: 75, style: '跑动积极，防线需要保持专注' },
  { slug: 'uruguay', nameCn: '乌拉圭', nameEn: 'Uruguay', groupName: 'H', confederation: 'CONMEBOL', fifaRank: 17, worldCupAppearances: 14, strength: 84, style: '南美强度，中前场压迫和反击犀利' },
  { slug: 'france', nameCn: '法国', nameEn: 'France', groupName: 'I', confederation: 'UEFA', fifaRank: 1, worldCupAppearances: 16, strength: 93, style: '速度、身体、锋线深度和淘汰赛经验' },
  { slug: 'senegal', nameCn: '塞内加尔', nameEn: 'Senegal', groupName: 'I', confederation: 'CAF', fifaRank: 14, worldCupAppearances: 3, strength: 82, style: '身体素质和纵深冲击强' },
  { slug: 'iraq', nameCn: '伊拉克', nameEn: 'Iraq', groupName: 'I', confederation: 'AFC', fifaRank: 57, worldCupAppearances: 1, strength: 72, style: '防守反击和团队执行力' },
  { slug: 'norway', nameCn: '挪威', nameEn: 'Norway', groupName: 'I', confederation: 'UEFA', fifaRank: 31, worldCupAppearances: 3, strength: 84, style: '锋线终结能力强，依赖核心球星效率' },
  { slug: 'argentina', nameCn: '阿根廷', nameEn: 'Argentina', groupName: 'J', confederation: 'CONMEBOL', fifaRank: 3, worldCupAppearances: 18, strength: 92, style: '冠军班底、控球与关键球能力' },
  { slug: 'algeria', nameCn: '阿尔及利亚', nameEn: 'Algeria', groupName: 'J', confederation: 'CAF', fifaRank: 28, worldCupAppearances: 4, strength: 78, style: '边路技术和反击速度突出' },
  { slug: 'austria', nameCn: '奥地利', nameEn: 'Austria', groupName: 'J', confederation: 'UEFA', fifaRank: 24, worldCupAppearances: 7, strength: 82, style: '高压体系、跑动覆盖和纪律性强' },
  { slug: 'jordan', nameCn: '约旦', nameEn: 'Jordan', groupName: 'J', confederation: 'AFC', fifaRank: 63, worldCupAppearances: 0, strength: 70, style: '团队防守和快速转换为主' },
  { slug: 'portugal', nameCn: '葡萄牙', nameEn: 'Portugal', groupName: 'K', confederation: 'UEFA', fifaRank: 5, worldCupAppearances: 8, strength: 88, style: '阵容厚度强，边路和中场创造力充足' },
  { slug: 'dr-congo', nameCn: '民主刚果', nameEn: 'DR Congo', groupName: 'K', confederation: 'CAF', fifaRank: 46, worldCupAppearances: 1, strength: 76, style: '身体冲击和转换推进明显', aliases: ['DR Congo', 'Democratic Republic of the Congo'] },
  { slug: 'uzbekistan', nameCn: '乌兹别克斯坦', nameEn: 'Uzbekistan', groupName: 'K', confederation: 'AFC', fifaRank: 50, worldCupAppearances: 0, strength: 74, style: '历史性突破，整体防守纪律较好' },
  { slug: 'colombia', nameCn: '哥伦比亚', nameEn: 'Colombia', groupName: 'K', confederation: 'CONMEBOL', fifaRank: 13, worldCupAppearances: 6, strength: 83, style: '南美技术流，边路和定位球威胁高' },
  { slug: 'england', nameCn: '英格兰', nameEn: 'England', groupName: 'L', confederation: 'UEFA', fifaRank: 4, worldCupAppearances: 16, strength: 90, style: '中前场人才密度高，定位球和控制力强' },
  { slug: 'croatia', nameCn: '克罗地亚', nameEn: 'Croatia', groupName: 'L', confederation: 'UEFA', fifaRank: 11, worldCupAppearances: 6, strength: 84, style: '中场经验和淘汰赛韧性突出' },
  { slug: 'ghana', nameCn: '加纳', nameEn: 'Ghana', groupName: 'L', confederation: 'CAF', fifaRank: 74, worldCupAppearances: 4, strength: 77, style: '身体对抗、边路速度和中场硬度' },
  { slug: 'panama', nameCn: '巴拿马', nameEn: 'Panama', groupName: 'L', confederation: 'CONCACAF', fifaRank: 33, worldCupAppearances: 1, strength: 71, style: '团队纪律和反击执行力' },
];

const positionLabels: Array<[string, PlayerPosition]> = [['Goalkeepers:', 'GK'], ['Defenders:', 'DF'], ['Midfielders:', 'MF'], ['Forwards:', 'FW']];
let rosterCache: { checkedAt: number; players: Player[]; live: boolean; message: string } | null = null;

const htmlToText = (html: string) => html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&#x27;/g, "'")
  .replace(/&quot;/g, '"')
  .replace(/\s+/g, ' ')
  .trim();

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const normalizeName = (name: string) => name.replace(/[·\s'’.-]/g, '').toLowerCase();

const radarByPosition = (_position: PlayerPosition, _name: string): RadarValues | undefined => {
  return undefined;
};

const playerFromName = (teamId: string, name: string, position: PlayerPosition, index: number): Player => {
  const local = localPlayers.find((player) => player.teamId === teamId && normalizeName(player.name) === normalizeName(name));
  if (local) return { ...local, nameCn: local.nameCn ?? getChinesePlayerName(local.name) };
  // 注意：getEnrichedChineseName 是异步的，这里先尝试静态表
  // enriched 缓存会在 loadOlympicsPlayers 的后处理阶段被应用
  return {
    id: `${teamId}-${position.toLowerCase()}-${index}`,
    teamId,
    name,
    nameCn: getChinesePlayerName(name),
    position,
    goals: 0,
    assists: 0,
    appearances: 0,
    note: '球员姓名来自 Olympics.com 2026 世界杯名单页面；进球、助攻和雷达图需通过 API-Football 获取真实赛事数据。',
  };
};

function teamCounts(players: Player[]) {
  return teamSeeds.map((team) => ({
    teamId: `2026-${team.slug}`,
    count: players.filter((player) => player.teamId === `2026-${team.slug}`).length,
  }));
}

function incompleteTeams(players: Player[]) {
  return teamCounts(players).filter((item) => item.count < 26);
}

async function readSaved2026Players() {
  const cached = await repo.getPlayerCache(2026, 'olympics');
  if (!cached) return undefined;
  const players = cached as Player[];
  if (players.length <= 100) return undefined;
  return players;
}

async function writeSaved2026Players(players: Player[]) {
  await repo.savePlayerCache('players-2026-olympics', 2026, 'olympics', players);
}

async function fetchOlympicsPlayers() {
  const response = await fetch(OLYMPICS_2026_SQUADS_URL, {
    headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/125 Safari/537.36', 'accept-language': 'en-US,en;q=0.9' },
  });
  const text = htmlToText(await response.text());
  const parsed = response.ok ? parseOlympicsRosters(text) : [];
  if (parsed.length <= 100) throw new Error(`解析记录数不足：${parsed.length}`);
  return parsed;
}

function mergePlayers(existing: Player[], incoming: Player[]) {
  const byId = new Map(existing.map((player) => [player.id, player]));
  incoming.forEach((player) => {
    byId.set(player.id, player);
  });
  return [...byId.values()];
}

/** 清除模板生成的雷达值，只保留 API-Football 真实数据 */
function stripTemplateRadar(players: Player[]): Player[] {
  return players.map((player) => {
    // 保留来自 API-Football 的真实雷达值
    if (player.note?.includes('API-Football')) return player;
    // 保留 worldcupData.ts 中手工编写的球星雷达值（这些球员的 note 包含 "赛前模型评分"）
    if (localPlayers.some((lp) => lp.teamId === player.teamId && normalizeName(lp.name) === normalizeName(player.name))) return player;
    // 清除其他所有雷达值（来自旧缓存的模板数据）
    if (player.radar) {
      const { radar, ...rest } = player;
      return rest as Player;
    }
    return player;
  });
}

/** 尝试用 API-Football 真实数据替换球员雷达值 */
async function enhanceRadarFromCache(players: Player[]): Promise<Player[]> {
  return Promise.all(players.map(async (player) => {
    // 已有雷达数据（来自本地手工编写或之前的 API-Football 缓存），保留
    if (player.radar) return player;
    const realRadar = await getPlayerRadar(player.teamId, player.name);
    if (realRadar) {
      return { ...player, radar: realRadar, note: (player.note ?? '') + '；雷达值来自 API-Football 真实赛事统计。' };
    }
    return player;
  }));
}

/** 用 enriched 缓存补充缺失的中文名 */
async function enhanceChineseNamesFromCache(players: Player[]): Promise<Player[]> {
  return Promise.all(players.map(async (player) => {
    if (player.nameCn) return player;
    const enrichedName = await getEnrichedChineseName(player.name);
    if (enrichedName) {
      return { ...player, nameCn: enrichedName };
    }
    return player;
  }));
}

function sectionPlayers(segment: string, label: string, nextLimit: number) {
  const start = segment.indexOf(label);
  if (start < 0) return '';
  const tail = segment.slice(start + label.length, nextLimit);
  return tail;
}

function splitPlayerNames(text: string) {
  return text
    .split(',')
    .map((item) => item.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim())
    .filter((name) => name.length > 1 && name.length <= 50 && !/^(and|Coach|Manager)$/i.test(name))
    .filter((name) => !/FIFA|World Cup|Group |squad|Cookie|Privacy|Terms|Copyright|highlight|medal|Olympic|replay|Copyright|All rights reserved|Upcoming event|Results/i.test(name))
    .filter((name) => !/^(who |on \d|while |and |he |with |As |All |from |the |was |after |before |during |for |in |to |of )/i.test(name))
    .filter((name) => !/\d{4}/.test(name))  // 过滤包含4位数字的文本
    .filter((name) => !/^(captain|vice-captain|relentless|work|ethic|highlight|medal|replay)$/i.test(name))  // 过滤常见脏数据单词
    .filter((name) => !/\b(relentless|work ethic)\b/i.test(name))  // 过滤包含 relentless/work ethic 的文本
    .filter((name) => !/^[a-z-]+\)$/i.test(name))  // 过滤如 "captain)"、"vice-captain)" 等
    .filter((name) => !/[;:]/.test(name))  // 过滤包含分号或冒号的拼接名字
    .filter((name) => !/Forwards|Defenders|Midfielders|Goalkeepers/i.test(name))  // 过滤包含位置标签的拼接名字
    .filter((name) => !/loan/i.test(name))  // 过滤包含 loan 的文本
    .filter((name) => !/^[A-Z][a-z]+ [A-Z][a-z]+ \([A-Z]/i.test(name))  // 过滤如 "Eldor Shomurodov (Istanbul"
    .map((name) => {
      // 清理名字末尾的 * 标记
      return name.replace(/\s*\*\s*$/, '').trim();
    })
    .map((name) => {
      // 清理零宽空格和其他不可见Unicode字符
      return name.replace(/[\u200B\u200C\u200D\uFEFF\u2060]/g, '').trim();
    })
    .map((name) => {
      // 清理末尾的句号
      return name.replace(/\s*\.\s*$/, '').trim();
    });
}

function parseOlympicsRosters(text: string): Player[] {
  const headingIndexes = teamSeeds.flatMap((team) => (team.aliases ?? [team.nameEn]).map((alias) => {
    const match = new RegExp(`${escapeRegExp(alias)}(?:\\s*\\((?:final|preliminary)\\))?\\s+Goalkeepers:`, 'i').exec(text);
    return match ? { team, index: match.index, alias } : null;
  }).filter(Boolean) as Array<{ team: TeamSeed; index: number; alias: string }>);

  const unique = [...new Map(headingIndexes.map((item) => [item.team.slug, item])).values()].sort((a, b) => a.index - b.index);
  return unique.flatMap((item, teamIndex) => {
    const segmentEnd = unique[teamIndex + 1]?.index ?? text.length;
    const segment = text.slice(item.index, segmentEnd);
    return positionLabels.flatMap(([label, position]) => {
      const labelStart = segment.indexOf(label);
      if (labelStart < 0) return [];
      const nextStarts = positionLabels
        .map(([nextLabel]) => segment.indexOf(nextLabel, labelStart + label.length))
        .filter((index) => index > labelStart);
      const nextLimit = nextStarts.length ? Math.min(...nextStarts) : segment.length;
      const names = splitPlayerNames(sectionPlayers(segment, label, nextLimit));
      return names.map((name, index) => playerFromName(`2026-${item.team.slug}`, name, position, index + 1));
    });
  });
}

async function loadOlympicsPlayers() {
  const now = Date.now();
  if (rosterCache && now - rosterCache.checkedAt < 1000 * 60 * 60) return rosterCache;
  const savedPlayers = await readSaved2026Players();
  if (savedPlayers && incompleteTeams(savedPlayers).length === 0) {
    // 清除旧缓存中的模板雷达值，再尝试用 API-Football 真实数据替换
    const stripped = stripTemplateRadar(savedPlayers);
    const radarEnhanced = await enhanceRadarFromCache(stripped);
    const enhanced = await enhanceChineseNamesFromCache(radarEnhanced);
    rosterCache = { checkedAt: now, players: enhanced, live: true, message: `已从本机缓存读取 ${enhanced.length} 条 2026 球员名单记录。` };
    return rosterCache;
  }

  try {
    const parsed = await fetchOlympicsPlayers();
    const players = savedPlayers ? mergePlayers(savedPlayers, parsed) : parsed;
    const stripped = stripTemplateRadar(players);
    const radarEnhanced = await enhanceRadarFromCache(stripped);
    const enhanced = await enhanceChineseNamesFromCache(radarEnhanced);
    await writeSaved2026Players(enhanced);
    const shortTeams = incompleteTeams(enhanced).length;
    rosterCache = { checkedAt: now, players: enhanced, live: true, message: `已从 Olympics.com 解析并缓存 ${enhanced.length} 条 2026 球员名单记录；仍有 ${shortTeams} 个国家不足 26 人，会在每天 06:00 继续更新。` };
    return rosterCache;
  } catch (error) {
    const players = savedPlayers ?? localPlayers.filter((player) => player.teamId.startsWith('2026-')).map((player) => ({ ...player, nameCn: player.nameCn ?? getChinesePlayerName(player.name) }));
    const stripped = stripTemplateRadar(players);
    const radarEnhanced = await enhanceRadarFromCache(stripped);
    const enhanced = await enhanceChineseNamesFromCache(radarEnhanced);
    rosterCache = { checkedAt: now, players: enhanced, live: false, message: `Olympics.com 抓取失败：${error instanceof Error ? error.message : '未知错误'}，已使用${savedPlayers ? '本机缓存' : '本地球员数据'}。` };
    return rosterCache;
  }
}

export async function refreshWorldCup2026Players() {
  const checkedAt = new Date().toISOString();
  const before = (await readSaved2026Players()) ?? [];
  try {
    const parsed = await fetchOlympicsPlayers();
    const players = mergePlayers(before, parsed);
    await writeSaved2026Players(players);
    rosterCache = { checkedAt: Date.now(), players, live: true, message: `已刷新并缓存 ${players.length} 条 2026 球员记录。` };
    return {
      success: true,
      source: OLYMPICS_2026_SQUADS_URL,
      records: players.length,
      incompleteTeams: incompleteTeams(players),
      checkedAt,
    };
  } catch (error) {
    return {
      success: false,
      source: OLYMPICS_2026_SQUADS_URL,
      records: before.length,
      incompleteTeams: incompleteTeams(before),
      message: error instanceof Error ? error.message : '未知错误',
      checkedAt,
    };
  }
}

export function getWorldCup2026Teams(): Team[] {
  const localById = new Map(localTeams.filter((team) => team.year === 2026).map((team) => [team.id, team]));
  return teamSeeds.map((team) => {
    const id = `2026-${team.slug}`;
    const local = localById.get(id);
    return {
      id,
      year: 2026 as const,
      nameCn: team.nameCn,
      nameEn: team.nameEn,
      confederation: team.confederation,
      groupName: team.groupName,
      fifaRank: team.fifaRank,
      worldCupAppearances: team.worldCupAppearances,
      strength: local?.strength ?? team.strength,
      style: local?.style ?? team.style,
      dataStatus: '部分' as const,
    };
  });
}

export async function getWorldCup2026Players(teamId: string): Promise<Player[]> {
  const data = await loadOlympicsPlayers();
  return data.players.filter((player) => player.teamId === teamId);
}

export async function getAllWorldCup2026Players(): Promise<Player[]> {
  return (await loadOlympicsPlayers()).players;
}

type FixtureSeed = {
  no: number;
  date: string;
  timeEt: string;
  stage: string;
  home: string;
  away: string;
  venue: string;
};

const teamSlugByFixtureName: Record<string, string> = Object.fromEntries(teamSeeds.flatMap((team) => [
  [team.nameEn, team.slug],
  ...(team.aliases ?? []).map((alias) => [alias, team.slug] as const),
]));

const slotId = (label: string) => `slot:${label}`;
const teamOrSlotId = (label: string) => {
  const slug = teamSlugByFixtureName[label];
  return slug ? `2026-${slug}` : slotId(label);
};

const toBeijingTime = (date: string, timeEt: string) => {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = timeEt.split(':').map(Number);
  const value = new Date(Date.UTC(year, month - 1, day, hour + 12, minute));
  const pad = (item: number) => item.toString().padStart(2, '0');
  return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())} ${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}`;
};

const fixtureSeeds: FixtureSeed[] = [
  { no: 1, date: '2026-06-11', timeEt: '15:00', stage: '小组赛 A 组', home: 'Mexico', away: 'South Africa', venue: 'Mexico City Stadium (Estadio Azteca)' },
  { no: 2, date: '2026-06-11', timeEt: '22:00', stage: '小组赛 A 组', home: 'South Korea', away: 'Czechia', venue: 'Guadalajara Stadium (Estadio Akron), Zapopan' },
  { no: 3, date: '2026-06-12', timeEt: '15:00', stage: '小组赛 B 组', home: 'Canada', away: 'Bosnia and Herzegovina', venue: 'Toronto Stadium (BMO Field)' },
  { no: 4, date: '2026-06-12', timeEt: '21:00', stage: '小组赛 D 组', home: 'USA', away: 'Paraguay', venue: 'Los Angeles Stadium (SoFi)' },
  { no: 5, date: '2026-06-13', timeEt: '21:00', stage: '小组赛 C 组', home: 'Haiti', away: 'Scotland', venue: 'Boston Stadium (Gillette)' },
  { no: 6, date: '2026-06-14', timeEt: '00:00', stage: '小组赛 D 组', home: 'Australia', away: 'Türkiye', venue: 'BC Place, Vancouver' },
  { no: 7, date: '2026-06-13', timeEt: '18:00', stage: '小组赛 C 组', home: 'Brazil', away: 'Morocco', venue: 'New York New Jersey Stadium (MetLife)' },
  { no: 8, date: '2026-06-13', timeEt: '15:00', stage: '小组赛 B 组', home: 'Qatar', away: 'Switzerland', venue: 'San Francisco Bay Area Stadium (Levi\'s)' },
  { no: 9, date: '2026-06-14', timeEt: '19:00', stage: '小组赛 E 组', home: 'Ivory Coast', away: 'Ecuador', venue: 'Philadelphia Stadium (Lincoln Financial)' },
  { no: 10, date: '2026-06-14', timeEt: '13:00', stage: '小组赛 E 组', home: 'Germany', away: 'Curaçao', venue: 'Houston Stadium (NRG)' },
  { no: 11, date: '2026-06-14', timeEt: '16:00', stage: '小组赛 F 组', home: 'Netherlands', away: 'Japan', venue: 'Dallas Stadium (AT&T)' },
  { no: 12, date: '2026-06-14', timeEt: '22:00', stage: '小组赛 F 组', home: 'Sweden', away: 'Tunisia', venue: 'Monterrey Stadium (Estadio BBVA), Guadalupe' },
  { no: 13, date: '2026-06-15', timeEt: '18:00', stage: '小组赛 H 组', home: 'Saudi Arabia', away: 'Uruguay', venue: 'Miami Stadium (Hard Rock)' },
  { no: 14, date: '2026-06-15', timeEt: '12:00', stage: '小组赛 H 组', home: 'Spain', away: 'Cabo Verde', venue: 'Atlanta Stadium (Mercedes-Benz)' },
  { no: 15, date: '2026-06-15', timeEt: '21:00', stage: '小组赛 G 组', home: 'Iran', away: 'New Zealand', venue: 'Los Angeles Stadium (SoFi)' },
  { no: 16, date: '2026-06-15', timeEt: '15:00', stage: '小组赛 G 组', home: 'Belgium', away: 'Egypt', venue: 'Seattle Stadium (Lumen Field)' },
  { no: 17, date: '2026-06-16', timeEt: '15:00', stage: '小组赛 I 组', home: 'France', away: 'Senegal', venue: 'New York New Jersey Stadium (MetLife)' },
  { no: 18, date: '2026-06-16', timeEt: '18:00', stage: '小组赛 I 组', home: 'Iraq', away: 'Norway', venue: 'Boston Stadium (Gillette)' },
  { no: 19, date: '2026-06-16', timeEt: '21:00', stage: '小组赛 J 组', home: 'Argentina', away: 'Algeria', venue: 'Kansas City Stadium (Arrowhead)' },
  { no: 20, date: '2026-06-17', timeEt: '00:00', stage: '小组赛 J 组', home: 'Austria', away: 'Jordan', venue: 'San Francisco Bay Area Stadium (Levi\'s)' },
  { no: 21, date: '2026-06-17', timeEt: '22:00', stage: '小组赛 K 组', home: 'Uzbekistan', away: 'Colombia', venue: 'Mexico City Stadium (Estadio Azteca)' },
  { no: 22, date: '2026-06-17', timeEt: '16:00', stage: '小组赛 L 组', home: 'England', away: 'Croatia', venue: 'Dallas Stadium (AT&T)' },
  { no: 23, date: '2026-06-17', timeEt: '13:00', stage: '小组赛 K 组', home: 'Portugal', away: 'DR Congo', venue: 'Houston Stadium (NRG)' },
  { no: 24, date: '2026-06-17', timeEt: '19:00', stage: '小组赛 L 组', home: 'Ghana', away: 'Panama', venue: 'Toronto Stadium (BMO Field)' },
  { no: 25, date: '2026-06-18', timeEt: '12:00', stage: '小组赛 A 组', home: 'Czechia', away: 'South Africa', venue: 'Atlanta Stadium (Mercedes-Benz)' },
  { no: 26, date: '2026-06-18', timeEt: '21:00', stage: '小组赛 A 组', home: 'Mexico', away: 'South Korea', venue: 'Guadalajara Stadium (Estadio Akron), Zapopan' },
  { no: 27, date: '2026-06-18', timeEt: '18:00', stage: '小组赛 B 组', home: 'Canada', away: 'Qatar', venue: 'BC Place, Vancouver' },
  { no: 28, date: '2026-06-18', timeEt: '15:00', stage: '小组赛 B 组', home: 'Switzerland', away: 'Bosnia and Herzegovina', venue: 'Los Angeles Stadium (SoFi)' },
  { no: 29, date: '2026-06-19', timeEt: '20:30', stage: '小组赛 C 组', home: 'Brazil', away: 'Haiti', venue: 'Philadelphia Stadium (Lincoln Financial)' },
  { no: 30, date: '2026-06-19', timeEt: '18:00', stage: '小组赛 C 组', home: 'Scotland', away: 'Morocco', venue: 'Boston Stadium (Gillette)' },
  { no: 31, date: '2026-06-19', timeEt: '15:00', stage: '小组赛 D 组', home: 'USA', away: 'Australia', venue: 'Seattle Stadium (Lumen Field)' },
  { no: 32, date: '2026-06-19', timeEt: '00:00', stage: '小组赛 D 组', home: 'Türkiye', away: 'Paraguay', venue: 'San Francisco Bay Area Stadium (Levi\'s)' },
  { no: 33, date: '2026-06-20', timeEt: '16:00', stage: '小组赛 E 组', home: 'Germany', away: 'Ivory Coast', venue: 'Toronto Stadium (BMO Field)' },
  { no: 34, date: '2026-06-20', timeEt: '20:00', stage: '小组赛 E 组', home: 'Ecuador', away: 'Curaçao', venue: 'Kansas City Stadium (Arrowhead)' },
  { no: 35, date: '2026-06-20', timeEt: '13:00', stage: '小组赛 F 组', home: 'Netherlands', away: 'Sweden', venue: 'Houston Stadium (NRG)' },
  { no: 36, date: '2026-06-21', timeEt: '00:00', stage: '小组赛 F 组', home: 'Tunisia', away: 'Japan', venue: 'Monterrey Stadium (Estadio BBVA), Guadalupe' },
  { no: 37, date: '2026-06-21', timeEt: '15:00', stage: '小组赛 G 组', home: 'Belgium', away: 'Iran', venue: 'Los Angeles Stadium (SoFi)' },
  { no: 38, date: '2026-06-21', timeEt: '21:00', stage: '小组赛 G 组', home: 'New Zealand', away: 'Egypt', venue: 'BC Place, Vancouver' },
  { no: 39, date: '2026-06-21', timeEt: '12:00', stage: '小组赛 H 组', home: 'Spain', away: 'Saudi Arabia', venue: 'Atlanta Stadium (Mercedes-Benz)' },
  { no: 40, date: '2026-06-21', timeEt: '18:00', stage: '小组赛 H 组', home: 'Uruguay', away: 'Cabo Verde', venue: 'Miami Stadium (Hard Rock)' },
  { no: 41, date: '2026-06-22', timeEt: '17:00', stage: '小组赛 I 组', home: 'France', away: 'Iraq', venue: 'Philadelphia Stadium (Lincoln Financial)' },
  { no: 42, date: '2026-06-22', timeEt: '20:00', stage: '小组赛 I 组', home: 'Norway', away: 'Senegal', venue: 'New York New Jersey Stadium (MetLife)' },
  { no: 43, date: '2026-06-22', timeEt: '13:00', stage: '小组赛 J 组', home: 'Argentina', away: 'Austria', venue: 'Dallas Stadium (AT&T)' },
  { no: 44, date: '2026-06-22', timeEt: '23:00', stage: '小组赛 J 组', home: 'Jordan', away: 'Algeria', venue: 'San Francisco Bay Area Stadium (Levi\'s)' },
  { no: 45, date: '2026-06-23', timeEt: '13:00', stage: '小组赛 K 组', home: 'Portugal', away: 'Uzbekistan', venue: 'Houston Stadium (NRG)' },
  { no: 46, date: '2026-06-23', timeEt: '22:00', stage: '小组赛 K 组', home: 'Colombia', away: 'DR Congo', venue: 'Guadalajara Stadium (Estadio Akron), Zapopan' },
  { no: 47, date: '2026-06-23', timeEt: '16:00', stage: '小组赛 L 组', home: 'England', away: 'Ghana', venue: 'Boston Stadium (Gillette)' },
  { no: 48, date: '2026-06-23', timeEt: '19:00', stage: '小组赛 L 组', home: 'Panama', away: 'Croatia', venue: 'Toronto Stadium (BMO Field)' },
  { no: 49, date: '2026-06-24', timeEt: '21:00', stage: '小组赛 A 组', home: 'Czechia', away: 'Mexico', venue: 'Mexico City Stadium (Estadio Azteca)' },
  { no: 50, date: '2026-06-24', timeEt: '21:00', stage: '小组赛 A 组', home: 'South Africa', away: 'South Korea', venue: 'Monterrey Stadium (Estadio BBVA), Guadalupe' },
  { no: 51, date: '2026-06-24', timeEt: '15:00', stage: '小组赛 B 组', home: 'Switzerland', away: 'Canada', venue: 'BC Place, Vancouver' },
  { no: 52, date: '2026-06-24', timeEt: '15:00', stage: '小组赛 B 组', home: 'Bosnia and Herzegovina', away: 'Qatar', venue: 'Seattle Stadium (Lumen Field)' },
  { no: 53, date: '2026-06-24', timeEt: '18:00', stage: '小组赛 C 组', home: 'Scotland', away: 'Brazil', venue: 'Miami Stadium (Hard Rock)' },
  { no: 54, date: '2026-06-24', timeEt: '18:00', stage: '小组赛 C 组', home: 'Morocco', away: 'Haiti', venue: 'Atlanta Stadium (Mercedes-Benz)' },
  { no: 55, date: '2026-06-25', timeEt: '22:00', stage: '小组赛 D 组', home: 'Türkiye', away: 'USA', venue: 'Los Angeles Stadium (SoFi)' },
  { no: 56, date: '2026-06-25', timeEt: '22:00', stage: '小组赛 D 组', home: 'Paraguay', away: 'Australia', venue: 'San Francisco Bay Area Stadium (Levi\'s)' },
  { no: 57, date: '2026-06-25', timeEt: '16:00', stage: '小组赛 E 组', home: 'Curaçao', away: 'Ivory Coast', venue: 'Philadelphia Stadium (Lincoln Financial)' },
  { no: 58, date: '2026-06-25', timeEt: '16:00', stage: '小组赛 E 组', home: 'Ecuador', away: 'Germany', venue: 'New York New Jersey Stadium (MetLife)' },
  { no: 59, date: '2026-06-25', timeEt: '19:00', stage: '小组赛 F 组', home: 'Japan', away: 'Sweden', venue: 'Dallas Stadium (AT&T)' },
  { no: 60, date: '2026-06-25', timeEt: '19:00', stage: '小组赛 F 组', home: 'Tunisia', away: 'Netherlands', venue: 'Kansas City Stadium (Arrowhead)' },
  { no: 61, date: '2026-06-26', timeEt: '23:00', stage: '小组赛 G 组', home: 'Egypt', away: 'Iran', venue: 'Seattle Stadium (Lumen Field)' },
  { no: 62, date: '2026-06-26', timeEt: '23:00', stage: '小组赛 G 组', home: 'New Zealand', away: 'Belgium', venue: 'BC Place, Vancouver' },
  { no: 63, date: '2026-06-26', timeEt: '20:00', stage: '小组赛 H 组', home: 'Cabo Verde', away: 'Saudi Arabia', venue: 'Houston Stadium (NRG)' },
  { no: 64, date: '2026-06-26', timeEt: '20:00', stage: '小组赛 H 组', home: 'Uruguay', away: 'Spain', venue: 'Guadalajara Stadium (Estadio Akron), Zapopan' },
  { no: 65, date: '2026-06-26', timeEt: '15:00', stage: '小组赛 I 组', home: 'Norway', away: 'France', venue: 'Boston Stadium (Gillette)' },
  { no: 66, date: '2026-06-26', timeEt: '15:00', stage: '小组赛 I 组', home: 'Senegal', away: 'Iraq', venue: 'Toronto Stadium (BMO Field)' },
  { no: 67, date: '2026-06-27', timeEt: '22:00', stage: '小组赛 J 组', home: 'Algeria', away: 'Austria', venue: 'Kansas City Stadium (Arrowhead)' },
  { no: 68, date: '2026-06-27', timeEt: '22:00', stage: '小组赛 J 组', home: 'Jordan', away: 'Argentina', venue: 'Dallas Stadium (AT&T)' },
  { no: 69, date: '2026-06-27', timeEt: '19:30', stage: '小组赛 K 组', home: 'Colombia', away: 'Portugal', venue: 'Miami Stadium (Hard Rock)' },
  { no: 70, date: '2026-06-27', timeEt: '19:30', stage: '小组赛 K 组', home: 'DR Congo', away: 'Uzbekistan', venue: 'Atlanta Stadium (Mercedes-Benz)' },
  { no: 71, date: '2026-06-27', timeEt: '17:00', stage: '小组赛 L 组', home: 'Panama', away: 'England', venue: 'New York New Jersey Stadium (MetLife)' },
  { no: 72, date: '2026-06-27', timeEt: '17:00', stage: '小组赛 L 组', home: 'Croatia', away: 'Ghana', venue: 'Philadelphia Stadium (Lincoln Financial)' },
  { no: 73, date: '2026-06-28', timeEt: '15:00', stage: '32 强', home: '2nd Group A', away: '2nd Group B', venue: 'Los Angeles Stadium (SoFi)' },
  { no: 74, date: '2026-06-29', timeEt: '16:30', stage: '32 强', home: '1st Group E', away: 'Best 3rd (A/B/C/D/F)', venue: 'Boston Stadium (Gillette)' },
  { no: 75, date: '2026-06-29', timeEt: '21:00', stage: '32 强', home: '1st Group F', away: '2nd Group C', venue: 'Monterrey Stadium (Estadio BBVA), Guadalupe' },
  { no: 76, date: '2026-06-29', timeEt: '13:00', stage: '32 强', home: '1st Group C', away: '2nd Group F', venue: 'Houston Stadium (NRG)' },
  { no: 77, date: '2026-06-30', timeEt: '17:00', stage: '32 强', home: '1st Group I', away: 'Best 3rd (C/D/F/G/H)', venue: 'New York New Jersey Stadium (MetLife)' },
  { no: 78, date: '2026-06-30', timeEt: '13:00', stage: '32 强', home: '2nd Group E', away: '2nd Group I', venue: 'Dallas Stadium (AT&T)' },
  { no: 79, date: '2026-06-30', timeEt: '21:00', stage: '32 强', home: '1st Group A', away: 'Best 3rd (C/E/F/H/I)', venue: 'Mexico City Stadium (Estadio Azteca)' },
  { no: 80, date: '2026-07-01', timeEt: '12:00', stage: '32 强', home: '1st Group L', away: 'Best 3rd (E/H/I/J/K)', venue: 'Atlanta Stadium (Mercedes-Benz)' },
  { no: 81, date: '2026-07-01', timeEt: '20:00', stage: '32 强', home: '1st Group D', away: 'Best 3rd (B/E/F/I/J)', venue: 'San Francisco Bay Area Stadium (Levi\'s)' },
  { no: 82, date: '2026-07-01', timeEt: '16:00', stage: '32 强', home: '1st Group G', away: 'Best 3rd (A/E/H/I/J)', venue: 'Seattle Stadium (Lumen Field)' },
  { no: 83, date: '2026-07-02', timeEt: '19:00', stage: '32 强', home: '2nd Group K', away: '2nd Group L', venue: 'Toronto Stadium (BMO Field)' },
  { no: 84, date: '2026-07-02', timeEt: '15:00', stage: '32 强', home: '1st Group H', away: '2nd Group J', venue: 'Los Angeles Stadium (SoFi)' },
  { no: 85, date: '2026-07-02', timeEt: '23:00', stage: '32 强', home: '1st Group B', away: 'Best 3rd (E/F/G/I/J)', venue: 'BC Place, Vancouver' },
  { no: 86, date: '2026-07-03', timeEt: '18:00', stage: '32 强', home: '1st Group J', away: '2nd Group H', venue: 'Miami Stadium (Hard Rock)' },
  { no: 87, date: '2026-07-03', timeEt: '21:30', stage: '32 强', home: '1st Group K', away: 'Best 3rd (D/E/I/J/L)', venue: 'Kansas City Stadium (Arrowhead)' },
  { no: 88, date: '2026-07-03', timeEt: '14:00', stage: '32 强', home: '2nd Group D', away: '2nd Group G', venue: 'Dallas Stadium (AT&T)' },
  { no: 89, date: '2026-07-04', timeEt: '17:00', stage: '16 强', home: 'Winner M74', away: 'Winner M77', venue: 'Philadelphia Stadium (Lincoln Financial)' },
  { no: 90, date: '2026-07-04', timeEt: '13:00', stage: '16 强', home: 'Winner M73', away: 'Winner M75', venue: 'Houston Stadium (NRG)' },
  { no: 91, date: '2026-07-05', timeEt: '16:00', stage: '16 强', home: 'Winner M76', away: 'Winner M78', venue: 'New York New Jersey Stadium (MetLife)' },
  { no: 92, date: '2026-07-05', timeEt: '20:00', stage: '16 强', home: 'Winner M79', away: 'Winner M80', venue: 'Mexico City Stadium (Estadio Azteca)' },
  { no: 93, date: '2026-07-06', timeEt: '15:00', stage: '16 强', home: 'Winner M83', away: 'Winner M84', venue: 'Dallas Stadium (AT&T)' },
  { no: 94, date: '2026-07-06', timeEt: '20:00', stage: '16 强', home: 'Winner M81', away: 'Winner M82', venue: 'Seattle Stadium (Lumen Field)' },
  { no: 95, date: '2026-07-07', timeEt: '12:00', stage: '16 强', home: 'Winner M86', away: 'Winner M88', venue: 'Atlanta Stadium (Mercedes-Benz)' },
  { no: 96, date: '2026-07-07', timeEt: '16:00', stage: '16 强', home: 'Winner M85', away: 'Winner M87', venue: 'BC Place, Vancouver' },
  { no: 97, date: '2026-07-09', timeEt: '16:00', stage: '1/4 决赛', home: 'Winner M89', away: 'Winner M90', venue: 'Boston Stadium (Gillette)' },
  { no: 98, date: '2026-07-10', timeEt: '15:00', stage: '1/4 决赛', home: 'Winner M93', away: 'Winner M94', venue: 'Los Angeles Stadium (SoFi)' },
  { no: 99, date: '2026-07-11', timeEt: '17:00', stage: '1/4 决赛', home: 'Winner M91', away: 'Winner M92', venue: 'Miami Stadium (Hard Rock)' },
  { no: 100, date: '2026-07-11', timeEt: '21:00', stage: '1/4 决赛', home: 'Winner M95', away: 'Winner M96', venue: 'Kansas City Stadium (Arrowhead)' },
  { no: 101, date: '2026-07-14', timeEt: '15:00', stage: '半决赛', home: 'Winner M97', away: 'Winner M98', venue: 'Dallas Stadium (AT&T)' },
  { no: 102, date: '2026-07-15', timeEt: '15:00', stage: '半决赛', home: 'Winner M99', away: 'Winner M100', venue: 'Atlanta Stadium (Mercedes-Benz)' },
  { no: 103, date: '2026-07-18', timeEt: '17:00', stage: '三四名决赛', home: 'Loser M101', away: 'Loser M102', venue: 'Miami Stadium (Hard Rock)' },
  { no: 104, date: '2026-07-19', timeEt: '15:00', stage: '决赛', home: 'Winner M101', away: 'Winner M102', venue: 'New York New Jersey Stadium (MetLife), East Rutherford' },
];

export async function getWorldCup2026Matches(): Promise<Match[]> {
  const officialMatches = fixtureSeeds.map((fixture) => ({
    id: `2026-match-${fixture.no.toString().padStart(3, '0')}`,
    year: 2026 as const,
    stage: fixture.stage,
    kickoffBeijing: toBeijingTime(fixture.date, fixture.timeEt),
    homeTeamId: teamOrSlotId(fixture.home),
    awayTeamId: teamOrSlotId(fixture.away),
    venue: `${fixture.venue}，Match ${fixture.no}`,
    dataStatus: '完整' as const,
  }));
  return officialMatches.length === 104 ? applyWorldCup2026Results(officialMatches, getWorldCup2026Teams()) : localMatches.filter((match) => match.year === 2026);
}

export async function checkWorldCup2026Source(): Promise<WorldCup2026SourceStatus> {
  const checkedAt = new Date().toISOString();
  const data = await loadOlympicsPlayers();
  return {
    sourceUrl: OLYMPICS_2026_SQUADS_URL,
    reachable: data.live,
    mode: data.live ? 'live' : 'fallback',
    message: data.message,
    checkedAt,
  };
}

export function getWorldCup2026DataStatus(): DataStatusItem {
  return {
    name: '2026 官方赛程与球员来源',
    records: fixtureSeeds.length,
    status: '完整',
    updatedAt: '2026-05-31',
    note: `2026 完整 104 场赛程参考 FIFA 官方页面：${FIFA_2026_SCHEDULE_URL}；球员名单优先从 Olympics.com 页面抓取：${OLYMPICS_2026_SQUADS_URL}。`,
  };
}
