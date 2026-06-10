import type { Match, Player, ScoreAlternative, ScorePredictionAnalysis, Team } from '../../shared/types.js';
import { getBaidu2022Teams } from './baidu2022Source.js';
import { callJsonLargeModel } from './llmClient.js';
import { worldCup2022Matches as historicalMatches } from './worldcup2022Matches.js';
import { getWorldCup2026Matches, getWorldCup2026Players, getWorldCup2026Teams } from './worldcup2026Source.js';

const topPlayers = (players: Player[]) => players
  .slice()
  .sort((a, b) => (b.radar.attack + b.radar.creativity + b.radar.consistency) - (a.radar.attack + a.radar.creativity + a.radar.consistency))
  .slice(0, 3);

const translateSlot = (id: string) => {
  if (!id.startsWith('slot:')) return id;
  return id
    .slice(5)
    .replace(/^1st Group ([A-L])$/, '$1组第1名')
    .replace(/^2nd Group ([A-L])$/, '$1组第2名')
    .replace(/^Best 3rd \(([^)]+)\)$/, (_match, groups: string) => `${groups.replace(/\//g, '/')}组成绩最好的第3名`)
    .replace(/^Winner M(\d+)$/, '第$1场胜者')
    .replace(/^Loser M(\d+)$/, '第$1场负者');
};

const formatScore = (item: ScoreAlternative) => `${item.homeScore}:${item.awayScore}`;

function scoreShape(homeScore: number, awayScore: number) {
  const total = homeScore + awayScore;
  const diff = Math.abs(homeScore - awayScore);
  if (total >= 5 && diff >= 3) return '大比分碾压';
  if (total >= 5) return '高比分对攻';
  if (total >= 3) return '中等开放';
  return '低比分胶着';
}

function relation(home: Team, away: Team) {
  const delta = home.strength - away.strength;
  if (Math.abs(delta) >= 10) return delta > 0 ? '主队强弱优势明显' : '客队强弱优势明显';
  if (Math.abs(delta) >= 5) return delta > 0 ? '主队略占优势' : '客队略占优势';
  return '双方实力接近';
}

function strengthWinner(home: Team, away: Team) {
  if (Math.abs(home.strength - away.strength) < 5) return undefined;
  return home.strength > away.strength ? 'home' : 'away';
}

function predictedWinner(homeScore: number, awayScore: number) {
  if (homeScore === awayScore) return 'draw';
  return homeScore > awayScore ? 'home' : 'away';
}

function buildAlternatives(homeScore: number, awayScore: number, home: Team, away: Team): ScoreAlternative[] {
  const direction = predictedWinner(homeScore, awayScore);
  const stronger = strengthWinner(home, away);
  const preferred = direction === 'draw' ? stronger : direction;

  if (preferred === 'home') {
    return [
      { homeScore: 2, awayScore: 0, label: '更稳妥', reason: `${home.nameCn}占优时，2:0 比大比分更贴近世界杯常见强队赢球脚本。` },
      { homeScore: 2, awayScore: 1, label: '保留波动', reason: `保留${away.nameCn}进球可能，同时降低总进球风险。` },
      { homeScore: 3, awayScore: 1, label: '偏进取', reason: `如果比赛较早打开，3:1 是比 4 球以上分差更可讨论的进取选项。` },
    ];
  }
  if (preferred === 'away') {
    return [
      { homeScore: 0, awayScore: 2, label: '更稳妥', reason: `${away.nameCn}占优时，0:2 比极端大胜更稳。` },
      { homeScore: 1, awayScore: 2, label: '保留波动', reason: `保留${home.nameCn}主场或反击进球的空间。` },
      { homeScore: 1, awayScore: 3, label: '偏进取', reason: `若${away.nameCn}锋线效率很高，1:3 可以作为激进备选。` },
    ];
  }
  return [
    { homeScore: 1, awayScore: 1, label: '更稳妥', reason: '双方接近时，1:1 是世界杯小组赛最稳的平局脚本之一。' },
    { homeScore: 0, awayScore: 0, label: '更保守', reason: '如果双方开局谨慎，低比分胶着更合理。' },
    { homeScore: 2, awayScore: 2, label: '偏进取', reason: '如果比赛节奏很开放，2:2 可讨论，但风险高于 1:1。' },
  ];
}

function localRecommendedScore(home: Team, away: Team, isKnockout: boolean) {
  const delta = home.strength - away.strength;
  if (delta >= 10) return { homeScore: 2, awayScore: isKnockout ? 0 : 1, confidence: 72 };
  if (delta >= 5) return { homeScore: 2, awayScore: 1, confidence: 66 };
  if (delta <= -10) return { homeScore: isKnockout ? 0 : 1, awayScore: 2, confidence: 72 };
  if (delta <= -5) return { homeScore: 1, awayScore: 2, confidence: 66 };
  if (isKnockout) return { homeScore: 1, awayScore: 1, confidence: 58 };
  return { homeScore: 1, awayScore: 1, confidence: 60 };
}

