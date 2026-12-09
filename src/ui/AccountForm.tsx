import React, { useState } from 'react';
import { accountRequest } from '../store/account';

export function AccountForm({ initialMode, onSuccess, onBack }: {
  initialMode: 'signup' | 'login';
  onSuccess: (username: string, created: boolean) => void;
  onBack: () => void;
}) {
  const [mode, setMode] = useState(initialMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const signup = mode === 'signup';
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const verified = await accountRequest(mode, username, password);
      if (!verified) throw new Error('Could not verify the account.');
      setPassword('');
      onSuccess(verified, signup);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
  const field = 'mt-1 block w-full rounded-xl border border-zinc-300 bg-white px-4 py-3';
  return <form onSubmit={submit} className="flex-1 overflow-y-auto bg-white p-7 text-left text-zinc-900">
    <fieldset disabled={busy} className="space-y-5">
      <button type="button" onClick={onBack} className="text-sm">← Back</button>
      <h1 className="font-display text-3xl font-bold">{signup ? 'Create your account' : 'Log in to NAVDEX'}</h1>
      <label className="block font-semibold">Username
        <input className={field} autoComplete="username" autoCapitalize="none" spellCheck={false} required
          minLength={3} maxLength={24} pattern="[A-Za-z0-9_]{3,24}" title="3–24 letters, numbers or underscores"
          value={username} onChange={event => setUsername(event.target.value)} />
      </label>
      <label className="block font-semibold">Password
        <input type="password" className={field} autoComplete={signup ? 'new-password' : 'current-password'} required
          minLength={signup ? 12 : 1} maxLength={128} value={password} onChange={event => setPassword(event.target.value)} />
      </label>
      {signup && <p className="text-sm">Use at least 12 characters for your password.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" className="w-full rounded-full bg-[#5A4FE8] py-3 font-bold text-white">
        {busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}
      </button>
      <button type="button" className="w-full text-sm font-bold" onClick={() => {
        setMode(signup ? 'login' : 'signup'); setPassword(''); setError('');
      }}>{signup ? 'Already have an account? Log in' : 'New to NAVDEX? Create an account'}</button>
    </fieldset>
  </form>;
}
