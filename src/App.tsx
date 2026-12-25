import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomBar } from './components/BottomBar';
import { DialogModal, ModalState } from './components/DialogModal';
import { ExtensionResultsSheet, ExtensionsSheet } from './components/ExtensionsSheet';
import { LibrarySheet } from './components/LibrarySheet';
import { PageMenuSheet } from './components/PageMenuSheet';
import { RulesSheet } from './components/RulesSheet';
import { SettingsSheet } from './components/SettingsSheet';
import { StartPage } from './components/StartPage';
import { RequestLogSheet, SuperUserSheet } from './components/SuperUserSheet';
import { TabsModal } from './components/TabsModal';
import { WebViewport } from './components/WebViewport';
import { adBlocker, COSMETIC_SCRIPT } from './lib/adblocker';
import { loadPrefs, savePrefs } from './lib/prefs';
import { BLOCK_STATUS, Router } from './lib/router';
import { RTC_JS, ScriptManager, VIDEO_MINI_PLAYER_JS } from './lib/scripts';
import { defaultStore, storeForProfile } from './lib/store';
import {
  APP_VERSION,
  Bookmark,
  BrowserProfile,
  DEFAULT_SUPER_USER_PROFILE,
  DESKTOP_UA,
  DownloadItem,
  ENGINES,
  ExtHit,
  IOS_UA,
  Mode,
  PROXY_PRESETS,
  PrefsData,
  Route,
  Tab,
  UA_NAMES,
  UserScript,
  WIN_UA,
} from './types';

