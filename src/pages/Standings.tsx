import { useEffect, useMemo, useState } from 'react';
import { GlassCard } from '@/components/GlassCard';
import { api } from '@/lib/api';
import { resolveTeamName } from '@/lib/matchLabels';
import type { Match, Team, WorldCup2026Standings } from '../../shared/types';

const groupNames = 'ABCDEFGHIJKL'.split('');
const knockoutSections = ['32 强', '16 强', '1/4 决赛', '半决赛', '三四名决赛', '决赛'];

function scoreText(match: Match) {
  if (match.homeScore === undefined || match.awayScore === undefined) return '未进行';
  return `${match.homeScore} - ${match.awayScore}`;
}

function matchNumber(match: Match) {
  return Number(match.id.replace('2026-match-', ''));
}

function shortTime(value: string) {
  const [, month, day, hour, minute] = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(value) ?? [];
  return month ? `${month}/${day} ${hour}:${minute}` : value;
}

const bracketRowHeight = 148;
const bracketRowGap = 20;
const bracketRowUnit = bracketRowHeight + bracketRowGap;
const finalHubLineStart = bracketRowUnit * 2 + bracketRowHeight / 2;
const finalHubLineEnd = bracketRowUnit * 5 + bracketRowHeight / 2;
const finalHubCrossTop = (finalHubLineStart + finalHubLineEnd) / 2;

