import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import Logo from '../components/Logo';
import { Button, ErrorNote, Field, Input } from '../components/ui';
import { useAuth } from '../lib/auth';

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const next = (location.state as { from?: string } | null)?.from || '/app';

  if (user) return <Navigate to={next} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else await register(email, password, name || undefined);
      navigate(next, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const isLogin = mode === 'login';
  return (
    <div className="min-h-dvh grid place-items-center px-5 py-10">
      <div className="w-full max-w-sm">
        <Link to="/"><Logo /></Link>
        <h1 className="mt-8 text-3xl font-bold">{isLogin ? 'Sign in' : 'Create your account'}</h1>
        <p className="mt-2 text-ink-soft">
          {isLogin ? 'Pick up your searches and applications where you left them.' : 'Your CV, matches and applications stay in your account.'}
        </p>
        <form onSubmit={submit} className="mt-8 space-y-4">
          {!isLogin && (
            <Field label="Name">
              <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </Field>
          )}
          <Field label="Email">
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </Field>
          <Field label="Password" hint={isLogin ? undefined : 'At least 8 characters.'}>
            <Input
              type="password" required minLength={isLogin ? undefined : 8} value={password}
              onChange={(e) => setPassword(e.target.value)} autoComplete={isLogin ? 'current-password' : 'new-password'}
            />
          </Field>
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" loading={busy} className="w-full">{isLogin ? 'Sign in' : 'Create account'}</Button>
        </form>
        <p className="mt-6 text-sm text-ink-soft">
          {isLogin ? 'New here? ' : 'Already have an account? '}
          <Link to={isLogin ? '/register' : '/login'} state={location.state} className="font-medium text-pine underline underline-offset-4">
            {isLogin ? 'Create an account' : 'Sign in'}
          </Link>
        </p>
      </div>
    </div>
  );
}
