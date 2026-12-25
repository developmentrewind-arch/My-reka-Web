/**
 * Low-level client for the hotspot's JSON API (`http://<host>/himiapi/json`).
 *
 * Every command is a POST with `{ cmdid, ...args, sessionId }`.
 * The router's web server handles one request at a time, so calls are strictly serialised.
 */

export const DEFAULT_HOST = '192.168.100.1';

const AUTH_KEY = 'mifi_auth';
const SESSION_KEY = 'mifi_session';
const REQUEST_GAP_MS = 150;
const DEFAULT_TIMEOUT_MS = 8000;

export type RouterErrorKind =
  | 'network'
  | 'busy'
  | 'auth'
  | 'no-credentials'
  | 'rejected';

export class RouterError extends Error {
  readonly kind: RouterErrorKind;

  constructor(kind: RouterErrorKind, message: string) {
    super(message);
    this.name = 'RouterError';
    this.kind = kind;
  }
}

export interface Credentials {
  host: string;
  username: string;
  password: string;
}

export interface StoredAuth {
  host: string;
  username: string;
  password?: string;
  remember: boolean;
}

export interface ApiTraceEntry {
  id: number;
  timestamp: number;
  cmdid: string;
  durationMs: number;
  reply: string;
  requestPayload: Record<string, unknown>;
  responsePayload: Record<string, unknown>;
}

type ApiResponse = { reply?: string; [key: string]: unknown };

let credentials: Credentials | null = null;
let session = '';
let hydrated = false;
let chain: Promise<unknown> = Promise.resolve();
const authLostListeners = new Set<() => void>();
const traceListeners = new Set<() => void>();
let traceSeq = 1;
const traceBuffer: ApiTraceEntry[] = [];
const MAX_TRACE = 50;

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function recordTrace(entry: Omit<ApiTraceEntry, 'id'>) {
  traceBuffer.unshift({ ...entry, id: traceSeq++ });
  if (traceBuffer.length > MAX_TRACE) traceBuffer.length = MAX_TRACE;
  traceListeners.forEach((fn) => fn());
}

export function getApiTrace(): ApiTraceEntry[] {
  return [...traceBuffer];
}

export function clearApiTrace(): void {
  traceBuffer.length = 0;
  traceListeners.forEach((fn) => fn());
}

export function onApiTrace(listener: () => void): () => void {
  traceListeners.add(listener);
  return () => {
    traceListeners.delete(listener);
  };
}

/** Runs jobs one at a time, in order, regardless of whether earlier ones failed. */
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = chain.then(job, job);
  chain = run.then(
    () => delay(REQUEST_GAP_MS),
    () => delay(REQUEST_GAP_MS)
  );
  return run;
}

export function normalizeHost(input: string): string {
  const host = input
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/[/#?].*$/, '');
  return host || DEFAULT_HOST;
}

function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

async function post(
  host: string,
  body: Record<string, unknown>,
  sessionId: string,
  timeoutMs: number
): Promise<ApiResponse> {
  const started = performance.now();
  const cmdid = String(body.cmdid ?? '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let text: string;

  const payload = JSON.stringify({ ...body, sessionId });

  try {
    let res: Response;
    if (!isCapacitorNative()) {
      // Route through ModeSL Express server proxy to avoid CORS and HTTPS mixed-content blocks
      res = await fetch('/api/router-proxy', {
        method: 'POST',
        headers: {
          Accept: 'application/json, text/plain, */*',
          'Content-Type': 'application/json;charset=UTF-8',
          Authorization: sessionId,
          'X-Router-Host': host,
        },
        body: payload,
        signal: controller.signal,
      });
      if (res.status === 404) {
        res = await fetch(`http://${host}/himiapi/json`, {
          method: 'POST',
          headers: {
            Accept: 'application/json, text/plain, */*',
            'Content-Type': 'application/json;charset=UTF-8',
            Authorization: sessionId,
          },
          body: payload,
          signal: controller.signal,
        });
      }
      if (res.status === 502) {
        throw new Error('Router unreachable');
      }
    } else {
      res = await fetch(`http://${host}/himiapi/json`, {
        method: 'POST',
        headers: {
          Accept: 'application/json, text/plain, */*',
          'Content-Type': 'application/json;charset=UTF-8',
          Authorization: sessionId,
        },
        body: payload,
        signal: controller.signal,
      });
    }
    text = await res.text();
  } catch {
    recordTrace({
      timestamp: Date.now(),
      cmdid,
      durationMs: Math.round(performance.now() - started),
      reply: 'network-error',
      requestPayload: { ...body, sessionId: sessionId ? '***' : '' },
      responsePayload: { error: `Unreachable: http://${host}/himiapi/json` },
    });
    throw new RouterError(
      'network',
      `Tidak dapat menjangkau router di http://${host}. Pastikan server/perangkat ini terhubung ke Wi-Fi hotspot MiFi atau periksa alamat router di Super User.`
    );
  } finally {
    clearTimeout(timer);
  }

  if (!text.trim()) {
    throw new RouterError('busy', 'The router is busy and did not answer. Try again in a moment.');
  }
  try {
    const parsed = JSON.parse(text) as ApiResponse;
    recordTrace({
      timestamp: Date.now(),
      cmdid,
      durationMs: Math.round(performance.now() - started),
      reply: String(parsed.reply ?? 'unknown'),
      requestPayload: { ...body, sessionId: sessionId ? '***' : '' },
      responsePayload: parsed,
    });
    return parsed;
  } catch {
    throw new RouterError('busy', 'The router sent an answer the app could not read.');
  }
}

async function login(creds: Credentials, timeoutMs: number): Promise<string> {
  const res = await post(
    creds.host,
    { cmdid: 'login', username: creds.username, password: creds.password },
    '',
    timeoutMs
  );
  if (res.reply === 'ok' && typeof res.session === 'string' && res.session) {
    return res.session;
  }
  throw new RouterError('auth', 'The router did not accept that username or password.');
}

async function saveSession(host: string, value: string): Promise<void> {
  session = value;
  try {
    if (value) {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ host, session: value }));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

export async function readStoredAuth(): Promise<StoredAuth | null> {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuth>;
    if (typeof parsed.host !== 'string' || typeof parsed.username !== 'string') return null;
    return {
      host: parsed.host,
      username: parsed.username,
      password: typeof parsed.password === 'string' ? parsed.password : undefined,
      remember: parsed.remember === true,
    };
  } catch {
    return null;
  }
}

async function writeStoredAuth(auth: StoredAuth): Promise<void> {
  try {
    localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
  } catch {
    // ignore
  }
}

export async function hydrate(): Promise<StoredAuth | null> {
  const stored = await readStoredAuth();
  if (!hydrated) {
    hydrated = true;
    if (stored?.remember && stored.password) {
      credentials = {
        host: stored.host,
        username: stored.username,
        password: stored.password,
      };
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        const saved = raw ? (JSON.parse(raw) as { host?: string; session?: string }) : null;
        if (saved?.host === stored.host && typeof saved.session === 'string') {
          session = saved.session;
        }
      } catch {
        // Start without a cached session.
      }
    }
  }
  return stored;
}

