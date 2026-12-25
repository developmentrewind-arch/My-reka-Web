export type Mode = 'AUTO' | 'PROXY' | 'DIRECT';
export type Route = 'DIRECT' | 'PROXY';

export interface Bookmark {
  title: string;
  url: string;
  fav: boolean;
}

export interface Visit {
  title: string;
  url: string;
  time: number;
}

export interface DownloadItem {
  id: string;
  name: string;
  url: string;
  viaProxy: boolean;
  path: string;
  status: 'queued' | 'downloading' | 'paused' | 'complete';
  downloaded: number;
  total: number;
}

export interface UserScript {
  id: string;
  name: string;
  match: string;
  code: string;
  enabled: boolean;
  atStart: boolean;
  builtin: boolean;
  description?: string;
  category?: string;
  note?: string;
}

export interface BrowserProfile {
  id: string;
  name: string;
}

export interface Tab {
  id: string;
  profileId: string | null;
  profileLabel: string | null;
  title: string;
  url: string;
  isStart: boolean;
  loaded: boolean;
  loading: boolean;
  progress: number;
  desktop: boolean;
  retried: boolean;
  pendingUrl: string | null;
  errorUrl: string | null;
  errorMessage: string | null;
  htmlContent: string | null;
  history: string[];
  historyIndex: number;
  readerActive: boolean;
  readerHtml: string | null;
  lastRoute?: Route | null;
}

export interface PrefsData {
  adBlock: boolean;
  httpsOnly: boolean;
  sendDnt: boolean;
  autoRoute: boolean;
  proxyAll: boolean;
  proxyUrl: string;
  searchEngine: number;
  textZoom: number;
  forceZoom: boolean;
  highContrast: boolean;
  looseText: boolean;
  ramSaver: boolean;
  clearOnExit: boolean;
  safeBrowsing: boolean;
  suPin: string;
  suProfiles: string;
  suProxyRestore: string;
  suStrictProxy: boolean;
  uaMode: number;
  debugWeb: boolean;
  noCache: boolean;
  systemAutofill: boolean;
  miniPlayer: boolean;
  routerHost: string;
}

export interface RuleEntry {
  host: string;
  mode: Mode;
  learned: boolean;
}

export interface ExtHit {
  id: string;
  name: string;
  desc: string;
  installs: number;
  codeUrl: string;
}

export const APP_VERSION = '2.1.0';
export const DEFAULT_PROXY = 'socks5://127.0.0.1:9050';
export const DEFAULT_SUPER_USER_PROFILE = 'modesl-superuser';

export const ENGINES: Array<{ name: string; template: string }> = [
  { name: 'DuckDuckGo', template: 'https://duckduckgo.com/?q=' },
  { name: 'Google', template: 'https://www.google.com/search?q=' },
  { name: 'Bing', template: 'https://www.bing.com/search?q=' },
  { name: 'Brave', template: 'https://search.brave.com/search?q=' },
  { name: 'Ecosia', template: 'https://www.ecosia.org/search?q=' },
];

export const UA_NAMES = [
  'Bawaan (Android)',
  'Desktop Windows (Chrome)',
  'iPhone (Safari)',
];

export const WIN_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
export const IOS_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
export const DESKTOP_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export const PROXY_PRESETS: Array<{ name: string; url: string }> = [
  { name: 'Orbot (Tor)', url: 'socks5://127.0.0.1:9050' },
  { name: 'Cloudflare WARP (mode proxy)', url: 'socks5://127.0.0.1:40000' },
  { name: 'Clash / V2Ray lokal', url: 'socks5://127.0.0.1:7890' },
];

export const TILE_COLORS = [
  '#5856D6',
  '#FF9500',
  '#34C759',
  '#FF2D55',
  '#007AFF',
  '#AF52DE',
  '#5AC8FA',
  '#FF3B30',
];
