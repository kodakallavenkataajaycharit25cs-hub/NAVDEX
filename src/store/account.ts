export async function accountRequest(action?: 'login' | 'signup' | 'logout', username?: string, password?: string): Promise<string | null> {
  const response = await fetch('/api/account', {
    signal: AbortSignal.timeout(15000),
    method: action ? 'POST' : 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: action ? { 'Content-Type': 'application/json' } : undefined,
    body: action ? JSON.stringify({ action, username, password }) : undefined,
  });
  if (response.status === 429) throw new Error('Too many attempts. Try again in a minute.');
  const result = await response.json().catch(() => null);
  if (!response.ok || !result || !('username' in result)) {
    throw new Error(result?.error || 'Account service unavailable. Please try again.');
  }
  return result.username;
}
