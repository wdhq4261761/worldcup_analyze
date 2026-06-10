import type { DataStatusItem, GoalkeeperStat, Match, Player, Team, YearSummary } from '../../shared/types.js';
import { worldCup2018Matches, worldCup2018Teams } from '../services/worldcup2018Matches.js';
import { worldCup2022Matches } from '../services/worldcup2022Matches.js';
import * as repo from '../db/repo.js';

export const summaries: YearSummary[] = [
  { year: 2026, host: '美国、加拿大、墨西哥', totalGoals: 0, totalMatches: 104, dataStatus: '完整', updatedAt: '2026-05-31', sourceNote: 'FIFA 官方赛程，赛果待赛事进行后更新。' },
  { year: 2022, host: '卡塔尔', championTeamId: '2022-argentina', championName: '阿根廷', runnerUpName: '法国', finalScore: '阿根廷 3:3 法国，点球 4:2', totalGoals: 172, totalMatches: 64, dataStatus: '完整', updatedAt: '2026-05-31', sourceNote: 'FIFA 官方历史赛果，本地保存。' },
  { year: 2018, host: '俄罗斯', championTeamId: '2018-france', championName: '法国', runnerUpName: '克罗地亚', finalScore: '法国 4:2 克罗地亚', totalGoals: 169, totalMatches: 64, dataStatus: '完整', updatedAt: '2026-06-01', sourceNote: 'FIFA 官方历史赛果，本地保存。' },
  { year: 2014, host: '巴西', championName: '德国', runnerUpName: '阿根廷', finalScore: '德国 1:0 阿根廷，加时', totalGoals: 171, totalMatches: 64, dataStatus: '完整', updatedAt: '2026-06-01', sourceNote: 'FIFA 官方历史档案，本地保存。' },
  { year: 2010, host: '南非', championName: '西班牙', runnerUpName: '荷兰', finalScore: '西班牙 1:0 荷兰，加时', totalGoals: 145, totalMatches: 64, dataStatus: '完整', updatedAt: '2026-06-01', sourceNote: 'FIFA 官方历史档案，本地保存。' },
  { year: 2006, host: '德国', championName: '意大利', runnerUpName: '法国', finalScore: '意大利 1:1 法国，点球 5:3', totalGoals: 147, totalMatches: 64, dataStatus: '完整', updatedAt: '2026-06-01', sourceNote: 'FIFA 官方历史档案，本地保存。' },
  { year: 2002, host: '韩国、日本', championName: '巴西', runnerUpName: '德国', finalScore: '巴西 2:0 德国', totalGoals: 161, totalMatches: 64, dataStatus: '完整', updatedAt: '2026-06-01', sourceNote: 'FIFA 官方历史档案，本地保存。' },
  { year: 1998, host: '法国', championName: '法国', runnerUpName: '巴西', finalScore: '法国 3:0 巴西', totalGoals: 171, totalMatches: 64, dataStatus: '完整', updatedAt: '2026-06-01', sourceNote: 'FIFA 官方历史档案，本地保存。' },
  { year: 1994, host: '美国', championName: '巴西', runnerUpName: '意大利', finalScore: '巴西 0:0 意大利，点球 3:2', totalGoals: 141, totalMatches: 52, dataStatus: '完整', updatedAt: '2026-06-01', sourceNote: 'FIFA 官方历史档案，本地保存。' },
  { year: 1990, host: '意大利', championName: '西德', runnerUpName: '阿根廷', finalScore: '西德 1:0 阿根廷', totalGoals: 115, totalMatches: 52, dataStatus: '完整', updatedAt: '2026-06-01', sourceNote: 'FIFA 官方历史档案，本地保存。' },
  { year: 1986, host: '墨西哥', championName: '阿根廷', runnerUpName: '西德', finalScore: '阿根廷 3:2 西德', totalGoals: 132, totalMatches: 52, dataStatus: '完整', updatedAt: '2026-06-01', sourceNote: 'FIFA 官方历史档案，本地保存。' },
];

