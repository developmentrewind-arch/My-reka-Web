import { Mode, PrefsData, Route, RuleEntry } from '../types';
import { Store } from './store';

const BLOCK_HOSTS = [
  'internetpositif',
  'internet-positif',
  'trustpositif',
  'blockpage',
  'uzone.id',
  'nawala',
  'aduankonten',
];

const BLOCK_PREFIXES = ['block.', 'blocked.', 'blokir.', 'positif.'];

const BLOCK_PHRASES = [
  'internet positif',
  'internetpositif',
  'trustpositif',
  'konten negatif',
  'situs ini diblokir',
  'situs yang anda akses',
  'diblokir oleh',
  'telah diblokir',
  'komdigi',
  'kominfo',
  'nawala',
  'this site is blocked',
  'has been blocked',
  'you have been blocked',
  'not available in your country',
  'not available in your region',
  'unavailable for legal reasons',
  'access denied',
  'restricted in your',
];

export const BLOCK_STATUS = new Set([403, 406, 451]);

export class Router {
  private rules: Record<string, Mode>;
  private learned: Set<string>;
  private store: Store;
  private prefs: PrefsData;

  constructor(store: Store, prefs: PrefsData) {
    this.store = store;
    this.prefs = prefs;
    this.rules = store.loadRules();
    this.learned = store.loadLearned();
  }

  updatePrefs(prefs: PrefsData): void {
    this.prefs = prefs;
  }

  norm(host: string | null | undefined): string {
    return (host ?? '').toLowerCase().replace(/^www\./, '');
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

  routeFor(host: string | null | undefined): Route {
    if (this.prefs.proxyAll) return 'PROXY';
    switch (this.modeFor(host)) {
      case 'PROXY':
        return 'PROXY';
      case 'DIRECT':
        return 'DIRECT';
      case 'AUTO':
        return this.prefs.autoRoute && this.isLearned(host) ? 'PROXY' : 'DIRECT';
    }
  }

  canLearn(host: string | null | undefined): boolean {
    return (
      this.prefs.autoRoute &&
      !this.prefs.proxyAll &&
      this.modeFor(host) === 'AUTO' &&
      !this.isLearned(host)
    );
  }

  learn(host: string | null | undefined): void {
    const h = this.norm(host);
    if (!h) return;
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

  setMode(host: string | null | undefined, mode: Mode): void {
    const h = this.norm(host);
    if (!h) return;
    if (mode === 'AUTO') {
      delete this.rules[h];
      this.learned.delete(h);
      this.store.saveLearned(this.learned);
    } else {
      this.rules[h] = mode;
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
    const h = (host ?? '').toLowerCase();
    return (
      BLOCK_HOSTS.some((item) => h.includes(item)) ||
      BLOCK_PREFIXES.some((prefix) => h.startsWith(prefix))
    );
  }

  looksBlocked(text: string | null | undefined): boolean {
    const t = (text ?? '').toLowerCase().trim();
    if (!t) return false;
    return BLOCK_PHRASES.some((phrase) => t.includes(phrase));
  }
}
