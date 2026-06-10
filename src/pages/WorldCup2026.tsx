import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GlassCard } from '@/components/GlassCard';
import MatchTable from '@/components/MatchTable';
import { api } from '@/lib/api';
import type { Match, Team } from '../../shared/types';

type TeamLogoMap = Record<string, { logoUrl: string | null; flagUrl: string | null }>;

const scheduleMilestones = [
  { title: '揭幕战', date: '2026-06-12 北京时间', detail: '墨西哥 vs 南非，墨西哥城体育场开赛。' },
  { title: '小组赛', date: '2026-06-12 至 2026-06-28 北京时间', detail: '48 支球队分为 12 个小组，每组 4 队进行单循环。' },
  { title: '32强淘汰赛', date: '2026-06-29 至 2026-07-04 北京时间', detail: '小组前两名和成绩最好的 8 个小组第三晋级。' },
  { title: '16强至半决赛', date: '2026-07-05 至 2026-07-16 北京时间', detail: '单场淘汰，常规时间平局进入加时和点球。' },
  { title: '三四名与决赛', date: '2026-07-19 至 2026-07-20 北京时间', detail: '决赛在纽约/新泽西大都会人寿体育场进行。' },
];

const rules = [
  '参赛规模扩大到 48 队，共 104 场比赛。',
  '小组赛为 12 个小组，每组 4 队；胜 3 分、平 1 分、负 0 分。',
  '每组前 2 名直接晋级，另外 8 个成绩最好的小组第 3 名晋级 32 强。',
  '淘汰赛从 32 强开始，单场决胜；平局先踢加时赛，再通过点球大战决出胜者。',
  '同分排名通常先看净胜球、进球数、相互战绩、公平竞赛积分等，最终以 FIFA 官方规则为准。',
  '页面所有时间统一换算为中国北京时间，实际开球时间会随官方更新继续修订。',
];

const hostCities = [
  '美国：纽约/新泽西、洛杉矶、达拉斯、旧金山湾区、迈阿密、亚特兰大、西雅图、休斯敦、费城、堪萨斯城、波士顿',
  '加拿大：多伦多、温哥华',
  '墨西哥：墨西哥城、瓜达拉哈拉、蒙特雷',
];

const scheduleSections = [
  ...'ABCDEFGHIJKL'.split('').map((group) => ({ key: `小组赛 ${group} 组`, title: `${group} 组赛程` })),
  { key: '32 强', title: '32强淘汰赛' },
  { key: '16 强', title: '16强淘汰赛' },
  { key: '1/4 决赛', title: '1/4 决赛' },
  { key: '半决赛', title: '半决赛' },
  { key: '三四名决赛', title: '三四名决赛' },
  { key: '决赛', title: '决赛' },
];

export default function WorldCup2026() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [teamLogos, setTeamLogos] = useState<TeamLogoMap>({});

  useEffect(() => {
    Promise.all([api.teams(2026), api.matches(2026)]).then(([teamData, matchData]) => {
      setTeams(teamData);
      setMatches(matchData);
      api.teamLogos(2026).then(setTeamLogos).catch(() => {});
    });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm uppercase tracking-[0.4em] text-[#2D7D32]">2026 schedule</p>
        <h1 className="mt-3 text-4xl font-black">美加墨世界杯国家与北京时间赛程</h1>
        <p className="mt-3 max-w-3xl text-[#333934]/80">这里集中展示 2026 年世界杯赛程、赛制规则和举办城市。国家与球员详情可前往“国家、球员与雷达图”的 2026 标签查看。</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
        <GlassCard>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-[#2D7D32]">Format</p>
              <h2 className="mt-2 text-2xl font-black">2026 赛制规则</h2>
            </div>
            <span className="rounded-full bg-[#E87C25] px-4 py-2 text-sm font-black text-white">48 队 · 104 场</span>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {rules.map((rule) => (
              <div key={rule} className="rounded-2xl bg-white/65 p-4 text-sm leading-6 text-[#333934]">
                {rule}
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard>
          <p className="text-xs uppercase tracking-[0.3em] text-[#2D7D32]">Host cities</p>
          <h2 className="mt-2 text-2xl font-black">举办国家与城市</h2>
          <div className="mt-5 space-y-3">
            {hostCities.map((city) => (
              <div key={city} className="rounded-2xl bg-white/65 p-4 text-sm leading-6 text-[#333934]">
                {city}
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      <GlassCard>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#2D7D32]">Timeline</p>
            <h2 className="mt-2 text-2xl font-black">赛程阶段说明</h2>
          </div>
          <span className="rounded-full bg-white/75 px-4 py-2 text-sm text-[#333934]/80">北京时间展示</span>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {scheduleMilestones.map((item) => (
            <div key={item.title} className="rounded-3xl border border-white/80 bg-white/75 p-4">
              <p className="text-sm font-black text-[#E87C25]">{item.title}</p>
              <p className="mt-2 text-sm text-[#2D7D32]">{item.date}</p>
              <p className="mt-3 text-sm leading-6 text-[#333934]/80">{item.detail}</p>
            </div>
          ))}
        </div>
      </GlassCard>

      <GlassCard>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#2D7D32]">Matches</p>
            <h2 className="mt-2 text-2xl font-black">北京时间赛程表 · 104 场</h2>
          </div>
          <p className="max-w-xl text-sm text-[#333934]/65">已按小组和淘汰赛阶段分类展示，淘汰赛未产生球队的场次使用官方席位名称。</p>
        </div>
        <div className="space-y-5">
          {scheduleSections.map((section) => {
            const sectionMatches = matches.filter((match) => match.stage === section.key).sort((a, b) => a.kickoffBeijing.localeCompare(b.kickoffBeijing));
            if (!sectionMatches.length) return null;
            return (
              <div key={section.key}>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="whitespace-nowrap text-xl font-black text-[#E87C25]">{section.title}</h3>
                  <span className="rounded-full bg-white/75 px-3 py-1 text-sm text-[#333934]/80">{sectionMatches.length} 场</span>
                </div>
                <MatchTable matches={sectionMatches} teams={teams} showLogos={true} teamLogos={teamLogos} />
              </div>
            );
          })}
        </div>
      </GlassCard>

      <GlassCard className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-[#2D7D32]">Teams & players</p>
          <h2 className="mt-2 text-2xl font-black">查看 2026 国家与球员雷达图</h2>
          <p className="mt-2 text-sm text-[#333934]/65">球员名单、国家纵览和单球员雷达图已集中放在“国家、球员与雷达图”页面。</p>
        </div>
        <Link to="/teams?year=2026" className="rounded-full bg-[#E87C25] px-5 py-3 text-sm font-black text-white transition hover:bg-[#d96f1f]">
          前往球员标签
        </Link>
      </GlassCard>
    </div>
  );
}
