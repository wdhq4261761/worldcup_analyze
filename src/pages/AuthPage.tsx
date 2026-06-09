import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GlassCard } from '@/components/GlassCard';
import { useAuth } from '@/lib/auth';

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isRegister = mode === 'register';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isRegister) {
        await register(username, password, confirmPassword);
      } else {
        await login(username, password);
      }
      navigate('/daily-predictions');
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl">
      <GlassCard>
        <p className="text-sm uppercase tracking-[0.35em] text-[#2D7D32]">Account</p>
        <h1 className="mt-3 text-4xl font-black">{isRegister ? '注册账号' : '登录账号'}</h1>
        <p className="mt-3 text-[#333934]/80">登录后才能填写每日预测分数和使用智能预测，每个用户的数据相互独立。</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block">
            <span className="text-sm text-[#333934]/80">用户名</span>
            <input value={username} onChange={(event) => setUsername(event.target.value)} className="mt-2 w-full rounded-2xl border border-white/80 bg-white px-4 py-3 text-[#222]" />
          </label>
          <label className="block">
            <span className="text-sm text-[#333934]/80">密码</span>
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-2xl border border-white/80 bg-white px-4 py-3 text-[#222]" />
          </label>
          {isRegister && (
            <label className="block">
              <span className="text-sm text-[#333934]/80">二次确认密码</span>
              <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-2 w-full rounded-2xl border border-white/80 bg-white px-4 py-3 text-[#222]" />
            </label>
          )}
          {error && <p className="rounded-2xl bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
          <button disabled={submitting} className="w-full rounded-full bg-[#E87C25] px-6 py-3 font-black text-white disabled:opacity-60">
            {submitting ? '提交中' : isRegister ? '注册并登录' : '登录'}
          </button>
        </form>
        <p className="mt-5 text-sm text-[#333934]/80">
          {isRegister ? '已有账号？' : '还没有账号？'}
          <Link className="ml-2 text-[#E87C25] underline" to={isRegister ? '/login' : '/register'}>
            {isRegister ? '去登录' : '去注册'}
          </Link>
        </p>
      </GlassCard>
    </div>
  );
}
