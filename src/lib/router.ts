import { Mode, PrefsData, Route, RuleEntry } from '../types';
import { Store } from './store';

const BLOCK_HOSTS = [
  'internetpositif.org',
  'internetpositif.id',
  'internet-positif.org',
  'trustpositif.kominfo.go.id',
  'trustpositif.komdigi.go.id',
  'aduankonten.id',
  'uzone.id',
  'nawala.org',
  'blockpage.id',
];

const BLOCK_KEYWORDS = [
  'internetpositif',
  'internet-positif',
  'trustpositif',
  'aduankonten',
];

const BLOCK_PHRASES = [
  'internet positif',
  'internetpositif',
  'trustpositif',
  'konten negatif',
  'situs ini diblokir',
  'situs yang anda akses',
  'diblokir oleh',
  'telah diblokir',
  'this site is blocked',
  'has been blocked',
  'you have been blocked',
  'not available in your country',
  'not available in your region',
  'unavailable for legal reasons',
  'restricted in your country',
  'restricted in your region',
];

// Only HTTP 451 explicitly signals legal/geo/censorship blocking on its own.
// 403/406 are commonly WAF/bot/login responses and must also match looksBlocked text.
export const BLOCK_STATUS = new Set([451]);
export const SOFT_BLOCK_STATUS = new Set([403, 406]);

const MAX_BLOCK_PROBE_LENGTH = 1200;

export class Router {
  private rules: Record<string, Mode>;
  private learned: Set<string>;
  private store: Store;
  private prefs: PrefsData;

  constructor(store: Store, prefs: PrefsData) {
    this.store = store;
    this.prefs = prefs;
    this.rules = store.loadRules();
    this.learned = new Set(
      Array.from(store.loadLearned())
        .map((h) => this.norm(h))
        .filter((h) => this.isValidLearnableHost(h))
    );
  }

  updatePrefs(prefs: PrefsData): void {
    this.prefs = prefs;
  }

  norm(host: string | null | undefined): string {
    return (host ?? '')
      .trim()
      .toLowerCase()
      .replace(/^\[|\]$/g, '')
      .replace(/:\d+$/, '')
      .replace(/\.+$/, '')
      .replace(/^www\./, '');
  }

  private isValidLearnableHost(host: string): boolean {
    if (!host || !host.includes('.')) return false;
    if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return false;
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return false;
    if (host.includes(':')) return false;
    return true;
  }

  private chain(host: string): string[] {
    const out: string[] = [];
    let current = host;
    while (current) {
      out.push(current);
      const dot = current.indexOf('.');
      if (dot < 0) break;
      current = current.slice(dot + 1);
    }
    return out;
  }

  modeFor(host: string | null | undefined): Mode {
    for (const h of this.chain(this.norm(host))) {
      if (this.rules[h]) return this.rules[h];
    }
    return 'AUTO';
  }

  isLearned(host: string | null | undefined): boolean {
    return this.chain(this.norm(host)).some((h) => this.learned.has(h));
  }

  routeFor(host: string | null | undefined, proxyAllOverride?: boolean): Route {
    const useProxyAll = proxyAllOverride ?? this.prefs.proxyAll;
    if (useProxyAll) return 'PROXY';
    switch (this.modeFor(host)) {
      case 'PROXY':
        return 'PROXY';
      case 'DIRECT':
        return 'DIRECT';
      case 'AUTO':
        return this.prefs.autoRoute && this.isLearned(host) ? 'PROXY' : 'DIRECT';
    }
  }

  canLearn(host: string | null | undefined, proxyAllOverride?: boolean): boolean {
    const h = this.norm(host);
    const useProxyAll = proxyAllOverride ?? this.prefs.proxyAll;
    return (
      this.isValidLearnableHost(h) &&
      this.prefs.autoRoute &&
      !useProxyAll &&
      this.modeFor(h) === 'AUTO' &&
      !this.isLearned(h)
    );
  }

  learn(host: string | null | undefined): void {
    const h = this.norm(host);
    if (!this.isValidLearnableHost(h)) return;
    this.learned.add(h);
    this.store.saveLearned(this.learned);
  }

  forget(host: string | null | undefined): void {
    const h = this.norm(host);
    let changed = false;
    for (const item of Array.from(this.learned)) {
      if (h === item || h.endsWith(`.${item}`)) {
        this.learned.delete(item);
        changed = true;
      }
    }
    if (changed) this.store.saveLearned(this.learned);
  }

  clearLearned(): void {
    if (this.learned.size === 0) return;
    this.learned.clear();
    this.store.saveLearned(this.learned);
  }

  setMode(host: string | null | undefined, mode: Mode): void {
    const h = this.norm(host);
    if (!h) return;
    if (mode === 'AUTO') {
      delete this.rules[h];
      this.learned.delete(h);
      this.store.saveLearned(this.learned);
    } else {
      this.rules[h] = mode;
      this.learned.delete(h);
      this.store.saveLearned(this.learned);
    }
    this.store.saveRules(this.rules);
  }

  learnedCount(): number {
    return this.learned.size;
  }

  entries(): RuleEntry[] {
    const out: RuleEntry[] = [];
    for (const [host, mode] of Object.entries(this.rules)) {
      out.push({ host, mode, learned: false });
    }
    for (const host of this.learned) {
      if (!this.rules[host]) {
        out.push({ host, mode: 'PROXY', learned: true });
      }
    }
    return out.sort((a, b) => a.host.localeCompare(b.host));
  }

  isBlockPage(host: string | null | undefined): boolean {
    const h = this.norm(host);
    if (!h) return false;
    if (BLOCK_HOSTS.some((item) => h === item || h.endsWith(`.${item}`))) return true;
    const labels = h.split('.');
    return labels.some((label) => BLOCK_KEYWORDS.includes(label));
  }

  looksBlocked(text: string | null | undefined, rawTextLength?: number): boolean {
    if (typeof rawTextLength === 'number' && rawTextLength > MAX_BLOCK_PROBE_LENGTH) {
      return false;
    }
    const t = (text ?? '').toLowerCase().trim();
    if (!t) return false;
    return BLOCK_PHRASES.some((phrase) => t.includes(phrase));
  }
}
