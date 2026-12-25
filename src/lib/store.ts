import { Bookmark, DownloadItem, Mode, UserScript, Visit } from '../types';

const DEFAULT_BOOKMARKS: Bookmark[] = [
  { title: 'DuckDuckGo', url: 'https://duckduckgo.com', fav: true },
  { title: 'Wikipedia', url: 'https://id.wikipedia.org', fav: true },
  { title: 'YouTube', url: 'https://m.youtube.com', fav: true },
  { title: 'GitHub', url: 'https://github.com', fav: true },
  { title: 'Google', url: 'https://www.google.com', fav: true },
];

export class Store {
  private readonly ns: string;

  constructor(name = 'modesl_data') {
    this.ns = name;
  }

  private key(k: string): string {
    return `${this.ns}:${k}`;
  }

  private readJson<T>(k: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(this.key(k));
      if (raw === null) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  private writeJson(k: string, value: unknown): void {
    try {
      localStorage.setItem(this.key(k), JSON.stringify(value));
    } catch {
      // ignore storage errors
    }
  }

  // ------------------------------------------------------------ Markah
  bookmarks(): Bookmark[] {
    if (localStorage.getItem(this.key('bookmarks')) === null) {
      this.saveBookmarks(DEFAULT_BOOKMARKS);
      return DEFAULT_BOOKMARKS.map((b) => ({ ...b }));
    }
    const list = this.readJson<Bookmark[]>('bookmarks', []);
    return Array.isArray(list) ? list : [];
  }

  saveBookmarks(list: Bookmark[]): void {
    this.writeJson('bookmarks', list);
  }

  addBookmark(title: string, url: string, fav: boolean): void {
    const list = this.bookmarks().filter((b) => b.url !== url);
    list.unshift({ title: title.trim() || url, url, fav });
    this.saveBookmarks(list);
  }

  removeBookmark(url: string): void {
    const list = this.bookmarks().filter((b) => b.url !== url);
    this.saveBookmarks(list);
  }

  // ------------------------------------------------------------ Riwayat
  visits(): Visit[] {
    const list = this.readJson<Visit[]>('history', []);
    return Array.isArray(list) ? list : [];
  }

  private saveVisits(list: Visit[]): void {
    this.writeJson('history', list);
  }

  addVisit(title: string, url: string): void {
    const list = this.visits().filter((v) => v.url !== url);
    list.unshift({ title, url, time: Date.now() });
    this.saveVisits(list.slice(0, 300));
  }

  removeVisit(url: string): void {
    this.saveVisits(this.visits().filter((v) => v.url !== url));
  }

  clearHistory(): void {
    localStorage.removeItem(this.key('history'));
  }

  // ------------------------------------------------------------ Unduhan
  downloads(): DownloadItem[] {
    const list = this.readJson<DownloadItem[]>('downloads', []);
    return Array.isArray(list) ? list : [];
  }

  saveDownload(item: DownloadItem): void {
    const list = this.downloads();
    const idx = list.findIndex((d) => d.id === item.id);
    if (idx >= 0) list[idx] = item;
    else list.unshift(item);
    this.writeJson('downloads', list);
  }

  removeDownload(id: string): void {
    this.writeJson(
      'downloads',
      this.downloads().filter((d) => d.id !== id)
    );
  }

  // ------------------------------------------------------------ Sesi tab
  saveSession(urls: string[], index: number): void {
    this.writeJson('session', { urls, idx: index });
  }

  session(): { urls: string[]; idx: number } {
    const s = this.readJson<{ urls?: string[]; idx?: number }>('session', {});
    return {
      urls: Array.isArray(s.urls) ? s.urls : [],
      idx: typeof s.idx === 'number' ? s.idx : 0,
    };
  }

  // ------------------------------------------------------------ Aturan situs
  loadRules(): Record<string, Mode> {
    const raw = this.readJson<Record<string, string>>('rules', {});
    const out: Record<string, Mode> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (v === 'AUTO' || v === 'PROXY' || v === 'DIRECT') {
        out[k] = v;
      }
    }
    return out;
  }

  saveRules(rules: Record<string, Mode>): void {
    this.writeJson('rules', rules);
  }

  loadLearned(): Set<string> {
    const arr = this.readJson<string[]>('learned', []);
    return new Set(Array.isArray(arr) ? arr : []);
  }

  saveLearned(learned: Set<string>): void {
    this.writeJson('learned', Array.from(learned));
  }

  // ------------------------------------------------------------ Ekstensi
  builtinEnabled(id: string, def: boolean): boolean {
    const bi = this.readJson<Record<string, boolean>>('bi', {});
    return typeof bi[id] === 'boolean' ? bi[id] : def;
  }

  setBuiltinEnabled(id: string, v: boolean): void {
    const bi = this.readJson<Record<string, boolean>>('bi', {});
    bi[id] = v;
    this.writeJson('bi', bi);
  }

  userScripts(): UserScript[] {
    const arr = this.readJson<UserScript[]>('scripts', []);
    return Array.isArray(arr) ? arr.map((s) => ({ ...s, builtin: false })) : [];
  }

  saveUserScripts(list: UserScript[]): void {
    this.writeJson(
      'scripts',
      list.map((s) => ({
        id: s.id,
        name: s.name,
        match: s.match,
        code: s.code,
        enabled: s.enabled,
        atStart: s.atStart,
      }))
    );
  }
}

export const defaultStore = new Store('modesl_data');

const profileStoreCache = new Map<string, Store>();
export function storeForProfile(profileId: string | null): Store {
  if (!profileId) return defaultStore;
  let s = profileStoreCache.get(profileId);
  if (!s) {
    s = new Store(`modesl_profile_${profileId}`);
    profileStoreCache.set(profileId, s);
  }
  return s;
}
