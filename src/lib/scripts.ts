import { UserScript } from '../types';
import { Store } from './store';

const COSMETIC = `var css = '.adsbygoogle,ins.adsbygoogle,[id^="google_ads_"],[id^="div-gpt-ad"],[data-ad-slot],[data-google-query-id],' +
  'iframe[src*="doubleclick.net"],iframe[src*="googlesyndication.com"],.ad-container,.ad-slot,.ad-banner,.advert,.advertisement{display:none!important}';
var s = document.createElement('style'); s.textContent = css;
(document.head || document.documentElement).appendChild(s);`;

const COPY = `var s = document.createElement('style');
s.textContent = '*{-webkit-user-select:text!important;user-select:text!important}';
(document.head || document.documentElement).appendChild(s);
['contextmenu','copy','cut','paste','selectstart','dragstart'].forEach(function(t){
  document.addEventListener(t, function(e){ e.stopImmediatePropagation(); }, true);
});`;

const DARK = `var s = document.createElement('style');
s.textContent = 'html{filter:invert(1) hue-rotate(180deg)!important;background:#fff}' +
  'img,video,canvas,picture,iframe{filter:invert(1) hue-rotate(180deg)!important}';
(document.head || document.documentElement).appendChild(s);`;

const FLOATING = `function sweep(){
  var all = document.body ? document.body.querySelectorAll('*') : [];
  for (var i = 0; i < all.length; i++) {
    var e = all[i], st = getComputedStyle(e);
    if ((st.position === 'fixed' || st.position === 'sticky') && parseInt(st.zIndex || '0', 10) >= 100 &&
        e.getBoundingClientRect().height > 40 && !/^(HEADER|NAV)$/.test(e.tagName) && !e.querySelector('video')) {
      e.style.setProperty('display', 'none', 'important');
    }
  }
}
setTimeout(sweep, 800); setTimeout(sweep, 3000);`;

export const BUILTIN_SCRIPTS: UserScript[] = [
  {
    id: 'b_cosmetic',
    name: 'Sembunyikan kotak iklan',
    match: '*',
    code: COSMETIC,
    enabled: true,
    atStart: true,
    builtin: true,
  },
  {
    id: 'b_copy',
    name: 'Aktifkan salin teks dan klik kanan',
    match: '*',
    code: COPY,
    enabled: false,
    atStart: true,
    builtin: true,
  },
  {
    id: 'b_dark',
    name: 'Mode gelap paksa untuk semua situs',
    match: '*',
    code: DARK,
    enabled: false,
    atStart: true,
    builtin: true,
  },
  {
    id: 'b_float',
    name: 'Sembunyikan banner mengambang (eksperimen)',
    match: '*',
    code: FLOATING,
    enabled: false,
    atStart: false,
    builtin: true,
  },
];

export function scriptMatchesHost(script: UserScript, host: string | null | undefined): boolean {
  const h = (host ?? '').toLowerCase();
  if (!h) return false;
  return script.match
    .split(/[,\n;]/)
    .map((p) =>
      p
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .split('/')[0]
    )
    .filter(Boolean)
    .some((p) => {
      if (p === '*') return true;
      const base = p.replace(/^\*\./, '');
      return h === base || h.endsWith(`.${base}`);
    });
}

export class ScriptManager {
  private store: Store;

  constructor(store: Store) {
    this.store = store;
  }

  all(): UserScript[] {
    const builtins = BUILTIN_SCRIPTS.map((b) => ({
      ...b,
      enabled: this.store.builtinEnabled(b.id, b.enabled),
    }));
    return [...builtins, ...this.store.userScripts()];
  }

  setEnabled(script: UserScript, on: boolean): void {
    if (script.builtin) {
      this.store.setBuiltinEnabled(script.id, on);
    } else {
      const next = this.store
        .userScripts()
        .map((item) => (item.id === script.id ? { ...item, enabled: on } : item));
      this.store.saveUserScripts(next);
    }
  }

  save(script: UserScript): void {
    const list = this.store.userScripts();
    const idx = list.findIndex((item) => item.id === script.id);
    if (idx >= 0) list[idx] = { ...script, builtin: false };
    else list.push({ ...script, builtin: false });
    this.store.saveUserScripts(list);
  }

  delete(id: string): void {
    this.store.saveUserScripts(this.store.userScripts().filter((item) => item.id !== id));
  }

  forPage(host: string | null | undefined, early: boolean): UserScript[] {
    return this.all().filter(
      (s) => s.enabled && s.atStart === early && scriptMatchesHost(s, host)
    );
  }

  wrap(s: UserScript): string {
    const key = '__ml_' + s.id.replace(/[^a-zA-Z0-9]/g, '');
    return `(function(){try{if(window.${key})return;window.${key}=1;\n${s.code}\n}catch(e){console.log('ModeSL ekstensi gagal: '+e);}})();`;
  }
}

