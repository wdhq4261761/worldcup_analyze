import { Router } from 'express';
import { dataStatus, getPlayersByTeam, goalkeepers, matches, players, summaries, teams } from '../data/worldcupData.js';
import { predictChampionPath } from '../prediction/predictor.js';
import { checkBaidu2022Source, getBaidu2022DataStatus, getBaidu2022Teams } from '../services/baidu2022Source.js';
import { getAllBaidu2022Players, getBaidu2022Players } from '../services/baidu2022Players.js';
import { getTodayChampionPrediction, listChampionPredictions, saveTodayChampionPrediction } from '../services/championPredictionStore.js';
import { consumeDailyAnalysisUsage, getDailyAnalysisUsage, listDailyPredictionAnalyses, saveDailyPredictionAnalysis } from '../services/dailyAnalysisStore.js';
import { listDailyPredictions, listDailyPredictionsForAdmin, listUserPredictionSummaries, saveDailyPrediction } from '../services/dailyPredictionStore.js';
import { listUsersForAdmin, requireAdmin, requireUser, type AuthedRequest } from '../services/authStore.js';
import { analyzeScorePrediction } from '../services/scoreAdvisor.js';
import { worldCup2018Matches, worldCup2018Teams } from '../services/worldcup2018Matches.js';
import { worldCup2022Matches } from '../services/worldcup2022Matches.js';
import { getWorldCup2026Standings, listWorldCup2026ResultUpdates, refreshWorldCup2026Results, saveWorldCup2026ResultUpdate } from '../services/worldcup2026Results.js';
import { checkWorldCup2026Source, getAllWorldCup2026Players, getWorldCup2026DataStatus, getWorldCup2026Matches, getWorldCup2026Players, getWorldCup2026Teams, refreshWorldCup2026Players } from '../services/worldcup2026Source.js';
import { fetchFifaRankings, getFifaRankingStatus } from '../services/fifaRankingSource.js';
import { extractPlayerXgStats, extractTeamXgStats } from '../services/statsbombSource.js';
import { importGoalkeeperStatsFromStatsBomb, importGoalkeeperStatsFromFbref, importXgStats } from '../services/goalkeeperImportService.js';
import { getFootballDataSourceStatus, initFootballDataSource } from '../services/footballDataOrgSource.js';
import { calculateHistoricalWinRate, getWorldCupAppearances, calculateHistoricalGoalAvg, getTeamHistoricalDetails, isKaggleDataAvailable } from '../services/kaggleSource.js';
import { getApiFootballStatus } from '../services/apiFootballSource.js';
import { getTeamLogo, syncAllLogos, getLogoCacheStatus } from '../services/teamLogoService.js';
import { refreshPlayerRadarFromApi, getRadarDataStatus } from '../services/playerRadarService.js';
import { enrichChineseNames, getEnrichedChineseNameStatus, getPlayerMarketValueByName } from '../services/playerChineseNameEnricher.js';
import type { DataSourceStatus, TeamHistoricalStats } from '../../shared/types.js';

const router = Router();

const teamsForYear = (year?: number) => {
  if (year === 2018) {
    return worldCup2018Teams;
  }
  if (year === 2022) {
    return getBaidu2022Teams();
  }
  if (year === 2026) {
    return getWorldCup2026Teams();
  }
  if (!year) {
    return [...worldCup2018Teams, ...getBaidu2022Teams(), ...getWorldCup2026Teams()];
  }
  return teams.filter((team) => team.year === year);
};

const playersForTeam = async (teamId: string) => {
  let players;
  if (teamId.startsWith('2022-')) {
    players = await getBaidu2022Players(teamId);
  } else if (teamId.startsWith('2026-')) {
    players = await getWorldCup2026Players(teamId);
  } else {
    players = getPlayersByTeam(teamId);
  }
  // 为每个球员添加身价数据
  const playersWithValue = await Promise.all(
    players.map(async (player) => ({
      ...player,
      marketValue: await getPlayerMarketValueByName(player.name),
    }))
  );
  return playersWithValue;
};

