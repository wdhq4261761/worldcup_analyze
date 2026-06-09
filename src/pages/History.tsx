import { useEffect, useState } from 'react';
import { GlassCard } from '@/components/GlassCard';
import MatchTable from '@/components/MatchTable';
import { api } from '@/lib/api';
import type { Match, Team } from '../../shared/types';

const scheduleSections = [
  { key: '决赛', title: '决赛' },
  { key: '三四名决赛', title: '三四名决赛' },
  { key: '半决赛', title: '半决赛' },
  { key: '1/4 决赛', title: '1/4 决赛' },
  { key: '16 强', title: '16 强淘汰赛' },
  ...'ABCDEFGH'.split('').map((group) => ({ key: `小组赛 ${group} 组`, title: `${group} 组赛程` })),
];

export default function History() {
  const [year, setYear] = useState(2022);
  const [matches, setMatches] = useState<Match[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);

  useEffect(() => {
    Promise.all([api.matches(year), api.teams(year)]).then(([matchData, teamData]) => {
      setMatches(matchData);
      setTeams(teamData);
    });
  }, [year]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.4em] text-[#2D7D32]">Historical archive</p>
          <h1 className="mt-3 text-4xl font-black">历届世界杯比赛</h1>
          <p className="mt-3 max-w-3xl text-[#333934]/80">已将 2018、2022 两届世界杯完整赛程比分整理为本地历史数据，按小组和淘汰赛阶段展示，数据参考 FIFA 官方历史赛果。</p>
        </div>
        <div className="rounded-full border border-white/80 bg-white/65 p-1">
          {[2022, 2018].map((item) => (
            <button key={item} onClick={() => setYear(item)} className={`rounded-full px-5 py-2 font-bold ${year === item ? 'bg-[#E87C25] text-white' : 'text-[#333934]/80'}`}>{item}</button>
          ))}
        </div>
      </div>
      <GlassCard>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#2D7D32]">Matches</p>
            <h2 className="mt-2 text-2xl font-black">{year} 完整赛程 · 按阶段分类</h2>
          </div>
          <span className="rounded-full bg-white/75 px-4 py-2 text-sm text-[#333934]/80">{matches.length} 场</span>
        </div>
        <div className="space-y-5">
          {scheduleSections.map((section) => {
            const sectionMatches = matches.filter((match) => match.stage === section.key).sort((a, b) => a.kickoffBeijing.localeCompare(b.kickoffBeijing));
            if (!sectionMatches.length) return null;
            return (
              <div key={section.key}>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="text-xl font-black text-[#E87C25]">{section.title}</h3>
                  <span className="rounded-full bg-white/75 px-3 py-1 text-sm text-[#333934]/80">{sectionMatches.length} 场</span>
                </div>
                <MatchTable matches={sectionMatches} teams={teams} />
              </div>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
}
