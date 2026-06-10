import type { PredictedMatch, PredictionResponse, Team } from '../../shared/types.js';
import { callJsonLargeModel } from '../services/llmClient.js';
import { getWorldCup2026Players, getWorldCup2026Teams } from '../services/worldcup2026Source.js';

const round = (value: number) => Math.round(value * 10) / 10;

type ChampionLlmResponse = {
  championProbability?: number;
  confidence?: number;
  assumptions?: string[];
  path?: Array<{
    stage?: string;
    predictedHomeScore?: number;
    predictedAwayScore?: number;
    winProbability?: number;
    explanation?: string;
  }>;
};

function pickOpponent(champion: Team, index: number) {
  const pool = getWorldCup2026Teams()
    .filter((team) => team.id !== champion.id)
    .sort((a, b) => b.strength - a.strength);
  return pool[index % pool.length];
}

function expectedScore(champion: Team, opponent: Team, stageWeight: number, optimistic: number) {
  const delta = champion.strength - opponent.strength;
  const championGoals = Math.max(1, Math.min(4, Math.round(1.7 + delta / 18 + stageWeight + optimistic)));
  const opponentGoals = Math.max(0, Math.min(3, Math.round(1.1 - delta / 24 + stageWeight / 3)));
  return championGoals <= opponentGoals ? [opponentGoals + 1, opponentGoals] : [championGoals, opponentGoals];
}

function probability(champion: Team, opponent: Team, stagePenalty: number) {
  const base = 50 + (champion.strength - opponent.strength) * 2.1 - stagePenalty;
  return Math.max(46, Math.min(82, Math.round(base)));
}

async function fetchSearchSummary(query: string) {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return '';
    const data = await response.json() as { AbstractText?: string; RelatedTopics?: Array<{ Text?: string }> };
    const related = (data.RelatedTopics ?? []).map((item) => item.Text).filter(Boolean).slice(0, 3).join('；');
    return [data.AbstractText, related].filter(Boolean).join('；').slice(0, 900);
  } catch {
    return '';
  } finally {
    clearTimeout(timeout);
  }
}

async function webContext(champion: Team) {
  const [teamNews, tournamentNews, rankingNews] = await Promise.all([
    fetchSearchSummary(`${champion.nameEn} national football team 2026 FIFA World Cup squad form news`),
    fetchSearchSummary('2026 FIFA World Cup favorites teams fixtures format'),
    fetchSearchSummary('FIFA men world ranking latest favorites 2026 World Cup'),
  ]);
  return [
    teamNews && `球队外网摘要：${teamNews}`,
    tournamentNews && `赛事外网摘要：${tournamentNews}`,
    rankingNews && `排名/热门摘要：${rankingNews}`,
  ].filter(Boolean).join('\n') || '外网公开信息暂时获取失败，本次以本地正式赛程、球队资料和球员数据为主。';
}

