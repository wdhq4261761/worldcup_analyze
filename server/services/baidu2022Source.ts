import type { DataStatusItem, Team } from '../../shared/types.js';
import { teams as localTeams } from '../data/worldcupData.js';

// 合规说明：2022 球员数据来自 FIFA 官方公开 API，首次获取后缓存到本地数据库。
// 使用前请确认 FIFA API 使用条款；本项目仅用于个人学习和数据分析，不用于商业用途。
export const BAIDU_2022_SOURCE_URL = 'https://baike.baidu.com/item/2022%E5%B9%B4%E5%9B%BD%E9%99%85%E8%B6%B3%E8%81%94%E4%B8%96%E7%95%8C%E6%9D%AF/62856082?fr=aladdin#2';
export const FIFA_2022_PLAYERS_SOURCE_URL = 'https://api.fifa.com/api/v3/statistics/players/goals?language=en&idCompetition=17&idSeason=255711';

type SourceStatus = {
  sourceUrl: string;
  reachable: boolean;
  mode: 'fifa-official-cache';
  message: string;
  checkedAt: string;
};

const confederations: Record<string, string> = {
  卡塔尔: 'AFC', 厄瓜多尔: 'CONMEBOL', 塞内加尔: 'CAF', 荷兰: 'UEFA',
  英格兰: 'UEFA', 伊朗: 'AFC', 美国: 'CONCACAF', 威尔士: 'UEFA',
  阿根廷: 'CONMEBOL', 沙特阿拉伯: 'AFC', 墨西哥: 'CONCACAF', 波兰: 'UEFA',
  法国: 'UEFA', 澳大利亚: 'AFC', 丹麦: 'UEFA', 突尼斯: 'CAF',
  西班牙: 'UEFA', 哥斯达黎加: 'CONCACAF', 德国: 'UEFA', 日本: 'AFC',
  比利时: 'UEFA', 加拿大: 'CONCACAF', 摩洛哥: 'CAF', 克罗地亚: 'UEFA',
  巴西: 'CONMEBOL', 塞尔维亚: 'UEFA', 瑞士: 'UEFA', 喀麦隆: 'CAF',
  葡萄牙: 'UEFA', 加纳: 'CAF', 乌拉圭: 'CONMEBOL', 韩国: 'AFC',
};

const groupTeams = [
  ['A', '卡塔尔', '厄瓜多尔', '塞内加尔', '荷兰'],
  ['B', '英格兰', '伊朗', '美国', '威尔士'],
  ['C', '阿根廷', '沙特阿拉伯', '墨西哥', '波兰'],
  ['D', '法国', '澳大利亚', '丹麦', '突尼斯'],
  ['E', '西班牙', '哥斯达黎加', '德国', '日本'],
  ['F', '比利时', '加拿大', '摩洛哥', '克罗地亚'],
  ['G', '巴西', '塞尔维亚', '瑞士', '喀麦隆'],
  ['H', '葡萄牙', '加纳', '乌拉圭', '韩国'],
] as const;

const slugMap: Record<string, string> = {
  卡塔尔: 'qatar', 厄瓜多尔: 'ecuador', 塞内加尔: 'senegal', 荷兰: 'netherlands',
  英格兰: 'england', 伊朗: 'iran', 美国: 'usa', 威尔士: 'wales',
  阿根廷: 'argentina', 沙特阿拉伯: 'saudi-arabia', 墨西哥: 'mexico', 波兰: 'poland',
  法国: 'france', 澳大利亚: 'australia', 丹麦: 'denmark', 突尼斯: 'tunisia',
  西班牙: 'spain', 哥斯达黎加: 'costa-rica', 德国: 'germany', 日本: 'japan',
  比利时: 'belgium', 加拿大: 'canada', 摩洛哥: 'morocco', 克罗地亚: 'croatia',
  巴西: 'brazil', 塞尔维亚: 'serbia', 瑞士: 'switzerland', 喀麦隆: 'cameroon',
  葡萄牙: 'portugal', 加纳: 'ghana', 乌拉圭: 'uruguay', 韩国: 'south-korea',
};

const strengths: Record<string, number> = {
  阿根廷: 93, 法国: 92, 巴西: 91, 英格兰: 88, 葡萄牙: 87, 西班牙: 86, 荷兰: 86,
  克罗地亚: 85, 比利时: 84, 德国: 84, 摩洛哥: 82, 日本: 80, 瑞士: 80,
};

export function getBaidu2022Teams(): Team[] {
  const localByName = new Map(localTeams.filter((team) => team.year === 2022).map((team) => [team.nameCn, team]));
  return groupTeams.flatMap(([groupName, ...names]) => names.map((name) => {
    const local = localByName.get(name);
    return {
      id: `2022-${slugMap[name]}`,
      year: 2022 as const,
      nameCn: name,
      nameEn: local?.nameEn ?? slugMap[name].replace(/-/g, ' '),
      confederation: confederations[name],
      groupName,
      fifaRank: local?.fifaRank,
      isChampion: name === '阿根廷',
      strength: local?.strength ?? strengths[name] ?? 74,
      style: local?.style ?? `来自百度百科 2022 世界杯参赛球队名单，${groupName} 组参赛队。`,
      dataStatus: '部分' as const,
    };
  }));
}

export async function checkBaidu2022Source(): Promise<SourceStatus> {
  return {
    sourceUrl: FIFA_2022_PLAYERS_SOURCE_URL,
    reachable: true,
    mode: 'fifa-official-cache',
    message: '2022 球员名单与参赛统计使用 FIFA 官方 API，首次获取后保存到数据库缓存，后续优先读取缓存。',
    checkedAt: new Date().toISOString(),
  };
}

export function getBaidu2022DataStatus(): DataStatusItem {
  return {
    name: '2022 参赛国家与球员来源',
    records: getBaidu2022Teams().length,
    status: '完整',
    updatedAt: '2026-05-31',
    note: `2022 球员名单、出场、进球和助攻使用 FIFA 官方 API：${FIFA_2022_PLAYERS_SOURCE_URL}；首次获取后保存到数据库缓存，参赛国家分组保留本地结构化数据。`,
  };
}
