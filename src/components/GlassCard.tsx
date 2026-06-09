import type { ReactNode } from 'react';

export function GlassCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[2rem] border-2 border-white/80 bg-white/75 p-6 text-[#222] shadow-xl shadow-[#2D7D32]/15 backdrop-blur ${className}`}>{children}</section>;
}

export function StatCard({ label, value, hint }: { label: string; value: string | number; hint: string }) {
  return (
    <GlassCard className="relative overflow-hidden">
      <div className="absolute right-4 top-4 h-16 w-16 rounded-full bg-[#58B95F]/20 blur-xl" />
      <p className="text-sm text-[#333934]/70">{label}</p>
      <p className="mt-3 text-3xl font-black text-[#2D7D32]">{value}</p>
      <p className="mt-2 text-sm text-[#333934]/80">{hint}</p>
    </GlassCard>
  );
}