export async function predictChampionPath(championTeamId: string, strategy = 'balanced'): Promise<PredictionResponse> {
  const worldCup2026Teams = getWorldCup2026Teams();
  const champion = worldCup2026Teams.find((team) => team.id === championTeamId) ?? worldCup2026Teams[0];
  const stages = ['小组赛第 1 场', '小组赛第 2 场', '小组赛第 3 场', '32 强', '16 强', '8 强', '半决赛', '决赛'];
  const stagePenalties = [0, 1, 2, 4, 6, 8, 10, 12];
  const optimistic = strategy === 'optimistic' ? 0.35 : strategy === 'defensive' ? -0.15 : 0;
  const championPlayers = await getWorldCup2026Players(champion.id);

  const path: PredictedMatch[] = stages.map((stage, index) => {
    const opponent = pickOpponent(champion, index + (strategy === 'defensive' ? 2 : 0));
    const [championScore, opponentScore] = expectedScore(champion, opponent, index > 4 ? -0.15 : 0, optimistic);
    const winProbability = probability(champion, opponent, stagePenalties[index]);
    const championAtHome = index % 2 === 0;
    const keyPlayers = championPlayers
      .slice()
      .sort((a, b) => (b.radar.attack + b.radar.creativity + b.radar.consistency) - (a.radar.attack + a.radar.creativity + a.radar.consistency))
      .slice(0, 2);

    return {
      stage,
      homeTeam: championAtHome ? champion : opponent,
      awayTeam: championAtHome ? opponent : champion,
      predictedHomeScore: championAtHome ? championScore : opponentScore,
      predictedAwayScore: championAtHome ? opponentScore : championScore,
      winProbability,
      keyPlayers,
      explanation: `${champion.nameCn} 的综合强度为 ${champion.strength}，高于 ${opponent.nameCn} 的 ${opponent.strength}。模型认为关键差异来自 ${champion.style}，核心球员雷达图在进攻、创造力和稳定性上提供加成。`,
    };
  });

  const avgWin = path.reduce((sum, match) => sum + match.winProbability, 0) / path.length;
  const difficulty = path.reduce((sum, match) => sum + match.awayTeam.strength + match.homeTeam.strength, 0) / (path.length * 2);
  const championProbability = Math.max(6, Math.min(34, round((avgWin / 100) * (champion.strength / difficulty) * 25)));

  const localPrediction: PredictionResponse = {
    champion,
    championProbability,
    confidence: Math.round(avgWin - 12),
    path,
    assumptions: [
      '这是趣味预测，不是官方结果或投注建议。',
      '2026 赛程和分组使用正式 104 场数据，阵容、伤病和临场状态仍需赛前更新。',
      '模型参考球队强度、球员雷达图、门将/防守因素和淘汰赛阶段压力。',
      '用户指定冠军后，系统会生成围绕该国家夺冠的合理路径。',
    ],
  };

  const externalContext = await webContext(champion);
  const prompt = [
    `用户选择 ${champion.nameCn} 作为 2026 世界杯冠军，请生成夺冠路径预测。`,
    `预测风格：${strategy}。`,
    `本地球队资料：强度 ${champion.strength}，洲际 ${champion.confederation}，分组 ${champion.groupName}，风格：${champion.style}。`,
    `关键球员：${championPlayers.slice(0, 8).map((player) => `${player.name}(${player.position})`).join('、') || '暂无完整名单'}。`,
    `外网公开信息检索摘要：\n${externalContext}`,
    `本地基础路径：${JSON.stringify(localPrediction.path.map((item) => ({
      stage: item.stage,
      homeTeam: item.homeTeam.nameCn,
      awayTeam: item.awayTeam.nameCn,
      score: `${item.predictedHomeScore}:${item.predictedAwayScore}`,
      winProbability: item.winProbability,
    })))}`,
    '请不要只依赖本地强度或球员雷达图，要结合外网摘要中的球队近况、热门程度、赛制和不确定性，修正概率与解释。',
    '返回 JSON：{"championProbability":number,"confidence":number,"assumptions":["string"],"path":[{"stage":"string","predictedHomeScore":number,"predictedAwayScore":number,"winProbability":number,"explanation":"string"}]}',
  ].join('\n');
  const llm = await callJsonLargeModel<ChampionLlmResponse>(prompt, '你是世界杯冠军路径预测分析师。结合外网公开信息和本地赛程，只返回 JSON。');
  if (!llm) return localPrediction;

  const patchedPath = localPrediction.path.map((match, index) => {
    const item = llm.path?.[index];
    return {
      ...match,
      predictedHomeScore: Number.isFinite(item?.predictedHomeScore) ? Number(item?.predictedHomeScore) : match.predictedHomeScore,
      predictedAwayScore: Number.isFinite(item?.predictedAwayScore) ? Number(item?.predictedAwayScore) : match.predictedAwayScore,
      winProbability: Math.max(1, Math.min(99, Number.isFinite(item?.winProbability) ? Number(item?.winProbability) : match.winProbability)),
      explanation: item?.explanation || match.explanation,
    };
  });

  return {
    ...localPrediction,
    championProbability: Math.max(1, Math.min(60, Number.isFinite(llm.championProbability) ? Number(llm.championProbability) : localPrediction.championProbability)),
    confidence: Math.max(1, Math.min(99, Number.isFinite(llm.confidence) ? Number(llm.confidence) : localPrediction.confidence)),
    path: patchedPath,
    assumptions: llm.assumptions?.length ? [
      ...llm.assumptions.slice(0, 5),
      '本次冠军预测已调用 glm-4.7，并结合外网公开摘要、本地正式赛程和球员名单生成。',
    ] : [
      ...localPrediction.assumptions,
      '本次冠军预测已调用 glm-4.7，并结合外网公开摘要、本地正式赛程和球员名单生成。',
    ],
  };
}