export function hasCredentials(): boolean {
  return credentials !== null;
}

export function passwordIsOneOf(candidates: string[]): boolean {
  return credentials !== null && candidates.includes(credentials.password);
}

export function currentHost(): string {
  return credentials?.host ?? DEFAULT_HOST;
}

export function signIn(input: Credentials, remember: boolean): Promise<void> {
  const creds: Credentials = { ...input, host: normalizeHost(input.host) };
  return enqueue(async () => {
    const token = await login(creds, DEFAULT_TIMEOUT_MS);
    hydrated = true;
    credentials = creds;
    await saveSession(creds.host, token);
    await writeStoredAuth({
      host: creds.host,
      username: creds.username,
      password: remember ? creds.password : undefined,
      remember,
    });
  });
}

async function forgetPassword(): Promise<void> {
  const stored = await readStoredAuth();
  const host = credentials?.host ?? stored?.host ?? DEFAULT_HOST;
  const username = credentials?.username ?? stored?.username ?? 'admin';
  credentials = null;
  await saveSession(host, '');
  await writeStoredAuth({ host, username, remember: stored?.remember ?? true });
}

export function signOut(): Promise<void> {
  return enqueue(async () => {
    if (credentials && session) {
      try {
        await post(credentials.host, { cmdid: 'logout' }, session, 4000);
      } catch {
        // Best effort
      }
    }
    await forgetPassword();
  });
}

export function onAuthLost(listener: () => void): () => void {
  authLostListeners.add(listener);
  return () => {
    authLostListeners.delete(listener);
  };
}

async function reLogin(timeoutMs: number): Promise<void> {
  if (!credentials) {
    throw new RouterError('no-credentials', 'Sign in to continue.');
  }
  try {
    await saveSession(credentials.host, await login(credentials, timeoutMs));
  } catch (err) {
    if (err instanceof RouterError && err.kind === 'auth') {
      await forgetPassword();
      authLostListeners.forEach((listener) => listener());
    }
    throw err;
  }
}

export interface CallOptions {
  timeoutMs?: number;
}

export function call(
  cmdid: string,
  args: Record<string, unknown> = {},
  options: CallOptions = {}
): Promise<ApiResponse> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  return enqueue(async () => {
    const creds = credentials;
    if (!creds) {
      throw new RouterError('no-credentials', 'Sign in to continue.');
    }
    if (!session) {
      await reLogin(timeoutMs);
    }
    let res = await post(creds.host, { cmdid, ...args }, session, timeoutMs);
    if (res.reply === 'SessionOut') {
      await reLogin(timeoutMs);
      res = await post(creds.host, { cmdid, ...args }, session, timeoutMs);
    }
    if (res.reply !== 'ok') {
      throw new RouterError(
        'rejected',
        res.reply === 'SessionOut'
          ? 'The router keeps ending the session. Try again in a moment.'
          : 'The router refused that change.'
      );
    }
    return res;
  });
}

export function replacePassword(password: string): Promise<void> {
  return enqueue(async () => {
    if (!credentials) return;
    credentials = { ...credentials, password };
    await saveSession(credentials.host, '');
    const stored = await readStoredAuth();
    if (stored?.remember) {
      await writeStoredAuth({ ...stored, password });
    }
  });
}

export function replaceHost(input: string): Promise<void> {
  const host = normalizeHost(input);
  return enqueue(async () => {
    if (!credentials) return;
    credentials = { ...credentials, host };
    await saveSession(host, '');
    const stored = await readStoredAuth();
    if (stored) {
      await writeStoredAuth({ ...stored, host });
    }
  });
}
