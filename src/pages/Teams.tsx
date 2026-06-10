import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GlassCard } from '@/components/GlassCard';
import TeamPanel from '@/components/TeamPanel';
import { api, type BaiduSourceStatus, type WorldCup2026SourceStatus } from '@/lib/api';
import type { Player, Team } from '../../shared/types';

const yearTabs = [
  { year: 2026, label: '2026 美加墨', hint: '每日更新球员' },
  { year: 2022, label: '2022 卡塔尔', hint: 'FIFA 官方缓存' },
];

type TeamLogoMap = Record<string, { logoUrl: string; flagUrl: string }>;

export default function Teams() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialYear = searchParams.get('year') === '2022' ? 2022 : 2026;
  const [year, setYear] = useState(initialYear);
  const [teams, setTeams] = useState<Team[]>([]);
  const [selected, setSelected] = useState('');
  const [players, setPlayers] = useState<Player[]>([]);
  const [sourceStatus, setSourceStatus] = useState<BaiduSourceStatus | WorldCup2026SourceStatus | null>(null);
  const [teamLogos, setTeamLogos] = useState<TeamLogoMap>({});

  useEffect(() => {
    api.teams(year).then((items) => {
      const sortedItems = year === 2026
        ? items.slice().sort((a, b) => (a.fifaRank ?? Number.MAX_SAFE_INTEGER) - (b.fifaRank ?? Number.MAX_SAFE_INTEGER) || a.nameCn.localeCompare(b.nameCn, 'zh-Hans-CN'))
        : items;
      setTeams(sortedItems);
      setSelected(sortedItems[0]?.id ?? '');
    });
    if (year === 2022) {
      api.baidu2022Source().then(setSourceStatus);
    } else if (year === 2026) {
      api.worldCup2026Source().then(setSourceStatus);
    } else {
      setSourceStatus(null);
    }
  }, [year]);

  useEffect(() => {
    setSearchParams({ year: String(year) }, { replace: true });
  }, [year, setSearchParams]);

  useEffect(() => {
    if (selected) api.team(selected).then((data) => setPlayers(data.players));
  }, [selected]);

  useEffect(() => {
    if (!teams.length) return;
    const fetchLogos = async () => {
      const logoMap: TeamLogoMap = {};
      await Promise.all(
        teams.map((team) =>
          api.teamLogo(team.id)
            .then((data) => { logoMap[team.id] = data; })
            .catch(() => {})
        )
      );
      setTeamLogos(logoMap);
    };
    fetchLogos();
  }, [teams]);

  const team = useMemo(() => teams.find((item) => item.id === selected), [teams, selected]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.4em] text-[#2D7D32]">Teams & players</p>
          <h1 className="mt-3 text-4xl font-black">国家、球员与雷达图</h1>
        </div>
        <div className="flex rounded-full border border-white/80 bg-white/65 p-1">
          {yearTabs.map((tab) => (
            <button
              key={tab.year}
              onClick={() => setYear(tab.year)}
              className={`rounded-full px-5 py-3 text-left transition ${year === tab.year ? 'bg-[#E87C25] text-white' : 'text-[#333934]/80 hover:bg-[#58B95F]/15 hover:text-white'}`}
            >
              <span className="block text-sm font-black">{tab.label}</span>
              <span className="block text-xs opacity-75">{tab.hint}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[380px_1fr]">
        <GlassCard className="flex flex-col lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-hidden">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-[#2D7D32]">Countries</p>
              <h2 className="mt-1 text-xl font-black">选择国家</h2>
            </div>
            <span className="rounded-full bg-white/75 px-3 py-1 text-sm text-[#333934]/80">{teams.length} 队</span>
          </div>
          {sourceStatus && (
            <div className="mb-4 shrink-0 rounded-3xl border border-emerald-300/20 bg-[#58B95F]/10 p-4 text-sm text-[#2D7D32]">
              <p className="font-bold">{year} 数据来源：{year === 2022 ? 'FIFA 官方 / 本机缓存' : 'FIFA / Olympics.com'}</p>
              <p className="mt-2 text-[#333934]/75">{sourceStatus.message}</p>
              <a className="mt-2 inline-block text-[#E87C25] underline" href={sourceStatus.sourceUrl} target="_blank" rel="noreferrer">打开来源页面</a>
            </div>
          )}
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
            {teams.map((item) => (
              <button key={item.id} onClick={() => setSelected(item.id)} className={`w-full rounded-3xl p-4 text-left transition ${selected === item.id ? 'bg-[#E87C25] text-white' : 'bg-white/65 hover:bg-white/[0.1]'}`}>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-lg font-black">
                    {teamLogos[item.id]?.flagUrl && <img src={teamLogos[item.id].flagUrl} alt="" className="inline-block h-6 w-6 rounded-sm object-cover" />}
                    {item.nameCn}
                  </span>
                  <span className="text-sm">
                    {year === 2026 && item.fifaRank ? (
                      <>
                        WR{item.fifaRank}
                        {item.rankingMovement != null && item.rankingMovement > 0 && <span className="ml-1 text-green-500">↑{item.rankingMovement}</span>}
                        {item.rankingMovement != null && item.rankingMovement < 0 && <span className="ml-1 text-red-500">↓{Math.abs(item.rankingMovement)}</span>}
                        {item.rankingMovement != null && item.rankingMovement === 0 && <span className="ml-1 text-gray-400">→</span>}
                      </>
                    ) : year === 2026 ? `强度 ${item.strength}` : `强度 ${item.strength}`}
                  </span>
                </div>
                <p className="mt-2 text-sm opacity-80">{item.style}</p>
              </button>
            ))}
          </div>
        </GlassCard>
        {team && <TeamPanel team={team} players={players} flagUrl={teamLogos[team.id]?.flagUrl} />}
      </div>
    </div>
  );
}