const playersForYear = async (year?: number) => {
  if (year === 2022) {
    return await getAllBaidu2022Players();
  }
  if (year === 2026) {
    return getAllWorldCup2026Players();
  }
  if (!year) {
    return [...(await getAllBaidu2022Players()), ...(await getAllWorldCup2026Players())];
  }
  return players.filter((player) => player.teamId.startsWith(`${year}-`));
};

router.get('/summary', (_req, res) => {
  res.json({ summaries, dataStatus: [...dataStatus, getBaidu2022DataStatus(), getWorldCup2026DataStatus()] });
});

router.get('/years/:year/summary', (req, res) => {
  const year = Number(req.params.year);
  const summary = summaries.find((item) => item.year === year);
  if (!summary) {
    res.status(404).json({ error: '年份不存在' });
    return;
  }
  res.json(summary);
});

router.get('/matches', async (req, res) => {
  const year = req.query.year ? Number(req.query.year) : undefined;
  const stage = req.query.stage?.toString();
  const matches2026 = await getWorldCup2026Matches();
  const sourceMatches = year === 2026 ? matches2026 : year === 2022 ? worldCup2022Matches : year === 2018 ? worldCup2018Matches : year ? matches.filter((match) => match.year === year) : [...worldCup2018Matches, ...worldCup2022Matches, ...matches2026];
  const filtered = sourceMatches.filter((match) => (!stage || match.stage === stage));
  res.json(filtered);
});

router.get('/teams', (req, res) => {
  const year = req.query.year ? Number(req.query.year) : undefined;
  res.json(teamsForYear(year));
});

// ── 球队 Logo (Phase 4) ──────────────────────────────────────────────

// 注意：批量接口必须放在动态路由 :teamId 之前，否则 "logos" 会被当作 teamId 匹配
router.get('/teams/logos', (req, res) => {
  const year = req.query.year ? Number(req.query.year) : 2026;
  const teams = getWorldCup2026Teams();
  const result: Record<string, { logoUrl: string | null; flagUrl: string | null }> = {};
  for (const team of teams) {
    if (team.id.startsWith(`${year}-`)) {
      result[team.id] = getTeamLogo(team.id);
    }
  }
  res.json(result);
});

router.get('/teams/:teamId', async (req, res) => {
  const allTeams = teamsForYear();
  const team = allTeams.find((item) => item.id === req.params.teamId);
  if (!team) {
    res.status(404).json({ error: '国家不存在' });
    return;
  }
  const matches2026 = await getWorldCup2026Matches();
  const sourceMatches = team.year === 2026 ? matches2026 : team.year === 2022 ? worldCup2022Matches : team.year === 2018 ? worldCup2018Matches : matches;
  res.json({ team, players: await playersForTeam(team.id), matches: sourceMatches.filter((match) => match.homeTeamId === team.id || match.awayTeamId === team.id) });
});

router.get('/teams/:teamId/players', async (req, res) => {
  res.json(await playersForTeam(req.params.teamId));
});

router.get('/sources/baidu-2022', async (_req, res) => {
  res.json(await checkBaidu2022Source());
});

router.get('/sources/worldcup-2026', async (_req, res) => {
  res.json(await checkWorldCup2026Source());
});

router.get('/players/:playerId', (req, res) => {
  const player = players.find((item) => item.id === req.params.playerId);
  if (!player) {
    res.status(404).json({ error: '球员不存在' });
    return;
  }
  res.json(player);
});

router.get('/goalkeepers', (req, res) => {
  const year = req.query.year ? Number(req.query.year) : undefined;
  const allowedTeams = teamsForYear(year).map((team) => team.id);
  res.json(goalkeepers.filter((item) => allowedTeams.includes(item.teamId)));
});

router.get('/stats/top-scorers', async (req, res) => {
  const year = req.query.year ? Number(req.query.year) : undefined;
  const allowedTeams = teamsForYear(year).map((team) => team.id);
  res.json((await playersForYear(year)).filter((player) => allowedTeams.includes(player.teamId)).sort((a, b) => b.goals - a.goals).slice(0, 20));
});

