/**
 * Offline demo authentication used only when the backend is unreachable
 * (e.g. the frontend is deployed alone). Passwords are never stored in
 * plaintext: PBKDF2-SHA256, 150k iterations, random 16-byte salt.
 * This protects against casual inspection of localStorage; it is NOT a
 * substitute for server-side identity in production.
 */
const KEY = 'lastone.localAccounts';

interface LocalAccount {
  username: string;
  email: string;
  salt: string;
  hash: string;
  createdAt: number;
}

const hex = (buf: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => new Uint8Array(s.match(/.{2}/g)!.map((h) => parseInt(h, 16)));

async function derive(password: string, salt: Uint8Array) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: 150_000 },
    key,
    256,
  );
  return hex(bits);
}

function all(): Record<string, LocalAccount> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export async function localRegister(username: string, email: string, password: string) {
  const accounts = all();
  const exists = Object.values(accounts).some(
    (a) => a.username.toLowerCase() === username.toLowerCase() || a.email.toLowerCase() === email.toLowerCase(),
  );
  if (exists) throw new Error('Username or email already registered');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  accounts[username.toLowerCase()] = {
    username,
    email,
    salt: hex(salt),
    hash: await derive(password, salt),
    createdAt: Date.now(),
  };
  localStorage.setItem(KEY, JSON.stringify(accounts));
  return { username, email };
}

export async function localLogin(identifier: string, password: string) {
  const id = identifier.trim().toLowerCase();
  const acc = Object.values(all()).find((a) => a.username.toLowerCase() === id || a.email.toLowerCase() === id);
  if (!acc) throw new Error('There is no account with that name in this browser. Create one, or play as a guest.');
  const hash = await derive(password, unhex(acc.salt));
  if (hash !== acc.hash) throw new Error('Invalid username or password');
  return { username: acc.username, email: acc.email };
}