export const VIDEO_MINI_PLAYER_JS = `(() => {
  if (window.__modeslMiniPlayerInstalled) return;
  window.__modeslMiniPlayerInstalled = true;
  let activeVideo = null;
  let originalStyle = null;
  let originalControls = false;
  let playerWidth = 240;

  const panel = document.createElement('div');
  panel.setAttribute('aria-label', 'ModeSL video controls');
  panel.style.cssText = 'position:fixed;right:12px;bottom:10px;z-index:2147483647;display:none;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px;max-width:calc(100vw - 24px);box-sizing:border-box;padding:6px 8px;background:rgba(15,15,18,.94);color:white;border-radius:12px;font:14px sans-serif;box-shadow:0 2px 12px #0008;pointer-events:auto;';
  const button = (label, description, action) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('aria-label', description);
    b.style.cssText = 'min-width:34px;height:34px;border:0;border-radius:8px;background:#303038;color:white;font:14px sans-serif;cursor:pointer;';
    b.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); action(); });
    panel.appendChild(b);
    return b;
  };
  const playButton = button('Ⅱ', 'Jeda video', () => {
    if (!activeVideo) return;
    if (activeVideo.paused) activeVideo.play().catch(() => {});
    else activeVideo.pause();
    playButton.textContent = activeVideo.paused ? '▶' : 'Ⅱ';
  });
  const resizePlayer = delta => {
    playerWidth = Math.max(140, Math.min(360, playerWidth + delta));
    if (activeVideo) activeVideo.style.setProperty('width', playerWidth + 'px', 'important');
  };
  button('−', 'Kecilkan pemutar mini', () => resizePlayer(-40));
  button('+', 'Besarkan pemutar mini', () => resizePlayer(40));
  button('V−', 'Kurangi volume', () => {
    if (!activeVideo) return;
    activeVideo.volume = Math.max(0, activeVideo.volume - 0.1);
    activeVideo.muted = false;
    volume.value = String(activeVideo.volume);
  });
  const volume = document.createElement('input');
  volume.type = 'range';
  volume.min = '0';
  volume.max = '1';
  volume.step = '0.05';
  volume.setAttribute('aria-label', 'Volume video');
  volume.style.cssText = 'width:72px;accent-color:#58a6ff;';
  volume.addEventListener('input', () => {
    if (!activeVideo) return;
    activeVideo.volume = Number(volume.value);
    activeVideo.muted = activeVideo.volume === 0;
  });
  panel.appendChild(volume);
  button('V+', 'Tambah volume', () => {
    if (!activeVideo) return;
    activeVideo.volume = Math.min(1, activeVideo.volume + 0.1);
    activeVideo.muted = false;
    volume.value = String(activeVideo.volume);
  });
  button('×', 'Tutup pemutar mini', () => restore());
  document.documentElement.appendChild(panel);

  const restore = () => {
    if (!activeVideo) return;
    if (originalStyle === null) activeVideo.removeAttribute('style');
    else activeVideo.setAttribute('style', originalStyle);
    activeVideo.controls = originalControls;
    activeVideo = null;
    panel.style.display = 'none';
  };
  const minimize = video => {
    if (activeVideo === video) return;
    restore();
    activeVideo = video;
    originalStyle = video.getAttribute('style');
    originalControls = video.controls;
    video.controls = true;
    ['position', 'right', 'bottom', 'left', 'top', 'width', 'height', 'max-width',
     'max-height', 'object-fit', 'z-index', 'background'].forEach((key, index) => {
      const values = ['fixed', '12px', '54px', 'auto', 'auto', playerWidth + 'px',
        'auto', '90vw', '32vh', 'contain', '2147483646', '#000'];
      video.style.setProperty(key, values[index], 'important');
    });
    playButton.textContent = video.paused ? '▶' : 'Ⅱ';
    volume.value = String(video.muted ? 0 : video.volume);
    panel.style.display = 'flex';
  };
  const isEnabled = () => window.__modeslMiniPlayerEnabled === true;
  document.addEventListener('play', event => {
    if (!isEnabled()) return;
    if (event.target instanceof HTMLVideoElement) minimize(event.target);
  }, true);
  document.addEventListener('pause', event => {
    if (event.target === activeVideo && !activeVideo.ended) {
      playButton.textContent = '▶';
    }
  }, true);
  const scan = root => {
    if (!isEnabled()) return;
    if (root instanceof HTMLVideoElement) {
      if (!root.paused && !root.ended) minimize(root);
      return;
    }
    if (!root.querySelectorAll) return;
    root.querySelectorAll('video').forEach(video => {
      if (!video.paused && !video.ended) minimize(video);
    });
  };
  window.__modeslSetMiniPlayerEnabled = enabled => {
    const on = Boolean(enabled);
    window.__modeslMiniPlayerEnabled = on;
    if (!on) {
      restore();
    } else {
      scan(document);
    }
  };
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(records => {
      if (!isEnabled()) return;
      records.forEach(record =>
        record.addedNodes.forEach(node => { if (node.nodeType === 1) scan(node); })
      );
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  if (isEnabled()) scan(document);
})();`;

export const RTC_JS = `(function(){['RTCPeerConnection','webkitRTCPeerConnection','mozRTCPeerConnection','RTCDataChannel'].forEach(function(k){try{Object.defineProperty(window,k,{value:undefined,writable:false,configurable:false});}catch(e){}});try{if(navigator.mediaDevices){navigator.mediaDevices.getUserMedia=undefined;}}catch(e){}})();`;