export const teams: Team[] = [
  ...worldCup2018Teams,
  { id: '2022-argentina', year: 2022, nameCn: '阿根廷', nameEn: 'Argentina', confederation: 'CONMEBOL', groupName: 'C', fifaRank: 3, isChampion: true, strength: 93, style: '核心驱动、节奏控制、点球稳定', dataStatus: '部分' },
  { id: '2022-france', year: 2022, nameCn: '法国', nameEn: 'France', confederation: 'UEFA', groupName: 'D', fifaRank: 4, strength: 92, style: '锋线爆点、纵深冲击', dataStatus: '部分' },
  { id: '2022-morocco', year: 2022, nameCn: '摩洛哥', nameEn: 'Morocco', confederation: 'CAF', groupName: 'F', fifaRank: 22, strength: 82, style: '低位防守、团队压迫', dataStatus: '部分' },
  { id: '2022-croatia', year: 2022, nameCn: '克罗地亚', nameEn: 'Croatia', confederation: 'UEFA', groupName: 'F', fifaRank: 12, strength: 85, style: '中场经验、加时韧性', dataStatus: '部分' },
  { id: '2026-argentina', year: 2026, nameCn: '阿根廷', nameEn: 'Argentina', confederation: 'CONMEBOL', groupName: 'J', fifaRank: 1, strength: 92, style: '冠军班底、控球与关键球能力', dataStatus: '部分' },
  { id: '2026-france', year: 2026, nameCn: '法国', nameEn: 'France', confederation: 'UEFA', groupName: 'I', fifaRank: 2, strength: 93, style: '速度、身体、锋线深度', dataStatus: '部分' },
  { id: '2026-brazil', year: 2026, nameCn: '巴西', nameEn: 'Brazil', confederation: 'CONMEBOL', groupName: 'C', fifaRank: 5, strength: 89, style: '边路天赋、个人突破', dataStatus: '部分' },
  { id: '2026-england', year: 2026, nameCn: '英格兰', nameEn: 'England', confederation: 'UEFA', groupName: 'L', fifaRank: 4, strength: 90, style: '中前场人才密度高', dataStatus: '部分' },
  { id: '2026-spain', year: 2026, nameCn: '西班牙', nameEn: 'Spain', confederation: 'UEFA', groupName: 'H', fifaRank: 8, strength: 88, style: '控球压迫、年轻边锋', dataStatus: '部分' },
  { id: '2026-germany', year: 2026, nameCn: '德国', nameEn: 'Germany', confederation: 'UEFA', groupName: 'E', fifaRank: 10, strength: 86, style: '组织纪律、禁区效率', dataStatus: '部分' },
  { id: '2026-usa', year: 2026, nameCn: '美国', nameEn: 'United States', confederation: 'CONCACAF', groupName: 'D', fifaRank: 13, strength: 81, style: '主场优势、体能覆盖', dataStatus: '部分' },
  { id: '2026-mexico', year: 2026, nameCn: '墨西哥', nameEn: 'Mexico', confederation: 'CONCACAF', groupName: 'A', fifaRank: 15, strength: 79, style: '主场氛围、边路压迫', dataStatus: '部分' },
];

const radar = (attack: number, creativity: number, defense: number, speed: number, stamina: number, consistency: number) => ({ attack, creativity, defense, speed, stamina, consistency });

export const players: Player[] = [
  { id: 'messi-2022', teamId: '2022-argentina', name: '利昂内尔·梅西', position: 'FW', goals: 7, assists: 3, appearances: 7, radar: radar(96, 98, 42, 82, 84, 96) },
  { id: 'julian-2022', teamId: '2022-argentina', name: '朱利安·阿尔瓦雷斯', position: 'FW', goals: 4, assists: 0, appearances: 7, radar: radar(87, 79, 57, 88, 89, 84) },
  { id: 'emi-2022', teamId: '2022-argentina', name: '埃米利亚诺·马丁内斯', position: 'GK', goals: 0, assists: 0, appearances: 7, radar: radar(18, 46, 91, 68, 82, 90) },
  { id: 'mbappe-2022', teamId: '2022-france', name: '基利安·姆巴佩', position: 'FW', goals: 8, assists: 2, appearances: 7, radar: radar(98, 86, 45, 99, 90, 91) },
  { id: 'griezmann-2022', teamId: '2022-france', name: '安托万·格列兹曼', position: 'MF', goals: 0, assists: 3, appearances: 7, radar: radar(78, 93, 72, 78, 89, 91) },
  { id: 'bounou-2022', teamId: '2022-morocco', name: '亚辛·布努', position: 'GK', goals: 0, assists: 0, appearances: 6, radar: radar(16, 44, 90, 66, 82, 88) },
  { id: 'modric-2022', teamId: '2022-croatia', name: '卢卡·莫德里奇', position: 'MF', goals: 0, assists: 0, appearances: 7, radar: radar(72, 94, 76, 70, 88, 92) },
  { id: 'messi-2026', teamId: '2026-argentina', name: '利昂内尔·梅西', position: 'FW', goals: 0, assists: 0, appearances: 0, radar: radar(90, 96, 38, 72, 76, 94), note: '2026 球员数据用于赛前模型评分，赛事统计可赛后更新' },
  { id: 'lautarro-2026', teamId: '2026-argentina', name: '劳塔罗·马丁内斯', position: 'FW', goals: 0, assists: 0, appearances: 0, radar: radar(88, 78, 55, 81, 86, 84) },
  { id: 'mbappe-2026', teamId: '2026-france', name: '基利安·姆巴佩', position: 'FW', goals: 0, assists: 0, appearances: 0, radar: radar(97, 87, 44, 99, 90, 92) },
  { id: 'tchouameni-2026', teamId: '2026-france', name: '奥雷利安·楚阿梅尼', position: 'MF', goals: 0, assists: 0, appearances: 0, radar: radar(70, 80, 88, 74, 88, 86) },
  { id: 'vini-2026', teamId: '2026-brazil', name: '维尼修斯', position: 'FW', goals: 0, assists: 0, appearances: 0, radar: radar(91, 86, 42, 98, 86, 84) },
  { id: 'rodrygo-2026', teamId: '2026-brazil', name: '罗德里戈', position: 'FW', goals: 0, assists: 0, appearances: 0, radar: radar(87, 84, 45, 91, 84, 82) },
  { id: 'bellingham-2026', teamId: '2026-england', name: '裘德·贝林厄姆', position: 'MF', goals: 0, assists: 0, appearances: 0, radar: radar(86, 88, 82, 83, 91, 88) },
  { id: 'kane-2026', teamId: '2026-england', name: '哈里·凯恩', position: 'FW', goals: 0, assists: 0, appearances: 0, radar: radar(92, 84, 48, 69, 82, 90) },
  { id: 'pedri-2026', teamId: '2026-spain', name: '佩德里', position: 'MF', goals: 0, assists: 0, appearances: 0, radar: radar(75, 92, 70, 78, 86, 87) },
  { id: 'musiala-2026', teamId: '2026-germany', name: '贾马尔·穆西亚拉', position: 'MF', goals: 0, assists: 0, appearances: 0, radar: radar(85, 90, 55, 88, 84, 84) },
  { id: 'pulisic-2026', teamId: '2026-usa', name: '克里斯蒂安·普利西奇', position: 'FW', goals: 0, assists: 0, appearances: 0, radar: radar(83, 82, 50, 88, 84, 82) },
  { id: 'santiago-2026', teamId: '2026-mexico', name: '圣地亚哥·希门尼斯', position: 'FW', goals: 0, assists: 0, appearances: 0, radar: radar(82, 72, 49, 78, 83, 80) },
];

