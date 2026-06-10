import ReactECharts from 'echarts-for-react';
import { useEffect, useState } from 'react';
import { GlassCard } from '@/components/GlassCard';
import { api } from '@/lib/api';
import type { GoalkeeperStat, Team } from '../../shared/types';

const yearTabs = [
  { year: 2026, label: '2026 美加墨' },
  { year: 2022, label: '2022 卡塔尔' },
];

export default function Goalkeepers() {
  const [year, setYear] = useState(2026);
  const [items, setItems] = useState<GoalkeeperStat[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);

  useEffect(() => {
    Promise.all([api.goalkeepers(year), api.teams(year)]).then(([gks, teamData]) => {
      setItems(gks);
      setTeams(teamData);
    });
  }, [year]);

  const teamName = (id: string) => teams.find((team) => team.id === id)?.nameCn ?? id;

  const dataSourceLabel = (item: GoalkeeperStat) => {
    if (item.dataSource) return item.dataSource;
    if (year === 2022 && item.psxg != null) return 'StatsBomb / FBref';
    if (year === 2022) return 'FIFA API';
    return 'FIFA API';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.4em] text-[#2D7D32]">Goalkeeper index</p>
          <h1 className="mt-3 text-4xl font-black">门将扑救数据</h1>
        </div>
        <div className="flex rounded-full border border-white/80 bg-white/65 p-1">
          {yearTabs.map((tab) => (
            <button
              key={tab.year}
              onClick={() => setYear(tab.year)}
              className={`rounded-full px-5 py-3 text-sm font-black transition ${year === tab.year ? 'bg-[#E87C25] text-white' : 'text-[#333934]/80 hover:bg-[#58B95F]/15'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <GlassCard>
        <ReactECharts
          style={{ height: 420 }}
          option={{
            tooltip: {},
            grid: { left: 80, right: 40, top: 30, bottom: 60 },
            xAxis: { type: 'category', data: items.map((item) => item.playerName), axisLabel: { color: '#cbd5e1', rotate: 18 } },
            yAxis: { type: 'value', axisLabel: { color: '#cbd5e1' }, splitLine: { lineStyle: { color: 'rgba(255,255,255,.1)' } } },
            series: [{ type: 'bar', data: items.map((item) => item.saves), itemStyle: { color: '#f5c451', borderRadius: [10, 10, 0, 0] } }],
          }}
        />
      </GlassCard>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <GlassCard key={item.id}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-black">{item.playerName}</h3>
                <p className="mt-1 text-sm text-[#333934]/65">{teamName(item.teamId)}</p>
              </div>
              <span className="rounded-2xl bg-[#58B95F] px-4 py-2 font-black text-[#222]">{item.saves}</span>
            </div>
            <div className={`mt-5 grid gap-3 text-center ${item.psxg != null ? 'grid-cols-4' : 'grid-cols-3'}`}>
              <div className="rounded-2xl bg-white/65 p-3"><p className="text-xs text-[#333934]/65">失球</p><p className="font-black">{item.goalsConceded}</p></div>
              <div className="rounded-2xl bg-white/65 p-3"><p className="text-xs text-[#333934]/65">零封</p><p className="font-black">{item.cleanSheets}</p></div>
              <div className="rounded-2xl bg-white/65 p-3"><p className="text-xs text-[#333934]/65">扑救率</p><p className="font-black">{item.saveRate}%</p></div>
              {item.psxg != null && (
                <div className="rounded-2xl bg-white/65 p-3"><p className="text-xs text-[#333934]/65">PSxG</p><p className="font-black">{item.psxg.toFixed(1)}</p></div>
              )}
            </div>
            <p className="mt-3 text-xs text-[#333934]/50">数据来源：{dataSourceLabel(item)}</p>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