function historicalContext(home: Team, away: Team) {
  const teams2022 = getBaidu2022Teams();
  const home2022 = teams2022.find((team) => team.nameCn === home.nameCn);
  const away2022 = teams2022.find((team) => team.nameCn === away.nameCn);
  const notes = [
    home2022 ? `${home.nameCn}参加过 2022 世界杯，历史样本可辅助判断。` : `${home.nameCn}缺少本项目内置的 2022 正赛样本。`,
    away2022 ? `${away.nameCn}参加过 2022 世界杯，历史样本可辅助判断。` : `${away.nameCn}缺少本项目内置的 2022 正赛样本。`,
  ];
  const relatedHistoricalMatches = historicalMatches.filter((match) => [home2022?.id, away2022?.id].some((id) => id && (match.homeTeamId === id || match.awayTeamId === id)));
  if (relatedHistoricalMatches.length) {
    notes.push(`本地历史库能匹配到 ${relatedHistoricalMatches.length} 场相关 2022 记录，强队淘汰赛样本整体更偏低到中比分。`);
  }
  return notes.join(' ');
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

async function webContext(home: Team, away: Team) {
  const [homeNews, awayNews, matchupNews] = await Promise.all([
    fetchSearchSummary(`${home.nameEn} national football team form squad injuries 2026 World Cup`),
    fetchSearchSummary(`${away.nameEn} national football team form squad injuries 2026 World Cup`),
    fetchSearchSummary(`${home.nameEn} vs ${away.nameEn} football head to head recent matches World Cup`),
  ]);
  return [
    homeNews && `${home.nameCn}外网摘要：${homeNews}`,
    awayNews && `${away.nameCn}外网摘要：${awayNews}`,
    matchupNews && `交锋/近期摘要：${matchupNews}`,
  ].filter(Boolean).join('\n') || '外网公开信息暂时获取失败，本次以本地正式赛程、球队资料、球员数据和 2022 历史样本为主。';
}

async function playerContext(home: Team, away: Team) {
  const homePlayers = await getWorldCup2026Players(home.id);
  const awayPlayers = await getWorldCup2026Players(away.id);
  const homeKey = topPlayers(homePlayers);
  const awayKey = topPlayers(awayPlayers);
  return {
    text: `${home.nameCn}已解析 ${homePlayers.length} 名球员，关键球员参考：${homeKey.map((player) => player.name).join('、') || '暂无'}；${away.nameCn}已解析 ${awayPlayers.length} 名球员，关键球员参考：${awayKey.map((player) => player.name).join('、') || '暂无'}。`,
    homeKey,
    awayKey,
  };
}

type LlmPrediction = {
  predictedHomeScore?: number;
  predictedAwayScore?: number;
  confidence?: number;
  verdict?: string;
  reasons?: string[];
  risks?: string[];
  recommendation?: string;
};

async function callLargeModel(prompt: string): Promise<LlmPrediction | undefined> {
  return callJsonLargeModel<LlmPrediction>(prompt);
}

export async function analyzeScorePrediction(matchId: string): Promise<ScorePredictionAnalysis> {
  const teams = getWorldCup2026Teams();
  const match = (await getWorldCup2026Matches()).find((item: Match) => item.id === matchId);
  if (!match) throw new Error('比赛不存在');
  if (match.homeTeamId.startsWith('slot:') || match.awayTeamId.startsWith('slot:')) {
    throw new Error('这场比赛的对阵国家尚未确认，等前序比赛结果更新后再开启智能预测');
  }

  const virtualTeam = (id: string): Team => ({
    id,
    year: 2026,
    nameCn: translateSlot(id),
    nameEn: translateSlot(id),
    confederation: 'TBD',
    groupName: match.stage,
    strength: 76,
    style: '淘汰赛席位未产生，分析仅基于比分形态和比赛阶段。',
    dataStatus: '完整',
  });
  const home = teams.find((team) => team.id === match.homeTeamId) ?? virtualTeam(match.homeTeamId);
  const away = teams.find((team) => team.id === match.awayTeamId) ?? virtualTeam(match.awayTeamId);

  const isKnockout = !match.stage.includes('小组赛');
  const localScore = localRecommendedScore(home, away, isKnockout);
  const [playerInfo, publicInfo] = await Promise.all([
    playerContext(home, away),
    webContext(home, away),
  ]);
  const prompt = [
    `请分析 2026 世界杯比赛：${home.nameCn} vs ${away.nameCn}。`,
    `阶段：${match.stage}，北京时间：${match.kickoffBeijing}。`,
    `实力：${home.nameCn} ${home.strength}，${away.nameCn} ${away.strength}。`,
    `风格：${home.nameCn}：${home.style}；${away.nameCn}：${away.style}。`,
    `球员：${playerInfo.text}`,
    `历史：${historicalContext(home, away)}`,
    `外网公开信息：${publicInfo}`,
    '请直接给出建议比分、置信度、两队情况分析、风险和投注/登记建议。',
    '返回 JSON：{"predictedHomeScore":number,"predictedAwayScore":number,"confidence":number,"verdict":"string","reasons":["string"],"risks":["string"],"recommendation":"string"}',
  ].join('\n');
  const llm = await callLargeModel(prompt);
  const homeScore = Number.isFinite(llm?.predictedHomeScore) ? Number(llm?.predictedHomeScore) : localScore.homeScore;
  const awayScore = Number.isFinite(llm?.predictedAwayScore) ? Number(llm?.predictedAwayScore) : localScore.awayScore;
  const confidence = Math.max(1, Math.min(99, Number.isFinite(llm?.confidence) ? Number(llm?.confidence) : localScore.confidence));
  const shape = scoreShape(homeScore, awayScore);
  const total = homeScore + awayScore;
  const diff = Math.abs(homeScore - awayScore);
  const rel = relation(home, away);
  const stronger = strengthWinner(home, away);
  const winner = predictedWinner(homeScore, awayScore);
  let score: 1 | 2 | 3 = 3;
  const risks: string[] = [];

  if (total >= 5) {
    score = 2;
    risks.push('总进球数偏高，需要早早进球、比赛被迫提速或防线失误来支撑。');
  }
  if (diff >= 4) {
    score = 1;
    risks.push('4 球以上分差属于极端脚本，除非强弱差非常明显或出现红牌/崩盘。');
  }
  if (stronger && winner !== 'draw' && stronger !== winner && diff >= 2) {
    score = 1;
    risks.push('预测方向与球队强弱关系冲突，并且分差不小，冷门前提较重。');
  } else if (stronger && winner !== 'draw' && stronger !== winner) {
    score = Math.min(score, 2) as 1 | 2 | 3;
    risks.push('存在爆冷方向，成立前提是弱队防守反击效率很高。');
  }
  if (rel === '双方实力接近' && diff >= 3) {
    score = 1;
    risks.push('双方实力接近时，不太支持 3 球以上分差。');
  }
  if (isKnockout && total >= 4) {
    score = Math.min(score, 2) as 1 | 2 | 3;
    risks.push('淘汰赛通常更谨慎，高总进球比分要下调置信度。');
  }
  if (llm?.risks?.length) risks.unshift(...llm.risks.slice(0, 3));
  if (!risks.length) risks.push('主要风险来自临场伤停、轮换、红牌和门将状态等赛前不确定因素。');

  const alternatives = buildAlternatives(homeScore, awayScore, home, away).filter((item) => formatScore(item) !== `${homeScore}:${awayScore}`).slice(0, 3);
  const verdict = llm?.verdict || (score === 3
    ? '这个比分整体站得住，和双方实力、比赛阶段以及常见世界杯比分形态基本一致。'
    : score === 2
      ? '这个比分有成立空间，但依赖特定比赛脚本，建议降低极端性。'
      : '这个比分偏离常见世界杯比赛分布，建议明显下修。');

  return {
    matchId,
    predictedHomeScore: homeScore,
    predictedAwayScore: awayScore,
    confidence,
    source: llm ? '大模型' : '本地模型',
    score,
    verdict,
    shape,
    reasons: (llm?.reasons?.length ? llm.reasons : [
      `比分形态属于“${shape}”，${match.stage.includes('小组赛') ? '小组赛容错较高，但仍要警惕过度开放。' : '淘汰赛/关键战通常更保守。'}`,
      `强弱关系判断为“${rel}”：${home.nameCn}强度 ${home.strength}，${away.nameCn}强度 ${away.strength}。`,
      `${home.nameCn}风格：${home.style}；${away.nameCn}风格：${away.style}。`,
      playerInfo.text,
    ]).slice(0, 5),
    risks,
    alternatives,
    recommendation: llm?.recommendation || `建议登记 ${home.nameCn} ${homeScore}:${awayScore} ${away.nameCn}；如果想保守，可从备选比分里选择“更稳妥”方案。`,
    context: {
      strength: `${home.nameCn} ${home.strength} vs ${away.nameCn} ${away.strength}，强度差 ${home.strength - away.strength}。`,
      history: historicalContext(home, away),
      players: playerInfo.text,
      publicInfo,
    },
  };
}
