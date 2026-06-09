import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import type { DailyPrediction } from '../../shared/types.js';
import { getWorldCup2026Matches } from './worldcup2026Source.js';

const dataDir = path.resolve(process.cwd(), 'data');
const filePath = path.join(dataDir, 'daily-predictions.json');

type UserPredictionStore = Record<string, Record<string, DailyPrediction>>;

async function readStore(): Promise<UserPredictionStore> {
  try {
    const content = await readFile(filePath, 'utf-8');
    return JSON.parse(content) as UserPredictionStore;
  } catch {
    return {};
  }
}

async function writeStore(items: UserPredictionStore) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(filePath, `${JSON.stringify(items, null, 2)}\n`, 'utf-8');
}

export async function listDailyPredictions(userId: string) {
  const store = await readStore();
  return withResults(Object.values(store[userId] ?? {})).sort((a, b) => a.matchId.localeCompare(b.matchId));
}

export async function saveDailyPrediction(userId: string, input: Omit<DailyPrediction, 'updatedAt'>) {
  const store = await readStore();
  const prediction: DailyPrediction = {
    matchId: input.matchId,
    predictedHomeScore: input.predictedHomeScore,
    predictedAwayScore: input.predictedAwayScore,
    updatedAt: new Date().toISOString(),
  };

  store[userId] = { ...(store[userId] ?? {}), [input.matchId]: prediction };
  await writeStore(store);
  return prediction;
}

export async function listUserPredictionSummaries() {
  const store = await readStore();
  return Object.fromEntries(Object.entries(store).map(([userId, predictions]) => [userId, Object.keys(predictions).length]));
}

export async function listDailyPredictionsForAdmin(userId: string) {
  const store = await readStore();
  const matches = new Map(getWorldCup2026Matches().map((match) => [match.id, match]));
  return withResults(Object.values(store[userId] ?? {}))
    .map((prediction) => ({ ...prediction, match: matches.get(prediction.matchId)! }))
    .filter((item) => Boolean(item.match))
    .sort((a, b) => a.match.kickoffBeijing.localeCompare(b.match.kickoffBeijing));
}

export async function refreshDailyPredictionResults() {
  const store = await readStore();
  let updated = 0;
  const refreshed = Object.fromEntries(Object.entries(store).map(([userId, predictions]) => {
    const rows = withResults(Object.values(predictions));
    updated += rows.filter((row) => row.resultStatus !== '未结算').length;
    return [userId, Object.fromEntries(rows.map((row) => [row.matchId, row]))];
  }));
  await writeStore(refreshed);
  return { updated };
}

function withResults(predictions: DailyPrediction[]) {
  const matches = new Map(getWorldCup2026Matches().map((match) => [match.id, match]));
  return predictions.map((prediction) => {
    const match = matches.get(prediction.matchId);
    if (!match || match.homeScore === undefined || match.awayScore === undefined || prediction.predictedHomeScore === undefined || prediction.predictedAwayScore === undefined) {
      return { ...prediction, resultStatus: '未结算' as const };
    }
    const correct = prediction.predictedHomeScore === match.homeScore && prediction.predictedAwayScore === match.awayScore;
    return {
      ...prediction,
      actualHomeScore: match.homeScore,
      actualAwayScore: match.awayScore,
      resultStatus: correct ? '正确' as const : '错误' as const,
    };
  });
}
