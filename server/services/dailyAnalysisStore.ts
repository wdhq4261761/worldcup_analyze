import type { ScorePredictionAnalysis } from '../../shared/types.js';
import * as repo from '../db/repo.js';

export const DAILY_ANALYSIS_LIMIT = 20;

function beijingDate() {
  const value = new Date(Date.now() + 8 * 60 * 60 * 1000);
  return value.toISOString().slice(0, 10);
}

export async function listDailyPredictionAnalyses(userId: string) {
  const analyses = await repo.listDailyAnalyses(userId);
  return analyses.sort((a, b) => a.matchId.localeCompare(b.matchId));
}

export async function saveDailyPredictionAnalysis(userId: string, input: ScorePredictionAnalysis) {
  const analysis = {
    ...input,
    updatedAt: new Date().toISOString(),
  };
  await repo.saveDailyAnalysis(userId, input.matchId, analysis);
  return analysis;
}

export async function getDailyAnalysisUsage(userId: string) {
  const date = beijingDate();
  const usage = await repo.getAnalysisUsage(userId, date);
  return {
    date,
    used: usage.used,
    limit: DAILY_ANALYSIS_LIMIT,
    remaining: Math.max(0, DAILY_ANALYSIS_LIMIT - usage.used),
  };
}

export async function consumeDailyAnalysisUsage(userId: string) {
  const date = beijingDate();
  const usage = await repo.incrementAnalysisUsage(userId, date);
  return {
    date,
    used: usage.used,
    limit: DAILY_ANALYSIS_LIMIT,
    remaining: Math.max(0, DAILY_ANALYSIS_LIMIT - usage.used),
  };
}