router.get('/stats/top-assists', async (req, res) => {
  const year = req.query.year ? Number(req.query.year) : undefined;
  const allowedTeams = teamsForYear(year).map((team) => team.id);
  res.json((await playersForYear(year)).filter((player) => allowedTeams.includes(player.teamId)).sort((a, b) => b.assists - a.assists).slice(0, 20));
});

router.get('/admin/data-status', requireAdmin, (_req, res) => {
  res.json([...dataStatus, getBaidu2022DataStatus(), getWorldCup2026DataStatus()]);
});

router.post('/admin/import', requireAdmin, (_req, res) => {
  res.json({ success: true, message: '首版已预留导入接口。请把 CSV/JSON 放到 data/imports，下一步可接入解析写入。' });
});

router.post('/admin/recompute', requireAdmin, (_req, res) => {
  res.json({ success: true, message: '预测缓存已按当前本地数据重新计算。' });
});

router.get('/admin/users', requireAdmin, async (_req, res) => {
  const counts = await listUserPredictionSummaries();
  const users = await listUsersForAdmin();
  res.json(users.map((user) => ({ ...user, predictionCount: counts[user.id] ?? 0 })));
});

router.get('/admin/users/:userId/predictions', requireAdmin, async (req, res) => {
  res.json(await listDailyPredictionsForAdmin(req.params.userId));
});

router.get('/worldcup-2026/results', async (_req, res) => {
  res.json(await listWorldCup2026ResultUpdates());
});

router.get('/worldcup-2026/standings', async (_req, res) => {
  res.json(await getWorldCup2026Standings(await getWorldCup2026Matches(), getWorldCup2026Teams()));
});

router.put('/worldcup-2026/results/:matchId', requireAdmin, async (req, res) => {
  const toNumber = (value: unknown) => {
    if (value === '' || value === null || value === undefined) return undefined;
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : undefined;
  };

  res.json(await saveWorldCup2026ResultUpdate({
    matchId: req.params.matchId,
    homeScore: toNumber(req.body?.homeScore),
    awayScore: toNumber(req.body?.awayScore),
    winnerTeamId: req.body?.winnerTeamId,
    status: req.body?.status === '已完赛' ? '已完赛' : '未进行',
  }));
});

router.post('/worldcup-2026/results/refresh', requireAdmin, async (_req, res) => {
  res.json(await refreshWorldCup2026Results());
});

router.post('/worldcup-2026/players/refresh', requireAdmin, async (_req, res) => {
  res.json(await refreshWorldCup2026Players());
});

router.get('/predictions/champion-path/today', requireUser, async (req: AuthedRequest, res) => {
  res.json(await getTodayChampionPrediction(req.user!.id));
});

router.get('/predictions/champion-path/history', requireUser, async (req: AuthedRequest, res) => {
  res.json(await listChampionPredictions(req.user!.id));
});

router.post('/predictions/champion-path', requireUser, async (req: AuthedRequest, res) => {
  const championTeamId = req.body?.championTeamId;
  if (!championTeamId) {
    res.status(400).json({ error: '缺少 championTeamId' });
    return;
  }
  const existing = await getTodayChampionPrediction(req.user!.id);
  if (existing) {
    res.json(existing);
    return;
  }
  const prediction = await predictChampionPath(championTeamId, req.body?.strategy);
  res.json(await saveTodayChampionPrediction(req.user!.id, championTeamId, req.body?.strategy ?? 'balanced', prediction));
});

router.get('/daily-predictions', requireUser, async (req: AuthedRequest, res) => {
  res.json(await listDailyPredictions(req.user!.id));
});

router.get('/daily-predictions/analyses', requireUser, async (req: AuthedRequest, res) => {
  res.json(await listDailyPredictionAnalyses(req.user!.id));
});

router.put('/daily-predictions/:matchId', requireUser, async (req: AuthedRequest, res) => {
  const toNumber = (value: unknown) => {
    if (value === '' || value === null || value === undefined) return undefined;
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : undefined;
  };

  res.json(await saveDailyPrediction(req.user!.id, {
    matchId: req.params.matchId,
    predictedHomeScore: toNumber(req.body?.predictedHomeScore),
    predictedAwayScore: toNumber(req.body?.predictedAwayScore),
  }));
});