export const matches: Match[] = [];

export const goalkeepers: GoalkeeperStat[] = [
  { id: 'gk-emi-2022', teamId: '2022-argentina', playerName: '埃米利亚诺·马丁内斯', saves: 8, goalsConceded: 8, cleanSheets: 3, saveRate: 50.0 },
  { id: 'gk-bounou-2022', teamId: '2022-morocco', playerName: '亚辛·布努', saves: 11, goalsConceded: 5, cleanSheets: 4, saveRate: 68.8 },
  { id: 'gk-livakovic-2022', teamId: '2022-croatia', playerName: '多米尼克·利瓦科维奇', saves: 24, goalsConceded: 7, cleanSheets: 2, saveRate: 77.4 },
];

export const dataStatus: DataStatusItem[] = [
  { name: '2018 完整赛程比分', records: worldCup2018Matches.length, status: '完整', updatedAt: '2026-06-01', note: '已参考 FIFA 官方历史赛果整理并保存到本机，包含 2018 世界杯全部 64 场比赛。' },
  { name: '2022 完整赛程比分', records: worldCup2022Matches.length, status: '完整', updatedAt: '2026-05-31', note: '已内置 2022 世界杯全部 64 场比赛的北京时间、对阵、比分和赛场备注。' },
  { name: '最近 10 届冠军档案', records: 10, status: '完整', updatedAt: '2026-06-01', note: '已参考 FIFA 官方历史档案整理并保存到本机，首页展示主办地、冠军、亚军、决赛比分等信息。' },
  { name: '2022 参赛国家与球员', records: 32, status: '完整', updatedAt: '2026-05-31', note: '2022 球员名单和参赛统计来自 FIFA 官方 API，首次获取后保存到数据库缓存，后续优先读取缓存。' },
  { name: '进球助攻与雷达图', records: players.length, status: '部分', updatedAt: '2026-05-31', note: '雷达图为统计归一化和赛前模型评分，真实赛事统计可持续修订。' },
  { name: '2026 参赛国家与赛程', records: 104, status: '完整', updatedAt: '2026-05-31', note: '2026 正式 48 队分组与 104 场赛程已按北京时间展示。' },
];

export function getTeam(teamId: string) {
  return teams.find((team) => team.id === teamId);
}

export function getPlayersByTeam(teamId: string) {
  return players.filter((player) => player.teamId === teamId);
}

export async function refreshFromDatabase() {
  const years = [2018, 2022, 2026];
  for (const year of years) {
    const dbTeams = await repo.findTeamsByYear(year);
    if (dbTeams.length > 0) {
      // Replace existing teams for this year with DB data
      const existingIndex = teams.findIndex((t) => t.year === year);
      if (existingIndex >= 0) {
        // Remove all teams for this year
        let i = teams.length;
        while (i--) {
          if (teams[i].year === year) teams.splice(i, 1);
        }
      }
      teams.push(...dbTeams);
    }
  }

  const dbGoalkeepers = [...await repo.findGoalkeepersByYear(2018), ...await repo.findGoalkeepersByYear(2022), ...await repo.findGoalkeepersByYear(2026)];
  if (dbGoalkeepers.length > 0) {
    goalkeepers.length = 0;
    goalkeepers.push(...dbGoalkeepers);
  }
}
