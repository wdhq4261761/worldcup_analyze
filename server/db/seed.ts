import { readFile } from 'fs/promises';
import path from 'path';
import Database from 'better-sqlite3';
import { getDb, isPostgres } from './index.js';
import { initDatabase } from './migrate.js';
import { sql } from 'drizzle-orm';
import * as sqliteSchema from './schema-sqlite.js';
import * as pgSchema from './schema-pg.js';
import { summaries, teams as localTeams, players as localPlayers, goalkeepers, dataStatus as localDataStatus } from '../data/worldcupData.js';
import { worldCup2018Teams, worldCup2018Matches } from '../services/worldcup2018Matches.js';
import { worldCup2022Matches } from '../services/worldcup2022Matches.js';
import { getBaidu2022Teams } from '../services/baidu2022Source.js';
import { getAllBaidu2022Players } from '../services/baidu2022Players.js';
import { getWorldCup2026Teams, getWorldCup2026Matches } from '../services/worldcup2026Source.js';
import type { Player, Match, MatchResultUpdate, ChampionPredictionRecord, ScorePredictionAnalysis, DailyPrediction } from '../../shared/types.js';

// 使用 any 绕过 SQLite/PG schema 联合类型不兼容的问题
// 两种 schema 的表名和字段名完全一致，查询 API 也相同
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tables() {
  return (isPostgres() ? pgSchema : sqliteSchema) as any;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function dbAny() {
  return getDb() as any;
}

const dataDir = path.resolve(process.cwd(), 'data');

async function readJsonFile<T>(filename: string): Promise<T | null> {
  try {
    const content = await readFile(path.join(dataDir, filename), 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

export async function seedDatabase() {
  await initDatabase();
  const db = dbAny();
  const s = tables();

  // 检查是否已有数据
  const teamCountResult = await db.select({ count: s.teams.id }).from(s.teams).limit(1);
  if (teamCountResult.length > 0) {
    console.log('[seed] Database already has data, skipping seed');
    return;
  }

  // SQLite: 暂时关闭外键约束，因为 2026 淘汰赛引用 slot: 占位 ID
  const now = new Date().toISOString();
  let sqliteClient: Database.Database | undefined;
  if (!isPostgres()) {
    const rawDb = getDb();
    sqliteClient = (rawDb as any).$client as Database.Database;
    if (sqliteClient) {
      sqliteClient.pragma('foreign_keys = OFF');
    }
  }

  console.log('[seed] Starting database seeding...');

  // ── 1. 导入 world_cup_years（从 summaries 提取）──
  for (const summary of summaries) {
    await db.insert(s.worldCupYears).values({
      year: summary.year,
      host: summary.host,
      championTeamId: summary.championTeamId ?? null,
      dataStatus: summary.dataStatus,
      updatedAt: summary.updatedAt ?? now,
    }).onConflictDoNothing();
  }
  console.log(`[seed] Inserted ${summaries.length} world_cup_years`);

  // ── 2. 导入 teams（合并所有年份的球队数据）──
  const allTeams = [
    ...worldCup2018Teams,
    ...getBaidu2022Teams(),
    ...getWorldCup2026Teams(),
  ];
  // 去重（localTeams 可能与上面的有重叠，优先保留 localTeams 的数据）
  const teamById = new Map(allTeams.map((team) => [team.id, team]));
  for (const team of localTeams) {
    teamById.set(team.id, team);
  }
  const uniqueTeams = [...teamById.values()];

  for (const team of uniqueTeams) {
    await db.insert(s.teams).values({
      id: team.id,
      year: team.year,
      nameCn: team.nameCn,
      nameEn: team.nameEn,
      confederation: team.confederation ?? null,
      groupName: team.groupName ?? null,
      fifaRank: team.fifaRank ?? null,
      worldCupAppearances: team.worldCupAppearances ?? null,
      isChampion: team.isChampion ? 1 : 0,
      strength: team.strength,
      style: team.style ?? null,
      dataStatus: team.dataStatus,
      updatedAt: now,
    }).onConflictDoNothing();
  }
  console.log(`[seed] Inserted ${uniqueTeams.length} teams`);

  // PostgreSQL: 为 slot 占位 ID 创建虚拟球队记录以满足外键约束
  if (isPostgres()) {
    const slotTeams = new Set<string>();
    for (const match of [...worldCup2018Matches, ...worldCup2022Matches, ...(await getWorldCup2026Matches())]) {
      if (match.homeTeamId?.startsWith('slot:')) slotTeams.add(match.homeTeamId);
      if (match.awayTeamId?.startsWith('slot:')) slotTeams.add(match.awayTeamId);
    }
    if (slotTeams.size > 0) {
      for (const slotId of slotTeams) {
        await db.insert(s.teams).values({
          id: slotId,
          year: 2026,
          nameCn: slotId,
          nameEn: slotId,
          confederation: null,
          groupName: null,
          fifaRank: null,
          worldCupAppearances: null,
          isChampion: 0,
          strength: 50,
          style: null,
          dataStatus: '占位',
          updatedAt: now,
        }).onConflictDoNothing();
      }
      console.log(`[seed] Inserted ${slotTeams.size} slot placeholder teams`);
    }
  }

  // ── 3. 导入 players（合并所有年份的球员数据，radar 展开为 6 个字段）──
  let allPlayersFromSource: Player[] = [];
  try {
    allPlayersFromSource = await getAllBaidu2022Players();
  } catch {
    console.log('[seed] Failed to load 2022 FIFA players, using local data only');
  }

  const playerById = new Map<string, Player>();
  // 先加入来源数据
  for (const player of allPlayersFromSource) {
    playerById.set(player.id, player);
  }
  // localPlayers 覆盖
  for (const player of localPlayers) {
    playerById.set(player.id, player);
  }
  const uniquePlayers = [...playerById.values()];

  for (const player of uniquePlayers) {
    const radar = player.radar ?? { attack: 50, creativity: 50, defense: 50, speed: 50, stamina: 50, consistency: 50 };
    await db.insert(s.players).values({
      id: player.id,
      teamId: player.teamId,
      name: player.name,
      nameCn: player.nameCn ?? null,
      position: player.position,
      goals: player.goals ?? 0,
      assists: player.assists ?? 0,
      appearances: player.appearances ?? 0,
      attack: radar.attack ?? 50,
      creativity: radar.creativity ?? 50,
      defense: radar.defense ?? 50,
      speed: radar.speed ?? 50,
      stamina: radar.stamina ?? 50,
      consistency: radar.consistency ?? 50,
      note: player.note ?? null,
      updatedAt: now,
    }).onConflictDoNothing();
  }
  console.log(`[seed] Inserted ${uniquePlayers.length} players`);

  // ── 4. 导入 matches（合并所有年份的比赛数据）──
  const allMatches: Match[] = [
    ...worldCup2018Matches,
    ...worldCup2022Matches,
    ...(await getWorldCup2026Matches()),
  ];
  const matchById = new Map<string, Match>();
  for (const match of allMatches) {
    matchById.set(match.id, match);
  }
  const uniqueMatches = [...matchById.values()];

  for (const match of uniqueMatches) {
    await db.insert(s.matches).values({
      id: match.id,
      year: match.year,
      stage: match.stage,
      kickoffBeijing: match.kickoffBeijing,
      homeTeamId: match.homeTeamId,
      awayTeamId: match.awayTeamId,
      homeSlot: match.homeSlot ?? null,
      awaySlot: match.awaySlot ?? null,
      homeScore: match.homeScore ?? null,
      awayScore: match.awayScore ?? null,
      winnerTeamId: match.winnerTeamId ?? null,
      winnerSlot: match.winnerSlot ?? null,
      venue: match.venue ?? null,
      dataStatus: match.dataStatus,
      updatedAt: now,
    }).onConflictDoNothing();
  }
  console.log(`[seed] Inserted ${uniqueMatches.length} matches`);

  // ── 5. 导入 goalkeeper_stats ──
  for (const gk of goalkeepers) {
    await db.insert(s.goalkeeperStats).values({
      id: gk.id,
      teamId: gk.teamId,
      playerName: gk.playerName,
      saves: gk.saves,
      goalsConceded: gk.goalsConceded,
      cleanSheets: gk.cleanSheets,
      saveRate: gk.saveRate,
      updatedAt: now,
    }).onConflictDoNothing();
  }
  console.log(`[seed] Inserted ${goalkeepers.length} goalkeeper_stats`);

  // ── 6. 导入用户数据（data/users.json）──
  const usersData = await readJsonFile<Record<string, { id: string; username: string; role: string; passwordHash: string; salt: string; createdAt: string }>>('users.json');
  if (usersData) {
    let userCount = 0;
    for (const user of Object.values(usersData)) {
      await db.insert(s.users).values({
        id: user.id,
        username: user.username,
        role: user.role,
        passwordHash: user.passwordHash,
        salt: user.salt,
        createdAt: user.createdAt,
      }).onConflictDoNothing();
      userCount++;
    }
    console.log(`[seed] Inserted ${userCount} users`);
  } else {
    console.log('[seed] No users.json found, skipping');
  }

  // ── 7. 导入每日预测数据（data/daily-predictions.json）──
  const predictionsData = await readJsonFile<Record<string, Record<string, DailyPrediction>>>('daily-predictions.json');
  if (predictionsData) {
    let predCount = 0;
    for (const [userId, matchPredictions] of Object.entries(predictionsData)) {
      for (const [matchId, prediction] of Object.entries(matchPredictions)) {
        // 跳过格式不正确的数据（如含数字键的损坏数据）
        if (typeof prediction !== 'object' || !prediction.matchId) continue;
        await db.insert(s.dailyPredictions).values({
          userId,
          matchId: prediction.matchId,
          predictedHomeScore: prediction.predictedHomeScore ?? null,
          predictedAwayScore: prediction.predictedAwayScore ?? null,
          updatedAt: prediction.updatedAt ?? now,
          actualHomeScore: prediction.actualHomeScore ?? null,
          actualAwayScore: prediction.actualAwayScore ?? null,
          resultStatus: prediction.resultStatus ?? '未结算',
        }).onConflictDoNothing();
        predCount++;
      }
    }
    console.log(`[seed] Inserted ${predCount} daily_predictions`);
  } else {
    console.log('[seed] No daily-predictions.json found, skipping');
  }

  // ── 8. 导入智能分析数据（data/daily-prediction-analyses.json）──
  const analysesData = await readJsonFile<Record<string, Record<string, ScorePredictionAnalysis> | ScorePredictionAnalysis>>('daily-prediction-analyses.json');
  if (analysesData) {
    let analysisCount = 0;
    for (const [key, value] of Object.entries(analysesData)) {
      // 判断是用户级数据（嵌套对象）还是顶级分析数据
      if ('matchId' in value && typeof value.matchId === 'string') {
        // 顶级分析数据（没有 userId 关联，使用 'system' 作为 userId）
        const analysis = value as ScorePredictionAnalysis;
        const id = `system-${analysis.matchId}`;
        await db.insert(s.dailyPredictionAnalyses).values({
          id,
          userId: 'system',
          matchId: analysis.matchId,
          analysisJson: JSON.stringify(analysis),
          createdAt: analysis.updatedAt ?? now,
        }).onConflictDoNothing();
        analysisCount++;
      } else {
        // 用户级数据（key 是 userId）
        const userId = key;
        const userAnalyses = value as Record<string, ScorePredictionAnalysis>;
        for (const analysis of Object.values(userAnalyses)) {
          if (!analysis.matchId) continue;
          const id = `${userId}-${analysis.matchId}`;
          await db.insert(s.dailyPredictionAnalyses).values({
            id,
            userId,
            matchId: analysis.matchId,
            analysisJson: JSON.stringify(analysis),
            createdAt: analysis.updatedAt ?? now,
          }).onConflictDoNothing();
          analysisCount++;
        }
      }
    }
    console.log(`[seed] Inserted ${analysisCount} daily_prediction_analyses`);
  } else {
    console.log('[seed] No daily-prediction-analyses.json found, skipping');
  }

  // ── 9. 导入分析用量数据（data/daily-prediction-analysis-usage.json）──
  const usageData = await readJsonFile<Record<string, Record<string, number>>>('daily-prediction-analysis-usage.json');
  if (usageData) {
    let usageCount = 0;
    for (const [userId, dates] of Object.entries(usageData)) {
      for (const [date, used] of Object.entries(dates)) {
        await db.insert(s.dailyAnalysisUsage).values({
          userId,
          date,
          used,
          limit: 20,
        }).onConflictDoNothing();
        usageCount++;
      }
    }
    console.log(`[seed] Inserted ${usageCount} daily_analysis_usage`);
  } else {
    console.log('[seed] No daily-prediction-analysis-usage.json found, skipping');
  }

  // ── 10. 导入冠军预测数据（data/champion-predictions.json）──
  const championData = await readJsonFile<Record<string, Record<string, ChampionPredictionRecord>>>('champion-predictions.json');
  if (championData) {
    let champCount = 0;
    for (const [userId, dates] of Object.entries(championData)) {
      for (const [date, record] of Object.entries(dates)) {
        const id = `${userId}-${date}`;
        await db.insert(s.championPredictions).values({
          id,
          userId,
          date: record.date,
          championTeamId: record.championTeamId,
          strategy: record.strategy,
          predictionJson: JSON.stringify(record.prediction),
          updatedAt: record.updatedAt ?? now,
        }).onConflictDoNothing();
        champCount++;
      }
    }
    console.log(`[seed] Inserted ${champCount} champion_predictions`);
  } else {
    console.log('[seed] No champion-predictions.json found, skipping');
  }

  // ── 11. 导入赛果数据（data/match-results-2026.json）──
  const matchResultsData = await readJsonFile<Record<string, MatchResultUpdate>>('match-results-2026.json');
  if (matchResultsData) {
    let resultCount = 0;
    for (const update of Object.values(matchResultsData)) {
      await db.insert(s.matchResultUpdates).values({
        matchId: update.matchId,
        homeScore: update.homeScore ?? null,
        awayScore: update.awayScore ?? null,
        winnerTeamId: update.winnerTeamId ?? null,
        status: update.status,
        updatedAt: update.updatedAt ?? now,
      }).onConflictDoNothing();
      resultCount++;
    }
    console.log(`[seed] Inserted ${resultCount} match_result_updates`);
  } else {
    console.log('[seed] No match-results-2026.json found, skipping');
  }

  // ── 12. 导入球员缓存（data/players-2022-fifa.json, data/players-2026.json）──
  const fifa2022Cache = await readJsonFile<Player[]>('players-2022-fifa.json');
  if (fifa2022Cache && Array.isArray(fifa2022Cache)) {
    await db.insert(s.playerCache).values({
      id: 'players-2022-fifa',
      year: 2022,
      source: 'fifa',
      dataJson: JSON.stringify(fifa2022Cache),
      updatedAt: now,
    }).onConflictDoNothing();
    console.log(`[seed] Inserted players-2022-fifa cache (${fifa2022Cache.length} players)`);
  } else {
    console.log('[seed] No players-2022-fifa.json found, skipping');
  }

  const players2026Cache = await readJsonFile<Player[]>('players-2026.json');
  if (players2026Cache && Array.isArray(players2026Cache)) {
    await db.insert(s.playerCache).values({
      id: 'players-2026',
      year: 2026,
      source: 'olympics',
      dataJson: JSON.stringify(players2026Cache),
      updatedAt: now,
    }).onConflictDoNothing();
    console.log(`[seed] Inserted players-2026 cache (${players2026Cache.length} players)`);
  } else {
    console.log('[seed] No players-2026.json found, skipping');
  }

  // SQLite: 恢复外键约束
  if (sqliteClient) {
    sqliteClient.pragma('foreign_keys = ON');
  }

  console.log('[seed] Database seeding completed');
}