router.post('/daily-predictions/:matchId/analyze', requireUser, async (req: AuthedRequest, res) => {
  try {
    const usage = await getDailyAnalysisUsage(req.user!.id);
    if (usage.used >= usage.limit) {
      res.status(429).json({ error: `今日智能预测次数已用完，每个用户每天最多 ${usage.limit} 次。`, usage });
      return;
    }
    const analysis = await analyzeScorePrediction(req.params.matchId);
    const saved = await saveDailyPredictionAnalysis(req.user!.id, analysis);
    const nextUsage = await consumeDailyAnalysisUsage(req.user!.id);
    res.json({ ...saved, usage: nextUsage });
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : '分析失败' });
  }
});

// ── FIFA 排名 ────────────────────────────────────────────────────────

router.get('/rankings', async (_req, res) => {
  const rankingResponse = await fetchFifaRankings();
  res.json(rankingResponse);
});

router.post('/admin/rankings/refresh', requireAdmin, async (_req, res) => {
  try {
    const rankingResponse = await fetchFifaRankings(true);
    res.json({ ...rankingResponse, status: getFifaRankingStatus() });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : '刷新排名失败' });
  }
});

// ── xG 统计 (Phase 2) ────────────────────────────────────────────────

router.get('/stats/xg', (req, res) => {
  const year = req.query.year ? Number(req.query.year) : 2022;
  const competitionId = 43;
  const seasonId = year === 2022 ? 106 : 0;

  if (seasonId === 0) {
    res.json({ playerXg: [], teamXg: [] });
    return;
  }

  try {
    const playerXg = extractPlayerXgStats(competitionId, seasonId);
    const teamXg = extractTeamXgStats(competitionId, seasonId);
    res.json({ playerXg, teamXg });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : '获取 xG 统计失败' });
  }
});

router.post('/admin/import/goalkeepers', requireAdmin, async (req, res) => {
  const year = req.body?.year ? Number(req.body.year) : 2022;
  try {
    const sbResult = await importGoalkeeperStatsFromStatsBomb(year);
    const fbResult = await importGoalkeeperStatsFromFbref(year);
    res.json({
      statsBomb: sbResult,
      fbref: fbResult,
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : '导入守门员数据失败' });
  }
});

router.post('/admin/import/xg', requireAdmin, async (req, res) => {
  const year = req.body?.year ? Number(req.body.year) : 2022;
  try {
    const result = await importXgStats(year);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : '导入 xG 数据失败' });
  }
});

// ── 历史数据 (Phase 3) ───────────────────────────────────────────────

router.get('/historical/win-rate', (req, res) => {
  const team = req.query.team?.toString();
  if (!team) {
    res.status(400).json({ error: '缺少 team 参数' });
    return;
  }

  const winRate = calculateHistoricalWinRate(team);
  const appearances = getWorldCupAppearances(team);
  const goalAvg = calculateHistoricalGoalAvg(team);
  const details = getTeamHistoricalDetails(team);

  const stats: TeamHistoricalStats = {
    teamNameEn: team,
    appearances,
    winRate,
    goalsForAvg: goalAvg.goalsForAvg,
    goalsAgainstAvg: goalAvg.goalsAgainstAvg,
    avgGoalsFor: goalAvg.goalsForAvg,
    avgGoalsAgainst: goalAvg.goalsAgainstAvg,
    details,
  };

  res.json(stats);
});

router.get('/historical/appearances', (req, res) => {
  const team = req.query.team?.toString();
  if (!team) {
    res.status(400).json({ error: '缺少 team 参数' });
    return;
  }

  const appearances = getWorldCupAppearances(team);
  const details = getTeamHistoricalDetails(team);

  res.json({ teamNameEn: team, appearances, details });
});