function BracketMatch({ match, teams, compact = false }: { match?: Match; teams: Team[]; compact?: boolean }) {
  if (!match) {
    return <div className="h-full min-h-[104px] w-full rounded-2xl border border-dashed border-[#2D7D32]/25 bg-white/35" />;
  }

  return (
    <div className={`relative w-full rounded-2xl border border-[#2D7D32]/20 bg-white/85 p-3 shadow-sm ${compact ? 'min-h-[104px]' : 'min-h-[104px]'}`}>
      <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-bold text-[#333934]/55">
        <span>M{matchNumber(match)}</span>
        <span>{shortTime(match.kickoffBeijing)}</span>
      </div>
      <div className="space-y-1.5 text-xs font-black">
        <div className={`rounded-lg px-2 py-1 ${match.winnerTeamId === match.homeTeamId ? 'bg-[#58B95F]/20 text-[#2D7D32]' : 'bg-[#F4F8EE]'}`}>
          {resolveTeamName(match.homeTeamId, teams)}
        </div>
        <div className={`rounded-lg px-2 py-1 ${match.winnerTeamId === match.awayTeamId ? 'bg-[#58B95F]/20 text-[#2D7D32]' : 'bg-[#F4F8EE]'}`}>
          {resolveTeamName(match.awayTeamId, teams)}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-bold text-[#333934]/60">
        <span>{scoreText(match)}</span>
        <span className="text-[#E87C25]">{match.winnerTeamId ? '已晋级' : '待确认'}</span>
      </div>
    </div>
  );
}

function matchByNumber(matches: Match[], number: number) {
  return matches.find((match) => matchNumber(match) === number);
}

function BracketLane({ match, teams, side, rowStart, rowSpan = 1, showConnector = true }: { match?: Match; teams: Team[]; side: 'left' | 'right'; rowStart: number; rowSpan?: number; showConnector?: boolean }) {
  return (
    <div className="relative z-10 flex h-full items-center" style={{ gridRow: `${rowStart} / span ${rowSpan}` }}>
      <BracketMatch match={match} teams={teams} />
      {showConnector && (
        <span className={`absolute top-1/2 h-px w-5 bg-[#2D7D32]/35 ${side === 'left' ? '-right-5' : '-left-5'}`} />
      )}
    </div>
  );
}

function GroupBrace({ side, rows, label }: { side: 'left' | 'right'; rows: number; label?: string }) {
  const isLeft = side === 'left';
  return (
    <div
      className={`pointer-events-none absolute top-0 z-0 ${isLeft ? '-right-5' : '-left-5'}`}
      style={{ height: `${rows * bracketRowUnit - bracketRowGap}px`, width: 20 }}
      aria-hidden="true"
    >
      <span className={`absolute top-14 bottom-14 ${isLeft ? 'right-1 border-r-2' : 'left-1 border-l-2'} border-[#2D7D32]/35`} />
      <span className={`absolute top-14 h-px w-4 bg-[#2D7D32]/35 ${isLeft ? 'right-1' : 'left-1'}`} />
      <span className={`absolute bottom-14 h-px w-4 bg-[#2D7D32]/35 ${isLeft ? 'right-1' : 'left-1'}`} />
      <span className={`absolute top-1/2 h-px w-5 -translate-y-1/2 bg-[#2D7D32]/45 ${isLeft ? 'right-0 translate-x-full' : 'left-0 -translate-x-full'}`} />
      {label && (
        <span className={`absolute top-1/2 -translate-y-1/2 rounded-full bg-[#F4F8EE] px-1.5 py-0.5 text-[10px] font-black text-[#2D7D32]/65 ${isLeft ? 'right-6' : 'left-6'}`}>
          {label}
        </span>
      )}
    </div>
  );
}

function BracketGridColumn({ title, matches, teams, side, rowSpan, braceGroups }: { title: string; matches: Array<Match | undefined>; teams: Team[]; side: 'left' | 'right'; rowSpan: number; braceGroups?: Array<{ start: number; rows: number; label?: string }> }) {
  return (
    <div className="min-w-[156px]">
      <h3 className="mb-4 text-center text-xs font-black uppercase tracking-[0.18em] text-[#2D7D32]">{title}</h3>
      <div className="relative grid gap-y-5" style={{ gridTemplateRows: `repeat(8, ${bracketRowHeight}px)` }}>
        {braceGroups?.map((group) => (
          <div key={`${group.start}-${group.rows}`} className="absolute" style={{ top: `${(group.start - 1) * bracketRowUnit}px`, height: `${group.rows * bracketRowUnit - bracketRowGap}px`, left: 0, right: 0 }}>
            <GroupBrace side={side} rows={group.rows} label={group.label} />
          </div>
        ))}
        {matches.map((match, index) => (
          <BracketLane key={match?.id ?? `${title}-${index}`} match={match} teams={teams} side={side} rowStart={index * rowSpan + 1} rowSpan={rowSpan} />
        ))}
      </div>
    </div>
  );
}

function FinalHub({ final, thirdPlace, teams }: { final?: Match; thirdPlace?: Match; teams: Team[] }) {
  return (
    <div className="min-w-[280px]">
      <h3 className="mb-4 text-center text-xs font-black uppercase tracking-[0.18em] text-[#E87C25]">Final hub</h3>
      <div className="relative grid gap-y-5" style={{ gridTemplateRows: `repeat(8, ${bracketRowHeight}px)` }}>
        <div className="relative z-10 self-center rounded-3xl border-2 border-[#E87C25]/35 bg-white/90 p-4 shadow-md shadow-[#E87C25]/10" style={{ gridRow: '2 / span 2' }}>
          <p className="mb-3 text-center text-sm font-black text-[#E87C25]">决赛 M104</p>
          <BracketMatch match={final} teams={teams} compact />
        </div>
        <div className="relative z-10 self-center rounded-3xl border border-[#2D7D32]/20 bg-white/75 p-4" style={{ gridRow: '6 / span 2' }}>
          <p className="mb-3 text-center text-sm font-black text-[#2D7D32]">三四名决赛 M103</p>
          <BracketMatch match={thirdPlace} teams={teams} compact />
        </div>
        <span className="absolute left-1/2 -translate-x-1/2 border-l-2 border-[#2D7D32]/30" style={{ top: finalHubLineStart, height: finalHubLineEnd - finalHubLineStart }} />
        <span className="absolute left-[20%] right-[20%] border-t-2 border-[#2D7D32]/25" style={{ top: finalHubCrossTop }} />
      </div>
    </div>
  );
}

export default function Standings() {
  const [standings, setStandings] = useState<WorldCup2026Standings | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);

  useEffect(() => {
    Promise.all([api.worldCup2026Standings(), api.teams(2026)]).then(([standingData, teamData]) => {
      setStandings(standingData);
      setTeams(teamData);
    });
  }, []);

  const knockoutByStage = useMemo(() => {
    const items = standings?.knockout ?? [];
    return Object.fromEntries(knockoutSections.map((stage) => [stage, items.filter((match) => match.stage === stage)]));
  }, [standings]);

  const bracket = useMemo(() => {
    const byStage = (stage: string) => (knockoutByStage[stage] ?? []).slice().sort((a, b) => matchNumber(a) - matchNumber(b));
    const round32 = byStage('32 强');
    const round16 = byStage('16 强');
    const quarter = byStage('1/4 决赛');
    const semi = byStage('半决赛');
    return {
      left32: [74, 77, 73, 75, 83, 84, 81, 82].map((number) => matchByNumber(round32, number)),
      left16: [89, 90, 93, 94].map((number) => matchByNumber(round16, number)),
      leftQuarter: [97, 98].map((number) => matchByNumber(quarter, number)),
      leftSemi: [101].map((number) => matchByNumber(semi, number)),
      final: byStage('决赛')[0],
      thirdPlace: byStage('三四名决赛')[0],
      rightSemi: [102].map((number) => matchByNumber(semi, number)),
      rightQuarter: [99, 100].map((number) => matchByNumber(quarter, number)),
      right16: [91, 92, 95, 96].map((number) => matchByNumber(round16, number)),
      right32: [76, 78, 79, 80, 86, 88, 85, 87].map((number) => matchByNumber(round32, number)),
    };
  }, [knockoutByStage]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.4em] text-[#2D7D32]">Standings & bracket</p>
          <h1 className="mt-3 text-4xl font-black">2026 比赛排名</h1>
          <p className="mt-3 max-w-3xl text-[#333934]/80">
            小组积分根据本地 2026 赛程和已保存赛果计算，赛果每日 06:00 参考 FIFA 官方数据刷新；淘汰赛路径会随晋级席位解析自动更新。
          </p>
        </div>
        {standings && (
          <a href={standings.sourceUrl} target="_blank" rel="noreferrer" className="rounded-full bg-[#E87C25] px-5 py-3 text-sm font-black text-white shadow-md shadow-[#E87C25]/20">
            FIFA 官方积分页
          </a>
        )}
      </div>

      <section className="grid gap-5 xl:grid-cols-2">
        {groupNames.map((groupName) => (
          <GlassCard key={groupName} className="overflow-hidden p-0">
            <div className="flex items-center justify-between bg-[#2D7D32] px-5 py-4 text-white">
              <h2 className="text-xl font-black">{groupName} 组积分</h2>
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-black">前 2 名 + 最好第 3 名晋级</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="bg-[#F4F8EE] text-[#333934]/70">
                  <tr>
                    <th className="px-4 py-3">排名</th>
                    <th className="px-4 py-3">国家</th>
                    <th className="px-4 py-3">赛</th>
                    <th className="px-4 py-3">胜</th>
                    <th className="px-4 py-3">平</th>
                    <th className="px-4 py-3">负</th>
                    <th className="px-4 py-3">进/失</th>
                    <th className="px-4 py-3">净胜</th>
                    <th className="px-4 py-3">积分</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2D7D32]/10 bg-white/70">
                  {(standings?.groups[groupName] ?? []).map((row, index) => (
                    <tr key={row.teamId} className={index < 2 ? 'bg-[#58B95F]/10' : index === 2 ? 'bg-[#E87C25]/10' : ''}>
                      <td className="px-4 py-3 font-black text-[#2D7D32]">{index + 1}</td>
                      <td className="px-4 py-3 font-bold">{resolveTeamName(row.teamId, teams)}</td>
                      <td className="px-4 py-3">{row.played}</td>
                      <td className="px-4 py-3">{row.wins}</td>
                      <td className="px-4 py-3">{row.draws}</td>
                      <td className="px-4 py-3">{row.losses}</td>
                      <td className="px-4 py-3">{row.goalsFor}/{row.goalsAgainst}</td>
                      <td className="px-4 py-3">{row.goalDiff}</td>
                      <td className="px-4 py-3 text-lg font-black text-[#E87C25]">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        ))}
      </section>

      <GlassCard className="overflow-hidden">
        <div>
          <p className="text-sm uppercase tracking-[0.4em] text-[#2D7D32]">Knockout map</p>
          <h2 className="mt-2 text-3xl font-black">淘汰赛路径</h2>
          <p className="mt-2 text-sm text-[#333934]/70">参考 FIFA bracket 形式展示，赛果和晋级队伍会随每日 06:00 官方数据刷新后自动更新。</p>
        </div>

        <div className="mt-6 overflow-x-auto rounded-3xl border border-white/80 bg-[#F4F8EE]/80 p-5">
          <div className="grid min-w-[1760px] grid-cols-[1.25fr_1fr_.9fr_.85fr_1.15fr_.85fr_.9fr_1fr_1.25fr] items-start gap-8">
            <BracketGridColumn
              title="32强"
              matches={bracket.left32}
              teams={teams}
              side="left"
              rowSpan={1}
              braceGroups={[
                { start: 1, rows: 2, label: 'W74/W77' },
                { start: 3, rows: 2, label: 'W73/W75' },
                { start: 5, rows: 2, label: 'W83/W84' },
                { start: 7, rows: 2, label: 'W81/W82' },
              ]}
            />
            <BracketGridColumn
              title="16强"
              matches={bracket.left16}
              teams={teams}
              side="left"
              rowSpan={2}
              braceGroups={[
                { start: 1, rows: 4, label: 'W89/W90' },
                { start: 5, rows: 4, label: 'W93/W94' },
              ]}
            />
            <BracketGridColumn
              title="1/4 决赛"
              matches={bracket.leftQuarter}
              teams={teams}
              side="left"
              rowSpan={4}
              braceGroups={[{ start: 1, rows: 8, label: 'W97/W98' }]}
            />
            <BracketGridColumn title="半决赛" matches={bracket.leftSemi} teams={teams} side="left" rowSpan={8} />
            <FinalHub final={bracket.final} thirdPlace={bracket.thirdPlace} teams={teams} />
            <BracketGridColumn title="半决赛" matches={bracket.rightSemi} teams={teams} side="right" rowSpan={8} />
            <BracketGridColumn
              title="1/4 决赛"
              matches={bracket.rightQuarter}
              teams={teams}
              side="right"
              rowSpan={4}
              braceGroups={[{ start: 1, rows: 8, label: 'W99/W100' }]}
            />
            <BracketGridColumn
              title="16强"
              matches={bracket.right16}
              teams={teams}
              side="right"
              rowSpan={2}
              braceGroups={[
                { start: 1, rows: 4, label: 'W91/W92' },
                { start: 5, rows: 4, label: 'W95/W96' },
              ]}
            />
            <BracketGridColumn
              title="32强"
              matches={bracket.right32}
              teams={teams}
              side="right"
              rowSpan={1}
              braceGroups={[
                { start: 1, rows: 2, label: 'W76/W78' },
                { start: 3, rows: 2, label: 'W79/W80' },
                { start: 5, rows: 2, label: 'W86/W88' },
                { start: 7, rows: 2, label: 'W85/W87' },
              ]}
            />
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
