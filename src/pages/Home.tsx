import { ArrowRight, Image, Sparkles, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GlassCard, StatCard } from '@/components/GlassCard';
import { api } from '@/lib/api';
import type { YearSummary } from '../../shared/types';

const worldCup2026Cards = [
  {
    title: '美加墨三国联合举办',
    text: '2026 世界杯将在美国、加拿大、墨西哥多座城市举办，是扩军后首届 48 队世界杯。',
    meta: 'USA · Canada · Mexico',
    accent: 'from-[#2D7D32] via-[#58B95F] to-[#A7D889]',
  },
  {
    title: '48 队与 104 场比赛',
    text: '赛程覆盖 12 个小组、32 强到决赛共 104 场，平台按北京时间展示和更新。',
    meta: '48 Teams · 104 Matches',
    accent: 'from-[#58B95F] via-[#2D7D32] to-[#333934]',
  },
  {
    title: '每日预测与赛果更新',
    text: '登录后可保存自己的每日预测，赛果和晋级队伍会随官方数据更新。',
    meta: 'Daily Picks · Official Results',
    accent: 'from-[#E87C25] via-[#58B95F] to-[#2D7D32]',
  },
];

function PublicInfoVisual({ title, meta, accent }: { title: string; meta: string; accent: string }) {
  return (
    <div className={`relative h-44 overflow-hidden bg-gradient-to-br ${accent}`}>
      <div className="absolute left-6 top-6 h-10 border-l-4 border-[#E87C25]" />
      <div className="absolute left-6 top-6 h-0 w-0 border-y-[10px] border-l-[18px] border-y-transparent border-l-white" />
      <div className="absolute bottom-0 left-0 right-0 h-16 bg-[linear-gradient(120deg,transparent_0%,rgba(255,255,255,.42)_45%,transparent_46%,transparent_54%,rgba(255,255,255,.42)_55%,transparent_100%)]" />
      <div className="relative flex h-full flex-col justify-between p-5">
        <span className="w-fit rounded-full border border-white/70 bg-white/20 px-3 py-1 text-xs font-black uppercase tracking-[0.22em] text-[#222]">{meta}</span>
        <div>
          <Image className="mb-3 text-[#222]" />
          <p className="text-xl font-black text-[#222]">{title}</p>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const [summaries, setSummaries] = useState<YearSummary[]>([]);
  const championArchives = summaries.filter((item) => item.championName).slice(0, 10);

  useEffect(() => {
    api.summary().then((data) => {
      setSummaries(data.summaries);
    });
  }, []);

  return (
    <div className="space-y-8">
      <section className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
        <GlassCard className="relative min-h-[420px] overflow-hidden bg-[linear-gradient(135deg,rgba(45,125,50,.96),rgba(88,185,95,.88)),linear-gradient(90deg,rgba(255,255,255,.18)_50%,rgba(255,255,255,.08)_50%)] bg-[length:auto,140px_140px] p-8 text-white">
          <p className="text-sm font-semibold uppercase tracking-[0.45em] text-white/80">Pitch Oracle</p>
          <h1 className="mt-6 max-w-3xl text-5xl font-black leading-tight md:text-7xl">绿茵预言家</h1>
          <div className="mt-5 w-fit rounded-full border border-white/70 bg-white/15 px-5 py-2 text-sm font-black text-white">
            绿茵预言家，预判世界杯每一场精彩
          </div>
          <div className="mt-6 max-w-2xl space-y-4 text-lg leading-8 text-white/90">
            <p>绿茵预言家，专为 2026 美加墨世界杯打造的趣味互动平台。</p>
            <p>在这里，你可以随时查看赛事分组与全部 104 场赛程，每天参与比分预测；平台结合球队实力、球员数据、历届赛况等多维信息，带来专业赛事解读。</p>
            <p>比赛结束后，我们会第一时间同步赛果、晋级名单，帮你直观对比预测与实际战况，让看球不止有呐喊，更有预判的乐趣。</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link to="/predict" className="inline-flex items-center gap-2 rounded-full bg-[#E87C25] px-6 py-3 font-bold text-white shadow-lg shadow-[#1B5E20]/20 transition hover:scale-105 hover:bg-[#d96f1f]">
              开始预测 <ArrowRight size={18} />
            </Link>
            <Link to="/history" className="inline-flex items-center gap-2 rounded-full border-2 border-white/75 px-6 py-3 font-bold text-white transition hover:bg-white/15">
              查看历届世界杯比赛
            </Link>
          </div>
        </GlassCard>
        <GlassCard>
          <div className="flex items-center gap-3">
            <Trophy className="text-[#E87C25]" />
            <h2 className="text-2xl font-black">最近 10 届冠军档案</h2>
          </div>
          <div className="mt-6 max-h-[520px] space-y-4 overflow-auto pr-1">
            {championArchives.map((item) => (
              <div key={item.year} className="rounded-3xl border border-white/80 bg-[#F4F8EE]/85 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-3xl font-black">{item.year}</span>
                  <span className="rounded-full bg-[#58B95F]/15 px-3 py-1 text-sm text-[#2D7D32]">{item.dataStatus}</span>
                </div>
                <p className="mt-3 text-[#333934]/80">主办：{item.host}</p>
                <p className="mt-1 text-[#E87C25]">冠军：{item.championName ?? '待产生'}</p>
                {item.runnerUpName && <p className="mt-1 text-sm text-[#333934]/80">亚军：{item.runnerUpName}</p>}
                {item.finalScore && <p className="mt-1 text-sm text-[#333934]/65">决赛：{item.finalScore}</p>}
              </div>
            ))}
          </div>
        </GlassCard>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        <StatCard label="历届比赛" value="128" hint="已保存 2018、2022 两届完整赛程比分" />
        <StatCard label="2026 赛事" value="104" hint="美加墨扩军赛制，按北京时间展示" />
        <StatCard label="雷达图维度" value="6" hint="进攻、创造、防守、速度、体能、稳定" />
      </section>

      <GlassCard>
        <div className="mb-5 flex items-center gap-3">
          <Image className="text-[#2D7D32]" />
          <h2 className="text-2xl font-black">2026 世界杯公开信息</h2>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {worldCup2026Cards.map((item) => (
            <div key={item.title} className="overflow-hidden rounded-3xl border-2 border-white/80 bg-white/75 shadow-lg shadow-[#2D7D32]/10">
              <PublicInfoVisual title={item.title} meta={item.meta} accent={item.accent} />
              <div className="p-5">
                <h3 className="font-black text-[#2D7D32]">{item.title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#333934]/80">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </GlassCard>

      <GlassCard className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm text-[#2D7D32]">趣味玩法</p>
          <h2 className="mt-2 text-3xl font-black">选择一个国家夺冠，生成逐场比分和概率分析</h2>
        </div>
        <Link to="/predict" className="inline-flex items-center gap-2 rounded-full bg-[#E87C25] px-6 py-3 font-bold text-white shadow-lg shadow-[#E87C25]/20">
          <Sparkles size={18} /> 去预测
        </Link>
      </GlassCard>
    </div>
  );
}
