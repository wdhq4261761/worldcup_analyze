import type { DailyPrediction } from '../../shared/types.js';
import * as repo from '../db/repo.js';
import { getWorldCup2026Matches } from './worldcup2026Source.js';

export async function listDailyPredictions(userId: string) {
  const predictions = await repo.listDailyPredictions(userId);
  return (await withResults(predictions)).sort((a, b) => a.matchId.localeCompare(b.matchId));
}

export async function saveDailyPrediction(userId: string, input: Omit<DailyPrediction, 'updatedAt'>) {
  const prediction: DailyPrediction = {
    matchId: input.matchId,
    predictedHomeScore: input.predictedHomeScore,
    predictedAwayScore: input.predictedAwayScore,
    updatedAt: new Date().toISOString(),
  };

  await repo.saveDailyPrediction(userId, prediction);
  return prediction;
}

export async function listUserPredictionSummaries() {
  return repo.listAllUserPredictionCounts();
}

export async function listDailyPredictionsForAdmin(userId: string) {
  const predictions = await repo.listDailyPredictions(userId);
  const matches2026 = await getWorldCup2026Matches();
  const matches = new Map(matches2026.map((match) => [match.id, match]));
  return (await withResults(predictions))
    .map((prediction) => ({ ...prediction, match: matches.get(prediction.matchId)! }))
    .filter((item) => Boolean(item.match))
    .sort((a, b) => a.match.kickoffBeijing.localeCompare(b.match.kickoffBeijing));
}

export async function refreshDailyPredictionResults() {
  const userCounts = await repo.listAllUserPredictionCounts();
  let updated = 0;
  for (const userId of Object.keys(userCounts)) {
    const userPredictions = await repo.listDailyPredictions(userId);
    const withResult = await withResults(userPredictions);
    updated += withResult.filter((row) => row.resultStatus !== '未结算').length;
    for (const prediction of withResult) {
      await repo.saveDailyPrediction(userId, prediction);
    }
  }
  return { updated };
}

async function withResults(predictions: DailyPrediction[]) {
  const matches2026 = await getWorldCup2026Matches();
  const matches = new Map(matches2026.map((match) => [match.id, match]));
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
