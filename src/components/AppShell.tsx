import { CalendarCheck, CalendarDays, ChevronDown, Database, Goal, ListOrdered, LogIn, Sparkles, Trophy, UsersRound } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import adidasBall from '../../adidas.avif';

const navItems = [
  { to: '/', label: '总览', icon: Trophy },
  { to: '/worldcup-2026', label: '2026 赛程', icon: Goal },
  { to: '/standings', label: '比赛排名', icon: ListOrdered },
  { to: '/teams', label: '参赛国家及球员', icon: UsersRound },
];

const predictionItems = [
  { to: '/daily-predictions', label: '每日预测', icon: CalendarCheck },
  { to: '/predict', label: '冠军预测', icon: Sparkles },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [predictionOpen, setPredictionOpen] = useState(false);
  const showPrediction = user?.role !== 'admin';
  const predictionActive = predictionItems.some((item) => item.to === location.pathname);

  return (
    <div className="min-h-screen text-[#222]">
      <div className="fixed inset-0 -z-10 bg-[radial-gradient(circle_at_20%_8%,rgba(255,255,255,0.55),transparent_24%),radial-gradient(circle_at_82%_0%,rgba(232,124,37,0.20),transparent_24%),linear-gradient(135deg,#2D7D32,#58B95F_42%,#DFF0D8)]" />
      <div className="fixed inset-0 -z-10 opacity-35 [background-image:linear-gradient(rgba(255,255,255,.55)_2px,transparent_2px),linear-gradient(90deg,rgba(255,255,255,.45)_2px,transparent_2px)] [background-size:92px_92px]" />
      <div className="fixed inset-x-0 bottom-0 -z-10 h-28 bg-[#E87C25]/25" />
      <header className="sticky top-0 z-20 border-b-2 border-white/85 bg-[#1B5E20]/95 text-white shadow-lg shadow-[#1B5E20]/30 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <NavLink to="/" className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center overflow-hidden rounded-full bg-white ring-2 ring-white/80 shadow-md shadow-black/15">
              <img src={adidasBall} alt="2026 世界杯用球" className="h-full w-full object-cover" />
            </span>
            <span>
              <span className="block text-sm text-white/85 drop-shadow-sm">Pitch Oracle</span>
              <span className="block text-lg font-black tracking-wide drop-shadow-sm">绿茵预言家</span>
            </span>
          </NavLink>
          <nav className="hidden gap-2 lg:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} className={({ isActive }) => `flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold drop-shadow-sm transition ${isActive ? 'bg-[#E87C25] text-white shadow-md shadow-[#E87C25]/25' : 'text-white hover:bg-white/15 hover:text-white'}`}>
                  <Icon size={16} />
                  {item.label}
                </NavLink>
              );
            })}
            {showPrediction && (
              <div className="relative">
                <button
                  onClick={() => setPredictionOpen((value) => !value)}
                  className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white drop-shadow-sm transition ${predictionActive ? 'bg-[#E87C25] shadow-md shadow-[#E87C25]/25' : 'hover:bg-white/15'}`}
                >
                  <Sparkles size={16} />
                  预测
                  <ChevronDown size={14} />
                </button>
                {predictionOpen && (
                  <div className="absolute left-0 mt-2 w-40 rounded-2xl border-2 border-white/80 bg-white p-2 text-[#222] shadow-xl">
                    {predictionItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          onClick={() => setPredictionOpen(false)}
                          className={({ isActive }) => `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition ${isActive ? 'bg-[#E87C25] text-white' : 'text-[#333934] hover:bg-[#58B95F]/15'}`}
                        >
                          <Icon size={15} />
                          {item.label}
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            <NavLink to="/history" className={({ isActive }) => `flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold drop-shadow-sm transition ${isActive ? 'bg-[#E87C25] text-white shadow-md shadow-[#E87C25]/25' : 'text-white hover:bg-white/15 hover:text-white'}`}>
              <CalendarDays size={16} />
              历届世界杯比赛
            </NavLink>
            {user?.role === 'admin' && (
              <NavLink to="/admin/data" className={({ isActive }) => `flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold drop-shadow-sm transition ${isActive ? 'bg-[#E87C25] text-white shadow-md shadow-[#E87C25]/25' : 'text-white hover:bg-white/15 hover:text-white'}`}>
                <Database size={16} />
                数据后台
              </NavLink>
            )}
          </nav>
          <div className="relative">
            {user ? (
              <>
                <button onClick={() => setUserMenuOpen((value) => !value)} className="flex items-center gap-2 rounded-full bg-white/20 px-4 py-2 text-sm font-bold text-white shadow-sm shadow-black/10 hover:bg-white/30">
                  {user.username}
                  <ChevronDown size={15} />
                </button>
                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-36 rounded-2xl border-2 border-white/80 bg-white p-2 text-[#222] shadow-xl">
                    <button
                      onClick={async () => {
                        await logout();
                        setUserMenuOpen(false);
                      }}
                      className="w-full rounded-xl px-3 py-2 text-left text-sm text-[#333934] hover:bg-[#58B95F]/15"
                    >
                      退出
                    </button>
                  </div>
                )}
              </>
            ) : (
              <NavLink to="/login" className="flex items-center gap-2 rounded-full bg-[#E87C25] px-4 py-2 text-sm font-black text-white shadow-md shadow-[#E87C25]/25">
                <LogIn size={16} />
                登录
              </NavLink>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