function makeId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `t_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function createTab(profile: BrowserProfile | null = null, url = ''): Tab {
  return {
    id: makeId(),
    profileId: profile?.id ?? null,
    profileLabel: profile?.name ?? null,
    title: '',
    url,
    isStart: !url,
    loaded: false,
    loading: false,
    progress: 0,
    desktop: false,
    retried: false,
    pendingUrl: null,
    errorUrl: null,
    errorMessage: null,
    htmlContent: null,
    history: url ? [url] : [],
    historyIndex: url ? 0 : -1,
    readerActive: false,
    readerHtml: null,
  };
}

function hostOf(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).host || null;
  } catch {
    return null;
  }
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function parseVersionParts(value: string): number[] | null {
  const normalized = value.trim().replace(/^v/i, '');
  if (!/^\d+(\.\d+)*$/.test(normalized)) return null;
  return normalized.split('.').map((n) => Number(n));
}

function isNewerTag(tag: string, installed: string): boolean {
  const tagParts = parseVersionParts(tag);
  const installedParts = parseVersionParts(installed);
  if (!tagParts || !installedParts) return true;
  const max = Math.max(tagParts.length, installedParts.length);
  for (let i = 0; i < max; i++) {
    const a = tagParts[i] ?? 0;
    const b = installedParts[i] ?? 0;
    if (a !== b) return a > b;
  }
  return false;
}

export function App() {
  const [prefs, setPrefs] = useState<PrefsData>(() => {
    const p = loadPrefs();
    if (p.suProxyRestore) {
      p.proxyAll = p.suProxyRestore === '1';
      p.suProxyRestore = '';
      savePrefs(p);
    }
    return p;
  });

  const routerRef = useRef<Router>(new Router(defaultStore, prefs));
  routerRef.current.updatePrefs(prefs);
  const scriptsRef = useRef<ScriptManager>(new ScriptManager(defaultStore));

  const [tabs, setTabs] = useState<Tab[]>(() => {
    const saved = defaultStore.session();
    if (saved.urls.length === 0) return [createTab(null)];
    return saved.urls.map((u) => createTab(null, u));
  });
  const [activeTabId, setActiveTabId] = useState<string>(() => {
    const saved = defaultStore.session();
    if (saved.urls.length === 0) return '';
    return '';
  });

  // Ensure activeTabId always points to a valid tab
  const currentTab = useMemo(() => {
    return tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  }, [tabs, activeTabId]);

  useEffect(() => {
    if (!activeTabId && tabs.length > 0) {
      const saved = defaultStore.session();
      const idx = Math.min(Math.max(0, saved.idx), tabs.length - 1);
      setActiveTabId(tabs[idx].id);
    }
  }, [activeTabId, tabs]);

  const [route, setRoute] = useState<Route>('DIRECT');
  const [blockedCount, setBlockedCount] = useState(0);
  const [storeVersion, setStoreVersion] = useState(0);
  const bumpStore = useCallback(() => setStoreVersion((v) => v + 1), []);

  const [suUnlocked, setSuUnlocked] = useState(false);
  const [proxyAllBeforeSu, setProxyAllBeforeSu] = useState<boolean | null>(null);
  const [reqLogs, setReqLogs] = useState<string[]>([]);

  const [speaking, setSpeaking] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findStatus, setFindStatus] = useState('');

  // Sheets & Modals
  const [tabsOpen, setTabsOpen] = useState(false);
  const [pageMenuOpen, setPageMenuOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [extensionsOpen, setExtensionsOpen] = useState(false);
  const [extResults, setExtResults] = useState<{ title: string; hits: ExtHit[] } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [superUserOpen, setSuperUserOpen] = useState(false);
  const [requestLogOpen, setRequestLogOpen] = useState(false);
  const [modal, setModal] = useState<ModalState>(null);

  const [snackMsg, setSnackMsg] = useState<string | null>(null);
  const snackTimer = useRef<number | null>(null);
  const addressRef = useRef<HTMLInputElement | null>(null);
  const iframeRefs = useRef<Record<string, HTMLIFrameElement | null>>({});

  const snack = useCallback((msg: string) => {
    setSnackMsg(msg);
    if (snackTimer.current) window.clearTimeout(snackTimer.current);
    snackTimer.current = window.setTimeout(() => setSnackMsg(null), 3400);
  }, []);

  const updatePref = useCallback(<K extends keyof PrefsData>(key: K, value: PrefsData[K]) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value };
      savePrefs(next);
      return next;
    });
  }, []);

  // Load initial blocklist
  useEffect(() => {
    adBlocker.load();
  }, []);

  // Save regular session
  useEffect(() => {
    const regular = tabs.filter((t) => !t.profileId);
    const idx = Math.max(0, regular.findIndex((t) => t.id === currentTab?.id));
    defaultStore.saveSession(
      regular.map((t) => (t.isStart ? '' : t.url)),
      idx
    );
  }, [tabs, currentTab?.id]);

  // Clear on exit if enabled
  useEffect(() => {
    const onUnload = () => {
      if (prefs.clearOnExit) {
        defaultStore.clearHistory();
      }
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [prefs.clearOnExit]);

  const currentStore = useMemo(
    () => storeForProfile(currentTab?.profileId ?? null),
    [currentTab?.profileId, storeVersion]
  );

  const profileList = useCallback((): BrowserProfile[] => {
    try {
      const arr = JSON.parse(prefs.suProfiles) as BrowserProfile[];
      if (Array.isArray(arr) && arr.length > 0) return arr;
    } catch {
      // fall through
    }
    const initial: BrowserProfile[] = [
      { id: DEFAULT_SUPER_USER_PROFILE, name: 'Super User' },
    ];
    updatePref('suProfiles', JSON.stringify(initial));
    return initial;
  }, [prefs.suProfiles, updatePref]);

  const saveProfileList = useCallback(
    (profiles: BrowserProfile[]) => {
      updatePref('suProfiles', JSON.stringify(profiles));
    },
    [updatePref]
  );

  const uaFor = useCallback(
    (desktop: boolean): string => {
      if (desktop) return prefs.uaMode === 1 ? WIN_UA : DESKTOP_UA;
      if (prefs.uaMode === 1) return WIN_UA;
      if (prefs.uaMode === 2) return IOS_UA;
      return navigator.userAgent;
    },
    [prefs.uaMode]
  );

  const toUrl = useCallback(
    (input: string): string | null => {
      const s = input.trim();
      if (!s) return null;
      if (s.startsWith('https://')) return s;
      if (s.startsWith('http://')) {
        return prefs.httpsOnly ? 'https://' + s.slice('http://'.length) : s;
      }
      if (s.includes(' ') || (!s.includes('.') && !s.startsWith('localhost'))) {
        const engine = ENGINES[Math.min(Math.max(0, prefs.searchEngine), ENGINES.length - 1)];
        return engine.template + encodeURIComponent(s);
      }
      return `https://${s}`;
    },
    [prefs.httpsOnly, prefs.searchEngine]
  );

  const updateTab = useCallback((tabId: string, updater: (t: Tab) => Tab) => {
    setTabs((prev) => prev.map((t) => (t.id === tabId ? updater(t) : t)));
  }, []);

  const checkProxyReachable = useCallback(async (proxyUrl: string): Promise<boolean> => {
    try {
      const resp = await fetch('/api/proxy/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proxyUrl }),
      });
      if (!resp.ok) return false;
      const data = (await resp.json()) as { reachable?: boolean };
      return Boolean(data.reachable);
    } catch {
      return false;
    }
  }, []);

  const go = useCallback(
    async (tabId: string, rawUrl: string, pushHistory = true, desktopOverride?: boolean) => {
      const tabSnapshot = tabs.find((t) => t.id === tabId);
      const desktop = desktopOverride ?? tabSnapshot?.desktop ?? false;
      const retried = tabSnapshot?.retried ?? false;

      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        snack('Alamat tidak valid');
        return;
      }

      const host = parsed.host;
      const pathAndQuery = parsed.pathname + parsed.search;

      // AdBlocker main-frame check
      if (prefs.adBlock && adBlocker.isAdUrl(host, pathAndQuery)) {
        setBlockedCount(adBlocker.incrementBlocked(1));
        snack('Alamat iklan/pelacak diblokir');
        return;
      }

      if (routerRef.current.isBlockPage(host)) {
        const reachable = await checkProxyReachable(prefs.proxyUrl);
        if (reachable) {
          routerRef.current.learn(host);
          bumpStore();
          snack('Situs diblokir. Dialihkan otomatis lewat proxy.');
        } else {
          snack('Situs ini tampaknya diblokir. Sambungkan proxy (mis. Orbot) agar dibuka otomatis.');
          return;
        }
      }

      const targetRoute = routerRef.current.routeFor(host);
      setRoute(targetRoute);

      if (prefs.debugWeb) {
        setReqLogs((prev) =>
          [`GET ${host}${parsed.pathname.slice(0, 60)}`, ...prev].slice(0, 80)
        );
      }

      updateTab(tabId, (t) => {
        let nextHistory = t.history;
        let nextIdx = t.historyIndex;
        if (pushHistory && t.history[t.historyIndex] !== rawUrl) {
          nextHistory = [...t.history.slice(0, t.historyIndex + 1), rawUrl];
          nextIdx = nextHistory.length - 1;
        }
        return {
          ...t,
          url: rawUrl,
          pendingUrl: rawUrl,
          errorUrl: null,
          errorMessage: null,
          isStart: false,
          loaded: true,
          loading: true,
          progress: 25,
          readerActive: false,
          readerHtml: null,
          history: nextHistory,
          historyIndex: nextIdx,
        };
      });

      const earlyScripts = scriptsRef.current
        .forPage(host, true)
        .map((s) => scriptsRef.current.wrap(s));
      const lateScripts = scriptsRef.current
        .forPage(host, false)
        .map((s) => scriptsRef.current.wrap(s));

      try {
        const resp = await fetch('/api/browse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: rawUrl,
            userAgent: uaFor(desktop),
            sendDnt: prefs.sendDnt,
            noCache: prefs.noCache,
            textZoom: prefs.textZoom,
            highContrast: prefs.highContrast,
            looseText: prefs.looseText,
            cosmeticScript: prefs.adBlock ? COSMETIC_SCRIPT : '',
            miniPlayerScript: VIDEO_MINI_PLAYER_JS,
            rtcScript: targetRoute === 'PROXY' ? RTC_JS : '',
            earlyScripts,
            lateScripts,
          }),
        });

        const data = (await resp.json()) as {
          finalUrl?: string;
          status?: number;
          title?: string;
          html?: string;
          textSample?: string;
          error?: string;
        };

        if (!resp.ok || !data.html) {
          throw new Error(data.error || `HTTP ${resp.status}`);
        }

        const finalUrl = data.finalUrl || rawUrl;
        const finalHost = hostOf(finalUrl);
        const statusCode = data.status ?? 200;

        const looksBlocked =
          BLOCK_STATUS.has(statusCode) ||
          routerRef.current.isBlockPage(finalHost) ||
          routerRef.current.looksBlocked(data.textSample);

        if (targetRoute === 'DIRECT' && looksBlocked && !retried && routerRef.current.canLearn(host)) {
          const ok = await checkProxyReachable(prefs.proxyUrl);
          if (ok) {
            routerRef.current.learn(host);
            bumpStore();
            snack('Situs diblokir. Dialihkan otomatis lewat proxy.');
            updateTab(tabId, (t) => ({ ...t, retried: true }));
            go(tabId, finalUrl, false, desktop);
            return;
          } else {
            snack('Situs ini tampaknya diblokir. Sambungkan proxy (mis. Orbot) agar dibuka otomatis.');
          }
        } else if (targetRoute === 'PROXY' && retried && looksBlocked) {
          routerRef.current.forget(host);
          bumpStore();
        }

        const pageTitle = data.title || finalHost || finalUrl;
        updateTab(tabId, (t) => ({
          ...t,
          url: finalUrl,
          title: pageTitle,
          htmlContent: data.html ?? '',
          loading: false,
          progress: 100,
          errorUrl: null,
          errorMessage: null,
        }));

        if (finalUrl.startsWith('http')) {
          storeForProfile(tabSnapshot?.profileId ?? null).addVisit(pageTitle, finalUrl);
          bumpStore();
        }
      } catch (err) {
        if (targetRoute === 'DIRECT' && !retried && routerRef.current.canLearn(host)) {
          const ok = await checkProxyReachable(prefs.proxyUrl);
          if (ok) {
            routerRef.current.learn(host);
            bumpStore();
            snack('Situs diblokir. Dialihkan otomatis lewat proxy.');
            updateTab(tabId, (t) => ({ ...t, retried: true }));
            go(tabId, rawUrl, false, desktop);
            return;
          }
        }

        if (targetRoute === 'PROXY' && tabSnapshot?.profileId && !prefs.suStrictProxy && prefs.proxyAll) {
          updatePref('proxyAll', false);
          snack('Proxy tidak merespons. Super User dialihkan ke koneksi langsung (IP asli tidak disamarkan).');
          go(tabId, rawUrl, false, desktop);
          return;
        }

        const msg =
          targetRoute === 'PROXY'
            ? 'Gagal lewat proxy. Pastikan Orbot atau proxy Anda tersambung (Pengaturan → Akses otomatis).'
            : `Periksa koneksi internet. Bila situs diblokir, atur proxy di Pengaturan → Akses otomatis. (${
                err instanceof Error ? err.message : 'Gagal memuat'
              })`;

        updateTab(tabId, (t) => ({
          ...t,
          loading: false,
          progress: 0,
          errorUrl: rawUrl,
          errorMessage: msg,
        }));
      }
    },
    [
      tabs,
      prefs.adBlock,
      prefs.proxyUrl,
      prefs.debugWeb,
      prefs.sendDnt,
      prefs.noCache,
      prefs.textZoom,
      prefs.highContrast,
      prefs.looseText,
      prefs.suStrictProxy,
      prefs.proxyAll,
      uaFor,
      checkProxyReachable,
      updateTab,
      updatePref,
      bumpStore,
      snack,
    ]
  );

  // Restore active tab if it had a saved URL and isn't loaded yet
  useEffect(() => {
    if (currentTab && !currentTab.isStart && !currentTab.loaded && !currentTab.loading && currentTab.url) {
      go(currentTab.id, currentTab.url, false);
    }
  }, [currentTab, go]);

  const navigate = useCallback(
    (input: string) => {
      if (!currentTab) return;
      const url = toUrl(input);
      if (!url) return;
      updateTab(currentTab.id, (t) => ({ ...t, retried: false }));
      go(currentTab.id, url);
    },
    [currentTab, toUrl, updateTab, go]
  );

  const newTab = useCallback(
    (select = true, profileOverride?: BrowserProfile | null, url = '') => {
      const profile =
        profileOverride !== undefined
          ? profileOverride
          : currentTab?.profileId
          ? { id: currentTab.profileId, name: currentTab.profileLabel || 'Profil' }
          : null;
      const t = createTab(profile, url);
      setTabs((prev) => [...prev, t]);
      if (select) setActiveTabId(t.id);
      if (url) {
        setTimeout(() => go(t.id, url, false), 0);
      }
      return t;
    },
    [currentTab, go]
  );

  const closeTab = useCallback(
    (tabToClose: Tab) => {
      setTabs((prev) => {
        const idx = prev.findIndex((t) => t.id === tabToClose.id);
        if (idx < 0) return prev;
        const next = prev.filter((t) => t.id !== tabToClose.id);
        if (next.length === 0) {
          const fresh = createTab(null);
          setActiveTabId(fresh.id);
          return [fresh];
        }
        if (tabToClose.id === currentTab?.id) {
          const sameProfile = next.filter((t) => t.profileId === tabToClose.profileId);
          if (sameProfile.length > 0) {
            const pick = sameProfile[Math.min(idx, sameProfile.length - 1)];
            setActiveTabId(pick.id);
          } else {
            if (tabToClose.profileId) setSuUnlocked(false);
            const fallback = next.find((t) => !t.profileId) ?? next[0];
            setActiveTabId(fallback.id);
          }
        }
        return next;
      });
    },
    [currentTab?.id]
  );

  const shareText = useCallback(
    async (text: string) => {
      if (navigator.share) {
        try {
          await navigator.share({ url: text, text });
          return;
        } catch {
          // fallback to copy
        }
      }
      await navigator.clipboard?.writeText(text);
      snack('Tautan disalin');
    },
    [snack]
  );

  const triggerDownload = useCallback(
    (url: string, name?: string) => {
      if (!url.startsWith('http')) {
        snack('Jenis unduhan ini belum didukung');
        return;
      }
      let fileName = name;
      if (!fileName) {
        try {
          const p = new URL(url).pathname.split('/').pop();
          fileName = p || 'download';
        } catch {
          fileName = 'download';
        }
      }
      const id = makeId();
      const viaProxy = route === 'PROXY';
      const item: DownloadItem = {
        id,
        name: fileName,
        url,
        viaProxy,
        path: '',
        status: 'complete',
        downloaded: 0,
        total: 0,
      };
      currentStore.saveDownload(item);
      bumpStore();
      snack(`Mengunduh ${fileName}`);
      const a = document.createElement('a');
      a.href = `/api/download?url=${encodeURIComponent(url)}`;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    },
    [route, currentStore, bumpStore, snack]
  );

  // Listen to postMessage events from active iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as Record<string, unknown> | null;
      if (!data || typeof data.type !== 'string') return;
      if (!currentTab) return;

      if (data.type === 'modesl:navigate' && typeof data.url === 'string') {
        if (data.newTab) {
          newTab(true, undefined, data.url);
        } else {
          go(currentTab.id, data.url);
        }
      } else if (data.type === 'modesl:title' && typeof data.title === 'string') {
        if (data.title.trim()) {
          updateTab(currentTab.id, (t) => ({ ...t, title: String(data.title) }));
        }
      } else if (data.type === 'modesl:find-count') {
        const curNum = Number(data.current ?? 0);
        const totalNum = Number(data.total ?? 0);
        setFindStatus(totalNum === 0 ? '0' : `${curNum}/${totalNum}`);
      } else if (data.type === 'modesl:reader-result') {
        if (data.ok && typeof data.html === 'string') {
          updateTab(currentTab.id, (t) => ({
            ...t,
            readerActive: true,
            readerHtml: String(data.html),
            title: String(data.title || t.title),
          }));
        } else {
          snack('Tidak ditemukan artikel di halaman ini');
        }
      } else if (data.type === 'modesl:text-result' && typeof data.text === 'string') {
        const text = data.text.trim();
        if (!text) {
          snack('Tidak ada teks untuk dibacakan');
          return;
        }
        if (typeof window.speechSynthesis === 'undefined') {
          snack('Mesin suara (text-to-speech) tidak tersedia');
          return;
        }
        window.speechSynthesis.cancel();
        const chunks: string[] = [];
        let rest = text;
        while (rest.length > 3500) {
          let cut = rest.lastIndexOf('. ', 3500);
          if (cut < 1000) cut = rest.lastIndexOf(' ', 3500);
          if (cut < 1) cut = 3500;
          chunks.push(rest.slice(0, cut + 1));
          rest = rest.slice(cut + 1).trim();
        }
        if (rest) chunks.push(rest);
        setSpeaking(true);
        chunks.forEach((chunk, idx) => {
          const utt = new SpeechSynthesisUtterance(chunk);
          utt.lang = navigator.language || 'id-ID';
          if (idx === chunks.length - 1) {
            utt.onend = () => setSpeaking(false);
            utt.onerror = () => setSpeaking(false);
          }
          window.speechSynthesis.speak(utt);
        });
        snack('Membacakan halaman…');
      } else if (data.type === 'modesl:context') {
        const link = typeof data.link === 'string' ? data.link : null;
        const image = typeof data.image === 'string' ? data.image : null;
        const items: Array<{ label: string; onClick: () => void }> = [];
        if (link) {
          items.push({ label: 'Buka di tab baru', onClick: () => newTab(true, undefined, link) });
          items.push({
            label: 'Buka di latar belakang',
            onClick: () => {
              newTab(false, undefined, link);
              snack('Dibuka di latar belakang');
            },
          });
          items.push({
            label: 'Salin tautan',
            onClick: () => {
              navigator.clipboard?.writeText(link);
              snack('Tautan disalin');
            },
          });
          items.push({ label: 'Bagikan', onClick: () => shareText(link) });
        }
        if (image) {
          items.push({
            label: 'Buka gambar di tab baru',
            onClick: () => newTab(true, undefined, image),
          });
          items.push({
            label: 'Simpan gambar',
            onClick: () => triggerDownload(image),
          });
        }
        if (items.length > 0) {
          setModal({ kind: 'actions', title: link || image || 'Tautan', items });
        }
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [currentTab, go, newTab, updateTab, snack, shareText, triggerDownload]);

  const toggleSpeak = useCallback(() => {
    if (speaking) {
      window.speechSynthesis?.cancel();
      setSpeaking(false);
      snack('Berhenti membaca');
      return;
    }
    if (!currentTab || currentTab.isStart) {
      snack('Tidak ada teks untuk dibacakan');
      return;
    }
    const iframe = iframeRefs.current[currentTab.id];
    iframe?.contentWindow?.postMessage({ type: 'modesl:get-text' }, '*');
  }, [speaking, currentTab, snack]);

  const pickRule = useCallback(
    (host: string) => {
      const clean = routerRef.current.norm(host);
      const currentMode = routerRef.current.modeFor(host);
      const modes: Mode[] = ['AUTO', 'PROXY', 'DIRECT'];
      setModal({
        kind: 'choose',
        title: `Aturan untuk ${clean}`,
        options: [
          'Otomatis (coba langsung, lalu proxy bila diblokir)',
          'Selalu lewat proxy',
          'Selalu langsung',
        ],
        checked: modes.indexOf(currentMode),
        onPick: (idx) => {
          routerRef.current.setMode(host, modes[idx]);
          bumpStore();
          if (currentTab && !currentTab.isStart) {
            updateTab(currentTab.id, (t) => ({ ...t, retried: false }));
            go(currentTab.id, currentTab.url, false);
          }
        },
      });
    },
    [currentTab, bumpStore, updateTab, go]
  );

  const editProxy = useCallback(
    (after?: () => void) => {
      setModal({
        kind: 'prompt',
        title: 'Alamat proxy',
        hint: 'socks5://127.0.0.1:9050',
        initial: prefs.proxyUrl,
        message:
          'Contoh: Orbot socks5://127.0.0.1:9050 · Cloudflare WARP (mode proxy) socks5://127.0.0.1:40000 · V2Ray atau Clash socks5://127.0.0.1:10808. Skema: socks5, socks4, http, https.',
        onOk: (val) => {
          try {
            const u = new URL(val);
            const scheme = u.protocol.replace(':', '');
            const port = Number(u.port);
            if (['socks5', 'socks4', 'http', 'https'].includes(scheme) && u.hostname && port > 0) {
              updatePref('proxyUrl', val);
              snack('Tersimpan');
              after?.();
            } else {
              snack('Format tidak valid. Contoh: socks5://127.0.0.1:9050');
            }
          } catch {
            snack('Format tidak valid. Contoh: socks5://127.0.0.1:9050');
          }
        },
      });
    },
    [prefs.proxyUrl, updatePref, snack]
  );

  const checkProxyEgress = useCallback(async () => {
    snack('Memeriksa IP keluar…');
    try {
      const resp = await fetch('/api/egress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proxyUrl: prefs.proxyUrl }),
      });
      const data = (await resp.json()) as {
        ip?: string;
        location?: string;
        isJakarta?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.ip) {
        snack(data.error || 'Pemeriksaan IP gagal.');
        return;
      }
      snack(
        `IP keluar ${data.ip} · ${data.location || 'lokasi tidak diketahui'} (${
          data.isJakarta ? 'terdeteksi Jakarta' : 'bukan Jakarta'
        })`
      );
    } catch {
      snack('Pemeriksaan IP gagal.');
    }
  }, [prefs.proxyUrl, snack]);

  const enterSuperUser = useCallback(
    async (profile: BrowserProfile) => {
      const strict = prefs.suStrictProxy;
      let proxyConfigured = false;
      try {
        const u = new URL(prefs.proxyUrl);
        const scheme = u.protocol.replace(':', '');
        const port = Number(u.port);
        proxyConfigured =
          ['socks5', 'socks4', 'http', 'https'].includes(scheme) &&
          Boolean(u.hostname) &&
          port >= 1 &&
          port <= 65535;
      } catch {
        proxyConfigured = false;
      }

      if (strict && !proxyConfigured) {
        snack('Mode wajib proxy aktif, tetapi alamat proxy belum valid.');
        return;
      }

      const launch = (viaProxy: boolean, msg: string) => {
        const existing = tabs.find((t) => t.profileId === profile.id);
        if (proxyAllBeforeSu === null) {
          setProxyAllBeforeSu(prefs.proxyAll);
          updatePref('suProxyRestore', prefs.proxyAll ? '1' : '0');
        }
        const nextProxyAll = viaProxy || proxyAllBeforeSu === true;
        updatePref('proxyAll', nextProxyAll);
        setRoute(nextProxyAll ? 'PROXY' : 'DIRECT');
        if (existing) {
          setActiveTabId(existing.id);
        } else {
          newTab(true, profile);
        }
        snack(msg);
        if (viaProxy) checkProxyEgress();
      };

      if (strict) {
        launch(true, `Profil ${profile.name} aktif; wajib lewat proxy.`);
      } else if (!proxyConfigured) {
        launch(
          false,
          `Profil ${profile.name} aktif tanpa proxy: IP asli Anda tidak disamarkan.`
        );
      } else {
        const ok = await checkProxyReachable(prefs.proxyUrl);
        if (ok) launch(true, `Profil ${profile.name} aktif; browser memakai proxy.`);
        else
          launch(
            false,
            `Proxy tidak terjangkau. Profil ${profile.name} berjalan langsung (IP asli tidak disamarkan).`
          );
      }
    },
    [
      prefs.suStrictProxy,
      prefs.proxyUrl,
      prefs.proxyAll,
      tabs,
      proxyAllBeforeSu,
      updatePref,
      newTab,
      checkProxyReachable,
      checkProxyEgress,
      snack,
    ]
  );

  const chooseSuperUserProfile = useCallback(() => {
    const profiles = profileList();
    setModal({
      kind: 'choose',
      title: 'Pilih profil browser',
      options: [...profiles.map((p) => p.name), '＋ Tambah profil'],
      checked: -1,
      onPick: (index) => {
        if (index < profiles.length) {
          enterSuperUser(profiles[index]);
        } else {
          setModal({
            kind: 'prompt',
            title: 'Tambah profil browser',
            hint: 'Nama profil',
            onOk: (name) => {
              if (!name) return;
              if (profiles.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
                snack('Nama profil sudah digunakan');
                return;
              }
              const profile: BrowserProfile = {
                id: `modesl-${makeId().replace(/-/g, '')}`,
                name,
              };
              saveProfileList([...profiles, profile]);
              enterSuperUser(profile);
            },
          });
        }
      },
    });
  }, [profileList, saveProfileList, enterSuperUser, snack]);

  const setPinFlow = useCallback(
    (after: () => void) => {
      setModal({
        kind: 'prompt',
        title: 'Buat PIN Super User',
        hint: 'Minimal 4 angka',
        message: 'PIN hanya disimpan di perangkat ini, dalam bentuk hash.',
        inputType: 'password',
        onOk: async (v) => {
          if (v.length < 4 || !/^\d+$/.test(v)) {
            snack('PIN minimal 4 angka');
            return;
          }
          const salt = makeId();
          const hash = await sha256Hex(salt + v);
          updatePref('suPin', `${salt}:${hash}`);
          setSuUnlocked(true);
          after();
        },
      });
    },
    [updatePref, snack]
  );

  const openDev = useCallback(() => {
    if (suUnlocked) {
      setSuperUserOpen(true);
      return;
    }
    if (!prefs.suPin) {
      setPinFlow(() => chooseSuperUserProfile());
      return;
    }
    setModal({
      kind: 'prompt',
      title: 'PIN Super User',
      hint: 'PIN',
      inputType: 'password',
      onOk: async (v) => {
        const [salt, expected] = prefs.suPin.split(':');
        const actual = await sha256Hex((salt || '') + v);
        if (actual === expected) {
          setSuUnlocked(true);
          chooseSuperUserProfile();
        } else {
          snack('PIN salah');
        }
      },
    });
  }, [suUnlocked, prefs.suPin, setPinFlow, chooseSuperUserProfile, snack]);

  const exitSuperUser = useCallback(() => {
    setSuUnlocked(false);
    setTabs((prev) => {
      const regular = prev.filter((t) => !t.profileId);
      const next = regular.length > 0 ? regular : [createTab(null)];
      setActiveTabId(next[0].id);
      return next;
    });
    if (proxyAllBeforeSu !== null) {
      updatePref('proxyAll', proxyAllBeforeSu);
      updatePref('suProxyRestore', '');
      setProxyAllBeforeSu(null);
    }
  }, [proxyAllBeforeSu, updatePref]);

  const searchExtensions = useCallback(
    async (query: string | null, site: string | null) => {
      snack('Mencari ekstensi…');
      try {
        const qs = site
          ? `site=${encodeURIComponent(site)}`
          : `q=${encodeURIComponent(query || '')}`;
        const resp = await fetch(`/api/extensions/search?${qs}`);
        const data = (await resp.json()) as { hits?: ExtHit[]; error?: string };
        if (!resp.ok || !data.hits) {
          snack(data.error || 'Gagal mencari. Periksa koneksi atau proxy.');
          return;
        }
        setExtResults({
          title: site ? `Ekstensi untuk ${site}` : `Hasil: ${query}`,
          hits: data.hits,
        });
      } catch {
        snack('Gagal mencari. Periksa koneksi atau proxy.');
      }
    },
    [snack]
  );

  const installExtension = useCallback(
    async (hit: ExtHit) => {
      snack('Mengunduh ekstensi…');
      try {
        const resp = await fetch(
          `/api/extensions/fetch?url=${encodeURIComponent(hit.codeUrl)}`
        );
        const data = (await resp.json()) as { code?: string; error?: string };
        if (!resp.ok || !data.code) {
          snack(data.error || 'Gagal mengunduh ekstensi');
          return;
        }
        const code = data.code;
        const head =
          code.split('// ==UserScript==')[1]?.split('// ==/UserScript==')[0] ?? '';
        const meta: Array<[string, string]> = [];
        const lineRe = /^\/\/\s*@(\S+)\s+(.*)$/gm;
        let m: RegExpExecArray | null;
        while ((m = lineRe.exec(head)) !== null) {
          meta.push([m[1], m[2].trim()]);
        }
        const name = meta.find(([k]) => k === 'name')?.[1] || hit.name;
        const atStart = meta.some(([k, v]) => k === 'run-at' && v === 'document-start');
        const patterns = meta
          .filter(([k]) => k === 'match' || k === 'include')
          .map(([, v]) => v);
        const hostRe = /^(\*\.)?[a-z0-9.-]+$/;
        const hosts = Array.from(
          new Set(
            patterns
              .map((p0) => {
                let p = p0
                  .toLowerCase()
                  .replace(/^\*:\/\//, '')
                  .replace(/^https?:\/\//, '');
                if (p === '*' || p === '*/*') return '*';
                p = p.split('/')[0].split(':')[0].replace(/\*+$/, '');
                return p && hostRe.test(p) ? p : null;
              })
              .filter((x): x is string => Boolean(x))
          )
        );

        if (patterns.length > 0 && hosts.length === 0) {
          snack('Pola situs skrip ini tidak didukung');
          return;
        }

        const warns: string[] = [];
        if (/\bGM_|\bGM\.|unsafeWindow/.test(code)) {
          warns.push(
            'Memakai API GM_* atau unsafeWindow yang belum didukung; kemungkinan tidak berfungsi.'
          );
        }
        if (meta.some(([k]) => k === 'require')) {
          warns.push('Membutuhkan pustaka luar (@require) yang tidak dimuat.');
        }

        const where = hosts.length > 0 ? hosts.join(', ') : '*';
        const msg =
          `Berjalan di: ${where}\n\nSkrip pihak ketiga akan berjalan di halaman situs tersebut. Pasang hanya yang Anda percayai.` +
          (warns.length === 0
            ? '\n\nTidak terdeteksi API yang tidak didukung.'
            : `\n\nPeringatan:\n- ${warns.join('\n- ')}`);

        setModal({
          kind: 'confirm',
          title: name,
          message: msg,
          positiveLabel: 'Pasang',
          onConfirm: () => {
            scriptsRef.current.save({
              id: `g_${hit.id}`,
              name,
              match: hosts.length > 0 ? hosts.join(',') : '*',
              code,
              enabled: true,
              atStart,
              builtin: false,
            });
            bumpStore();
            snack('Terpasang. Muat ulang halaman.');
          },
        });
      } catch {
        snack('Gagal mengunduh ekstensi');
      }
    },
    [bumpStore, snack]
  );

  const checkForAppUpdate = useCallback(async () => {
    snack('Memeriksa pembaruan ModeSL…');
    try {
      const resp = await fetch('/api/updates/check');
      const data = (await resp.json()) as {
        currentVersion?: string;
        latestTag?: string;
        releaseUrl?: string;
        error?: string;
      };
      if (!resp.ok || !data.latestTag) {
        snack(data.error || 'Pemeriksaan pembaruan gagal.');
        return;
      }
      if (!isNewerTag(data.latestTag, data.currentVersion || APP_VERSION)) {
        snack('ModeSL sudah menggunakan versi terbaru.');
      } else {
        snack(`Versi baru tersedia: ${data.latestTag}`);
      }
    } catch {
      snack('Pemeriksaan pembaruan gagal.');
    }
  }, [snack]);

  const currentHost = currentTab && !currentTab.isStart ? hostOf(currentTab.url) : null;
  const canGoBack = Boolean(currentTab && !currentTab.isStart && currentTab.historyIndex > 0);
  const canGoForward = Boolean(
    currentTab &&
      !currentTab.isStart &&
      currentTab.historyIndex < currentTab.history.length - 1
  );

  const handleBack = () => {
    if (!currentTab || !canGoBack) return;
    const targetIdx = currentTab.historyIndex - 1;
    const targetUrl = currentTab.history[targetIdx];
    updateTab(currentTab.id, (t) => ({ ...t, historyIndex: targetIdx }));
    go(currentTab.id, targetUrl, false);
  };

  const handleForward = () => {
    if (!currentTab || !canGoForward) return;
    const targetIdx = currentTab.historyIndex + 1;
    const targetUrl = currentTab.history[targetIdx];
    updateTab(currentTab.id, (t) => ({ ...t, historyIndex: targetIdx }));
    go(currentTab.id, targetUrl, false);
  };

  const favorites = currentStore.bookmarks().filter((b) => b.fav);
  const allBookmarks = currentStore.bookmarks();
  const visits = currentStore.visits();
  const downloads = currentStore.downloads();
  const allScripts = scriptsRef.current.all();
  const ruleEntries = routerRef.current.entries();

  return (
    <div className="h-screen w-screen flex flex-col bg-[#1C1C1E] overflow-hidden">
      {/* Main viewport */}
      <main className="flex-1 min-h-0 relative bg-black">
        {currentTab?.isStart ? (
          <StartPage
            isSuperUser={Boolean(currentTab.profileId)}
            favorites={favorites}
            blockedCount={blockedCount}
            learnedCount={routerRef.current.learnedCount()}
            onNavigate={navigate}
            onFavoriteOptions={(b) =>
              setModal({
                kind: 'actions',
                title: b.title,
                items: [
                  {
                    label: 'Hapus dari Favorit',
                    onClick: () => {
                      currentStore.addBookmark(b.title, b.url, false);
                      bumpStore();
                    },
                  },
                  {
                    label: 'Hapus markah',
                    onClick: () => {
                      currentStore.removeBookmark(b.url);
                      bumpStore();
                    },
                  },
                ],
              })
            }
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : (
          <WebViewport
            tabs={tabs}
            activeTabId={currentTab?.id ?? ''}
            iframeRefs={iframeRefs}
            onRetry={(t) => go(t.id, t.url, false)}
            onExitReader={(t) =>
              updateTab(t.id, (prev) => ({ ...prev, readerActive: false }))
            }
          />
        )}

        {/* Snackbar toast */}
        {snackMsg ? (
          <div className="fixed left-1/2 -translate-x-1/2 bottom-[116px] z-40 max-w-[90vw] sm:max-w-md px-4 py-2.5 rounded-xl bg-[#2C2C2E] text-white text-[14px] shadow-xl border border-[#38383A]">
            {snackMsg}
          </div>
        ) : null}
      </main>

      {/* Bottom Safari chrome */}
      <BottomBar
        addressRef={addressRef}
        isStart={Boolean(currentTab?.isStart)}
        url={currentTab?.url ?? ''}
        loading={Boolean(currentTab?.loading)}
        progress={currentTab?.progress ?? 0}
        route={route}
        siteRoutedViaProxy={
          Boolean(currentHost) && routerRef.current.routeFor(currentHost) === 'PROXY'
        }
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        findOpen={findOpen}
        findQuery={findQuery}
        findStatus={findStatus}
        onFindQueryChange={(q) => {
          setFindQuery(q);
          if (!currentTab) return;
          if (!q) setFindStatus('');
          iframeRefs.current[currentTab.id]?.contentWindow?.postMessage(
            { type: 'modesl:find', query: q },
            '*'
          );
        }}
        onFindStep={(forward) => {
          if (!currentTab) return;
          iframeRefs.current[currentTab.id]?.contentWindow?.postMessage(
            { type: 'modesl:find-step', forward },
            '*'
          );
        }}
        onFindClose={() => {
          setFindOpen(false);
          setFindQuery('');
          setFindStatus('');
          if (currentTab) {
            iframeRefs.current[currentTab.id]?.contentWindow?.postMessage(
              { type: 'modesl:find', query: '' },
              '*'
            );
          }
        }}
        onNavigate={navigate}
        onOpenPageMenu={() => setPageMenuOpen(true)}
        onReloadOrStop={() => {
          if (!currentTab || currentTab.isStart) return;
          if (currentTab.loading) {
            updateTab(currentTab.id, (t) => ({ ...t, loading: false, progress: 0 }));
          } else {
            go(currentTab.id, currentTab.url, false);
          }
        }}
        onBack={handleBack}
        onForward={handleForward}
        onShare={() => {
          if (currentTab && !currentTab.isStart) shareText(currentTab.url);
        }}
        onOpenLibrary={() => setLibraryOpen(true)}
        onOpenTabs={() => setTabsOpen(true)}
        onNewTab={() => {
          newTab(true);
          setTimeout(() => addressRef.current?.focus(), 40);
        }}
      />

      {/* Tabs Switcher */}
      {currentTab ? (
        <TabsModal
          open={tabsOpen}
          tabs={tabs}
          currentTab={currentTab}
          onSelect={(t) => setActiveTabId(t.id)}
          onCloseTab={closeTab}
          onNewTab={() => {
            newTab(true);
            setTabsOpen(false);
            setTimeout(() => addressRef.current?.focus(), 40);
          }}
          onDone={() => setTabsOpen(false)}
        />
      ) : null}

      {/* Page Menu (aA) */}
      {currentTab ? (
        <PageMenuSheet
          open={pageMenuOpen}
          onClose={() => setPageMenuOpen(false)}
          isStart={currentTab.isStart}
          isSuperUser={Boolean(currentTab.profileId)}
          host={currentHost}
          textZoom={prefs.textZoom}
          desktop={currentTab.desktop}
          speaking={speaking}
          siteMode={routerRef.current.modeFor(currentHost)}
          siteRoute={routerRef.current.routeFor(currentHost)}
          siteLearned={routerRef.current.isLearned(currentHost)}
          onChangeTextZoom={(next) => updatePref('textZoom', next)}
          onToggleDesktop={(on) => {
            updateTab(currentTab.id, (t) => ({ ...t, desktop: on }));
            if (!currentTab.isStart) go(currentTab.id, currentTab.url, false, on);
          }}
          onPickRule={pickRule}
          onReaderMode={() => {
            iframeRefs.current[currentTab.id]?.contentWindow?.postMessage(
              { type: 'modesl:reader' },
              '*'
            );
          }}
          onToggleSpeak={toggleSpeak}
          onOpenFind={() => setFindOpen(true)}
          onAddFavorite={() => {
            currentStore.addBookmark(
              currentTab.title || currentHost || currentTab.url,
              currentTab.url,
              true
            );
            bumpStore();
            snack('Ditambahkan ke Favorit');
          }}
          onAddBookmark={() => {
            currentStore.addBookmark(
              currentTab.title || currentHost || currentTab.url,
              currentTab.url,
              false
            );
            bumpStore();
            snack('Markah tersimpan');
          }}
          onCopyLink={() => {
            navigator.clipboard?.writeText(currentTab.url);
            snack('Tautan disalin');
          }}
          onExitSuperUser={exitSuperUser}
          onOpenExtensions={() => setExtensionsOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : null}

      {/* Library (Markah, Riwayat, Unduhan) */}
      <LibrarySheet
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        bookmarks={allBookmarks}
        visits={visits}
        downloads={downloads}
        onNavigate={navigate}
        onToggleFavorite={(b: Bookmark) => {
          currentStore.addBookmark(b.title, b.url, !b.fav);
          bumpStore();
        }}
        onRemoveBookmark={(url) => {
          currentStore.removeBookmark(url);
          bumpStore();
        }}
        onRemoveVisit={(url) => {
          currentStore.removeVisit(url);
          bumpStore();
        }}
        onClearHistory={() => {
          currentStore.clearHistory();
          bumpStore();
        }}
        onTriggerDownload={(item) => triggerDownload(item.url, item.name)}
        onRemoveDownload={(id) => {
          currentStore.removeDownload(id);
          bumpStore();
        }}
        onShowBookmarkActions={(b) =>
          setModal({
            kind: 'actions',
            title: b.title,
            items: [
              {
                label: b.fav ? 'Keluarkan dari Favorit' : 'Jadikan Favorit',
                onClick: () => {
                  currentStore.addBookmark(b.title, b.url, !b.fav);
                  bumpStore();
                },
              },
              {
                label: 'Hapus',
                onClick: () => {
                  currentStore.removeBookmark(b.url);
                  bumpStore();
                },
              },
            ],
          })
        }
      />

      {/* Extensions */}
      <ExtensionsSheet
        open={extensionsOpen}
        onClose={() => setExtensionsOpen(false)}
        scripts={allScripts}
        currentHost={currentHost}
        onToggleScript={(s, on) => {
          scriptsRef.current.setEnabled(s, on);
          bumpStore();
        }}
        onAddScript={() =>
          setModal({
            kind: 'scriptEditor',
            existing: null,
            onSave: (s: UserScript) => {
              scriptsRef.current.save(s);
              bumpStore();
            },
          })
        }
        onScriptOptions={(s) =>
          setModal({
            kind: 'actions',
            title: s.name,
            items: [
              {
                label: 'Ubah',
                onClick: () =>
                  setModal({
                    kind: 'scriptEditor',
                    existing: s,
                    onSave: (updated: UserScript) => {
                      scriptsRef.current.save(updated);
                      bumpStore();
                    },
                  }),
              },
              {
                label: 'Hapus',
                onClick: () => {
                  scriptsRef.current.delete(s.id);
                  bumpStore();
                },
              },
            ],
          })
        }
        onSearchByKeyword={() =>
          setModal({
            kind: 'prompt',
            title: 'Cari ekstensi',
            hint: 'mis. dark mode, youtube, translate',
            onOk: (q) => {
              if (q) searchExtensions(q, null);
            },
          })
        }
        onSearchForSite={(h) => searchExtensions(null, h)}
      />

      <ExtensionResultsSheet
        open={Boolean(extResults)}
        title={extResults?.title ?? ''}
        hits={extResults?.hits ?? []}
        onClose={() => setExtResults(null)}
        onInstall={installExtension}
      />

      {/* Settings */}
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        prefs={prefs}
        blockedCount={blockedCount}
        rulesCount={ruleEntries.length}
        onPickSearchEngine={() =>
          setModal({
            kind: 'choose',
            title: 'Mesin pencari',
            options: ENGINES.map((e) => e.name),
            checked: prefs.searchEngine,
            onPick: (idx) => updatePref('searchEngine', idx),
          })
        }
        onUpdatePref={updatePref}
        onEditProxy={() => editProxy()}
        onTestProxy={async () => {
          const ok = await checkProxyReachable(prefs.proxyUrl);
          snack(
            ok
              ? 'Proxy aktif dan terjangkau'
              : 'Proxy tidak terjangkau. Jalankan Orbot atau aplikasi proxy Anda.'
          );
        }}
        onOpenRules={() => setRulesOpen(true)}
        onToggleProxyAll={(on) => {
          const locked = Boolean(currentTab?.profileId) && prefs.suStrictProxy;
          const next = locked ? true : on;
          updatePref('proxyAll', next);
          if (locked && !on) {
            snack('Mode wajib proxy aktif. Matikan di menu Super User → Jaringan.');
          }
          if (currentTab && !currentTab.isStart) {
            updateTab(currentTab.id, (t) => ({ ...t, retried: false }));
            go(currentTab.id, currentTab.url, false);
          }
        }}
        onToggleAdBlock={(on) => {
          updatePref('adBlock', on);
          if (currentTab && !currentTab.isStart) {
            go(currentTab.id, currentTab.url, false);
          }
        }}
        onUpdateBlocklist={async () => {
          snack('Mengunduh daftar blokir…');
          try {
            const resp = await fetch('/api/blocklist/update', { method: 'POST' });
            const data = (await resp.json()) as {
              count?: number;
              domains?: string[];
              error?: string;
            };
            if (!resp.ok || !data.domains) {
              snack(data.error || 'Gagal memperbarui daftar. Periksa koneksi.');
              return;
            }
            const total = adBlocker.setExtraDomains(data.domains);
            snack(`Daftar diperbarui: ${data.count ?? total} domain`);
          } catch {
            snack('Gagal memperbarui daftar. Periksa koneksi.');
          }
        }}
        onClearAllData={() =>
          setModal({
            kind: 'confirm',
            title: 'Hapus data penelusuran?',
            message: 'Riwayat, cookie, cache, dan data situs akan dihapus.',
            positiveLabel: 'Hapus',
            onConfirm: () => {
              defaultStore.clearHistory();
              profileList().forEach((p) => storeForProfile(p.id).clearHistory());
              bumpStore();
              snack('Data penelusuran dihapus');
            },
          })
        }
        onChangeTextZoom={(next) => updatePref('textZoom', next)}
        onToggleSpeak={toggleSpeak}
        onOpenExtensions={() => setExtensionsOpen(true)}
        onOpenSuperUser={openDev}
        onCheckUpdate={checkForAppUpdate}
      />

      {/* Rules Sheet */}
      <RulesSheet
        open={rulesOpen}
        entries={ruleEntries}
        onClose={() => setRulesOpen(false)}
        onEditEntry={(entry) => {
          const modes: Mode[] = ['AUTO', 'PROXY', 'DIRECT'];
          setModal({
            kind: 'choose',
            title: entry.host,
            options: ['Otomatis (hapus aturan)', 'Selalu lewat proxy', 'Selalu langsung'],
            checked: entry.learned ? 0 : modes.indexOf(entry.mode),
            onPick: (i) => {
              routerRef.current.setMode(entry.host, modes[i]);
              bumpStore();
            },
          });
        }}
        onAddRule={() =>
          setModal({
            kind: 'prompt',
            title: 'Situs',
            hint: 'contoh.com',
            onOk: (h) => {
              if (!h) return;
              const normalized = h.includes('://') ? h : `https://${h}`;
              const host = hostOf(normalized) || h;
              routerRef.current.setMode(host, 'PROXY');
              bumpStore();
            },
          })
        }
      />

      {/* Super User Sheet */}
      <SuperUserSheet
        open={superUserOpen}
        onClose={() => setSuperUserOpen(false)}
        prefs={prefs}
        profiles={profileList()}
        onChooseProfile={chooseSuperUserProfile}
        onPickUserAgent={() =>
          setModal({
            kind: 'choose',
            title: 'User-Agent',
            options: UA_NAMES,
            checked: prefs.uaMode,
            onPick: (i) => updatePref('uaMode', i),
          })
        }
        onPickProxyPreset={() =>
          setModal({
            kind: 'choose',
            title: 'Preset proxy',
            options: PROXY_PRESETS.map((p) => p.name),
            checked: PROXY_PRESETS.findIndex((p) => p.url === prefs.proxyUrl),
            onPick: (i) => {
              updatePref('proxyUrl', PROXY_PRESETS[i].url);
              if (currentTab?.profileId) checkProxyEgress();
            },
          })
        }
        onEditCustomProxy={() =>
          editProxy(() => {
            if (currentTab?.profileId) checkProxyEgress();
          })
        }
        onToggleStrictProxy={(v) => updatePref('suStrictProxy', v)}
        onCheckEgress={checkProxyEgress}
        onToggleNoCache={(v) => updatePref('noCache', v)}
        onToggleDebugWeb={(v) => updatePref('debugWeb', v)}
        onOpenRequestLog={() => setRequestLogOpen(true)}
        onChangePin={() => setPinFlow(() => setSuperUserOpen(true))}
        onLockNow={exitSuperUser}
      />

      <RequestLogSheet
        open={requestLogOpen}
        logs={reqLogs}
        onClose={() => setRequestLogOpen(false)}
      />

      {/* Shared Dialog Modal */}
      <DialogModal modal={modal} onClose={() => setModal(null)} />
    </div>
  );
}

export default App;
