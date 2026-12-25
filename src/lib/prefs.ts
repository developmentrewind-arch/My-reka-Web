import { DEFAULT_PROXY, PrefsData } from '../types';

const STORAGE_KEY = 'modesl_prefs';

export const DEFAULT_PREFS: PrefsData = {
  adBlock: true,
  httpsOnly: true,
  sendDnt: true,
  autoRoute: true,
  proxyAll: false,
  proxyUrl: DEFAULT_PROXY,
  searchEngine: 0,
  textZoom: 100,
  forceZoom: false,
  highContrast: false,
  looseText: false,
  ramSaver: true,
  clearOnExit: false,
  safeBrowsing: false,
  suPin: '',
  suProfiles: '',
  suProxyRestore: '',
  suStrictProxy: false,
  uaMode: 0,
  debugWeb: false,
  noCache: false,
  systemAutofill: true,
  miniPlayer: false,
  routerHost: '192.168.100.1',
};

export function loadPrefs(): PrefsData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<PrefsData>;
    return { ...DEFAULT_PREFS, ...parsed };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: PrefsData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}
