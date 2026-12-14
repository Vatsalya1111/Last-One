import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, LogIn, UserPlus, Ghost, Loader2, ShieldAlert } from 'lucide-react';
import { Logo, RuinBackdrop, LangToggle } from '../components/ui';
import { useT } from '../locales/i18n';
import { useAuth } from '../store/authStore';
import { useUI } from '../store/uiStore';
import { useGame } from '../store/gameStore';
import { attachSaves } from '../services/saveService';
import { sfx } from '../services/audio';

export default function AuthScreen() {
  const { t } = useT();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const online = useUI((s) => s.backendOnline);
  const auth = useAuth();
  const go = useUI((s) => s.go);

  const finish = async () => {
    const user = useAuth.getState().user!;
    await attachSaves(user.key);
    sfx('success');
    go(useGame.getState().hasCharacter ? 'dashboard' : 'character');
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (mode === 'register') {
      if (!/^[A-Za-z0-9_.-]{3,24}$/.test(username)) return setError(t('auth.err.username'));
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setError(t('auth.err.email'));
      if (password.length < 8) return setError(t('auth.err.short'));
      if (password !== confirm) return setError(t('auth.err.match'));
    }
    setBusy(true);
    try {
      if (mode === 'login') await auth.login(identifier, password, remember);
      else await auth.register(username, email, password);
      await finish();
    } catch (err) {
      sfx('fail');
      setError(err instanceof Error && err.message ? err.message : t('auth.err.generic'));
    } finally {
      setBusy(false);
    }
  };

  const guest = async () => {
    setBusy(true);
    try {
      await auth.guest();
      await finish();
    } catch {
      setError(t('auth.err.generic'));
    } finally {
      setBusy(false);
    }
  };

  const pwField = (value: string, set: (v: string) => void, label: string, id: string, autoComplete: string) => (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative mt-1">
        <input id={id} className="field pr-11" type={show ? 'text' : 'password'} value={value} onChange={(e) => set(e.target.value)} autoComplete={autoComplete} required />
        <button type="button" className="absolute top-1/2 right-2 -translate-y-1/2 p-1.5 text-mute hover:text-cyan" onClick={() => setShow(!show)} aria-label={show ? t('auth.hide') : t('auth.show')}>
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex h-full items-center justify-center overflow-y-auto p-4">
      <RuinBackdrop dim={0.5} />
      <div className="absolute top-4 right-4 z-10">
        <LangToggle />
      </div>
      <motion.div className="relative z-10 w-full max-w-md" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mb-6">
          <Logo small />
        </div>
        <div className="glass hud-corner rounded-lg p-6">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-md bg-black/40 p-1">
            {(['login', 'register'] as const).map((m) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  setError('');
                }}
                className={`rounded px-3 py-2 text-sm font-bold tracking-widest uppercase transition ${mode === m ? 'bg-cyan/15 text-cyan ring-1 ring-cyan/40' : 'text-mute hover:text-white'}`}
              >
                {m === 'login' ? t('auth.login') : t('auth.register')}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="space-y-4" noValidate>
            {mode === 'login' ? (
              <div>
                <label htmlFor="identifier" className="label">
                  {t('auth.identifier')}
                </label>
                <input id="identifier" className="field mt-1" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" required />
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="username" className="label">
                    {t('auth.username')}
                  </label>
                  <input id="username" className="field mt-1" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
                </div>
                <div>
                  <label htmlFor="email" className="label">
                    {t('auth.email')}
                  </label>
                  <input id="email" type="email" className="field mt-1" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
                </div>
              </>
            )}
            {pwField(password, setPassword, t('auth.password'), 'password', mode === 'login' ? 'current-password' : 'new-password')}
            {mode === 'register' && pwField(confirm, setConfirm, t('auth.confirm'), 'confirm', 'new-password')}
            {mode === 'login' && (
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="accent-cyan-400" />
                {t('auth.remember')}
              </label>
            )}
            {error && (
              <p role="alert" className="rounded border border-blood/40 bg-blood/10 px-3 py-2 text-sm text-red-200">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn-primary w-full !py-3" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" size={18} /> : mode === 'login' ? <LogIn size={18} /> : <UserPlus size={18} />}
              {mode === 'login' ? t('auth.submitLogin') : t('auth.submitRegister')}
            </button>
          </form>
          <div className="my-4 flex items-center gap-3 text-xs text-mute">
            <div className="h-px flex-1 bg-line" />
            <span>/</span>
            <div className="h-px flex-1 bg-line" />
          </div>
          <button className="btn w-full" onClick={guest} disabled={busy}>
            <Ghost size={18} /> {t('auth.guest')}
          </button>
          {!online && (
            <p className="mt-4 flex gap-2 text-xs text-amber-200/80">
              <ShieldAlert size={14} className="mt-0.5 shrink-0" /> {t('auth.offlineNote')}
            </p>
          )}
          <p className="mt-3 text-[0.7rem] leading-snug text-mute">{t('auth.demoNote')}</p>
        </div>
      </motion.div>
    </div>
  );
}
