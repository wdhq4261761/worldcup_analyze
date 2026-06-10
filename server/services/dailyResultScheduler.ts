import { refreshDailyPredictionResults } from './dailyPredictionStore.js';
import { refreshWorldCup2026Players } from './worldcup2026Source.js';
import { refreshWorldCup2026Results } from './worldcup2026Results.js';
import { fetchFifaRankings } from './fifaRankingSource.js';

const beijingOffsetMs = 8 * 60 * 60 * 1000;

function nextBeijingSixOClockDelay() {
  const now = new Date();
  const beijingNow = new Date(now.getTime() + beijingOffsetMs);
  const next = new Date(beijingNow);
  next.setUTCHours(6, 0, 0, 0);
  if (next.getTime() <= beijingNow.getTime()) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next.getTime() - beijingNow.getTime();
}

export function startDailyResultScheduler() {
  const schedule = () => {
    const delay = nextBeijingSixOClockDelay();
    setTimeout(async () => {
      const result = await refreshWorldCup2026Results();
      const [players, predictions, rankings] = await Promise.all([
        refreshWorldCup2026Players(),
        refreshDailyPredictionResults(),
        fetchFifaRankings(true),
      ]);
      console.log(`[worldcup-2026] daily 06:00 refresh: ${result.records} result records, ${result.officialRecords} official result records, ${players.records} player records, ${players.incompleteTeams.length} incomplete teams, ${predictions.updated} settled predictions, ${rankings.rankings.length} FIFA rankings (${rankings.source})`);
      schedule();
    }, delay).unref();
  };

  schedule();
  console.log('[worldcup-2026] daily result and player refresh scheduled at 06:00 Beijing time');
}