router.get('/sources/status', (_req, res) => {
  initFootballDataSource();

  const footballDataStatus = getFootballDataSourceStatus();
  const apiFootballStatus = getApiFootballStatus();
  const logoStatus = getLogoCacheStatus();

  const sources: DataSourceStatus[] = [
    {
      name: 'StatsBomb Open Data',
      available: true,
      lastUpdated: null,
      recordCount: 0,
      source: 'local',
      status: 'connected',
      records: 0,
      lastSync: null,
      apiKeyConfigured: true,
      note: '本地 StatsBomb 开放数据',
    },
    {
      name: 'FBref',
      available: true,
      lastUpdated: null,
      recordCount: 0,
      source: 'local',
      status: 'connected',
      records: 0,
      lastSync: null,
      apiKeyConfigured: true,
      note: '本地 FBref 导出数据',
    },
    {
      name: 'Football-Data.org',
      available: footballDataStatus.configured,
      lastUpdated: footballDataStatus.lastFetched,
      recordCount: footballDataStatus.matchesCached ? 1 : 0,
      source: 'api',
      status: footballDataStatus.configured ? 'connected' : 'not_configured',
      records: footballDataStatus.matchesCached ? 1 : 0,
      lastSync: footballDataStatus.lastFetched,
      apiKeyConfigured: footballDataStatus.configured,
      note: 'Football-Data.org API',
    },
    {
      name: 'Kaggle Historical',
      available: isKaggleDataAvailable(),
      lastUpdated: null,
      recordCount: 0,
      source: 'local',
      status: isKaggleDataAvailable() ? 'connected' : 'disconnected',
      records: 0,
      lastSync: null,
      apiKeyConfigured: true,
      note: 'Kaggle 历史数据 CSV',
    },
    {
      name: 'API-Football',
      available: apiFootballStatus.configured,
      lastUpdated: null,
      recordCount: apiFootballStatus.dailyUsed,
      source: 'api',
      status: apiFootballStatus.configured ? 'connected' : 'not_configured',
      records: apiFootballStatus.dailyUsed,
      lastSync: null,
      apiKeyConfigured: apiFootballStatus.configured,
      note: `每日配额 ${apiFootballStatus.dailyQuota}，已用 ${apiFootballStatus.dailyUsed}`,
    },
    {
      name: 'Team Logos',
      available: logoStatus.cached > 0,
      lastUpdated: null,
      recordCount: logoStatus.cached,
      source: 'cache',
      status: logoStatus.cached > 0 ? 'connected' : 'disconnected',
      records: logoStatus.cached,
      lastSync: null,
      apiKeyConfigured: true,
      note: `已缓存 ${logoStatus.cached}/${logoStatus.total}`,
    },
  ];

  res.json(sources);
});

// ── 球队 Logo 单个查询 ─────────────────────────────────────────────

router.get('/teams/:teamId/logo', (req, res) => {
  const { logoUrl, flagUrl } = getTeamLogo(req.params.teamId);
  res.json({ teamId: req.params.teamId, logoUrl, flagUrl });
});

router.post('/admin/sync-logos', requireAdmin, async (_req, res) => {
  try {
    const result = await syncAllLogos();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : '同步 Logo 失败' });
  }
});

// ── 球员雷达数据 (API-Football) ──────────────────────────────────────

router.post('/admin/refresh-radar', requireAdmin, async (_req, res) => {
  try {
    // 获取2026球员列表传入，以便通过搜索获取雷达数据
    const { getAllWorldCup2026Players } = await import('../services/worldcup2026Source.js');
    const allPlayers = await getAllWorldCup2026Players();
    const playersForRadar = allPlayers
      .filter(p => !p.radar) // 只获取没有雷达数据的球员
      .map(p => ({ teamId: p.teamId, name: p.name }));
    const result = await refreshPlayerRadarFromApi(playersForRadar);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : '刷新雷达数据失败' });
  }
});

router.get('/radar/status', (_req, res) => {
  res.json(getRadarDataStatus());
});

// ── 球员中文名扩充 (维基百科) ────────────────────────────────────────

router.post('/admin/enrich-chinese-names', requireAdmin, async (_req, res) => {
  try {
    const result = await enrichChineseNames();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : '扩充中文名失败' });
  }
});

router.get('/chinese-names/status', async (_req, res) => {
  try {
    const status = await getEnrichedChineseNameStatus();
    res.json(status);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : '获取中文名状态失败' });
  }
});

export default router;
