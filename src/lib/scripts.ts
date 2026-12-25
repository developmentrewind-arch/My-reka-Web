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

const ANTI_POPUP = `var origOpen = window.open;
window.open = function(){ return null; };
setTimeout(function(){
  var overlays = document.querySelectorAll('[class*="popup"],[class*="modal-ad"],[id*="popup"]');
  for (var i = 0; i < overlays.length; i++) {
    var el = overlays[i], st = getComputedStyle(el);
    if ((st.position === 'fixed' || st.position === 'absolute') && parseInt(st.zIndex || '0', 10) >= 500 && !el.querySelector('video,form,input')) {
      el.style.setProperty('display', 'none', 'important');
    }
  }
}, 900);`;

const LAZY_IMAGES = `function markLazy(){
  var imgs = document.querySelectorAll('img');
  for (var i = 0; i < imgs.length; i++) {
    if (!imgs[i].getAttribute('loading')) imgs[i].setAttribute('loading', 'lazy');
  }
}
markLazy();
setTimeout(markLazy, 1500);`;

const VIDEO_SPEED = `function attachSpeed(){
  var vids = document.querySelectorAll('video');
  for (var i = 0; i < vids.length; i++) {
    var v = vids[i];
    if (v.dataset.modeslSpeed) continue;
    v.dataset.modeslSpeed = '1';
    var bar = document.createElement('div');
    bar.style.cssText = 'position:relative;display:inline-flex;gap:4px;margin:4px 0;z-index:99999;';
    [1, 1.5, 2].forEach(function(spd){
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = spd + 'x';
      b.style.cssText = 'padding:3px 8px;border:0;border-radius:6px;background:#2C2C2E;color:#fff;font:12px sans-serif;cursor:pointer;';
      b.addEventListener('click', function(e){
        e.preventDefault(); e.stopPropagation();
        v.playbackRate = spd;
      });
      bar.appendChild(b);
    });
    if (v.parentNode) v.parentNode.insertBefore(bar, v.nextSibling);
  }
}
setTimeout(attachSpeed, 1000);
setTimeout(attachSpeed, 3000);`;

const FOCUS_READ = `var s = document.createElement('style');
s.textContent = 'aside,[class*="sidebar"],[class*="related-posts"],[class*="cookie-banner"],[id*="cookie"]{opacity:0.25!important;transition:opacity .2s}aside:hover,[class*="sidebar"]:hover{opacity:1!important}main,article{max-width:780px!important;margin-left:auto!important;margin-right:auto!important}';
(document.head || document.documentElement).appendChild(s);`;

const SCROLL_TOP = `if (!document.getElementById('modesl-scroll-top')) {
  var btn = document.createElement('button');
  btn.id = 'modesl-scroll-top';
  btn.type = 'button';
  btn.textContent = '↑';
  btn.setAttribute('aria-label', 'Kembali ke atas');
  btn.style.cssText = 'position:fixed;right:14px;bottom:68px;z-index:2147483640;width:38px;height:38px;border:0;border-radius:999px;background:rgba(28,28,30,.92);color:#fff;font:bold 18px sans-serif;box-shadow:0 2px 10px #0006;cursor:pointer;display:none;';
  btn.addEventListener('click', function(){ window.scrollTo({ top: 0, behavior: 'smooth' }); });
  document.body && document.body.appendChild(btn);
  window.addEventListener('scroll', function(){
    btn.style.display = window.scrollY > 450 ? 'block' : 'none';
  }, { passive: true });
}`;

const SHOW_PASS = `function enhanceInputs(){
  var inputs = document.querySelectorAll('input[type="password"]');
  for (var i = 0; i < inputs.length; i++) {
    var inp = inputs[i];
    if (inp.dataset.modeslEye) continue;
    inp.dataset.modeslEye = '1';
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Lihat';
    b.style.cssText = 'margin-left:6px;padding:2px 8px;border:0;border-radius:6px;background:#3A3A3C;color:#fff;font:11px sans-serif;cursor:pointer;';
    (function(target, btn){
      btn.addEventListener('click', function(e){
        e.preventDefault();
        var show = target.type === 'password';
        target.type = show ? 'text' : 'password';
        btn.textContent = show ? 'Sembunyi' : 'Lihat';
      });
    })(inp, b);
    inp.parentNode && inp.parentNode.insertBefore(b, inp.nextSibling);
  }
}
setTimeout(enhanceInputs, 800);`;

export const BUILTIN_SCRIPTS: UserScript[] = [
  {
    id: 'b_cosmetic',
    name: 'Sembunyikan kotak iklan',
    match: '*',
    code: COSMETIC,
    enabled: true,
    atStart: true,
    builtin: true,
    category: 'Privasi',
    description:
      'Menghilangkan slot, spanduk, dan bingkai iklan umum (Google Ads, DoubleClick, dan container iklan) agar halaman lebih bersih dan ringan.',
    note: 'Sangat disarankan tetap aktif untuk pengalaman menjelajah tercepat.',
  },
  {
    id: 'b_copy',
    name: 'Aktifkan salin teks dan klik kanan',
    match: '*',
    code: COPY,
    enabled: false,
    atStart: true,
    builtin: true,
    category: 'Utilitas',
    description:
      'Membuka kembali fitur blok, salin (copy), dan menu klik kanan di situs berita atau artikel yang menguncinya.',
    note: 'Cocok diaktifkan saat Anda sering menyalin referensi atau kutipan teks.',
  },
  {
    id: 'b_dark',
    name: 'Mode gelap paksa untuk semua situs',
    match: '*',
    code: DARK,
    enabled: false,
    atStart: true,
    builtin: true,
    category: 'Tampilan',
    description:
      'Mengubah halaman berlatar putih terang menjadi gelap secara otomatis sambil menjaga warna foto dan video tetap normal.',
    note: 'Bisa sedikit mengubah tampilan situs yang sudah memiliki tema gelap bawaan.',
  },
  {
    id: 'b_float',
    name: 'Sembunyikan banner mengambang (eksperimen)',
    match: '*',
    code: FLOATING,
    enabled: false,
    atStart: false,
    builtin: true,
    category: 'Membaca',
    description:
      'Menyapu banner promosi atau ajakan mengambang berposisi fixed/sticky agar tidak menutupi teks bacaan di layar kecil.',
    note: 'Eksperimen: pada sebagian situs bisa menyembunyikan tombol melayang non-navigasi.',
  },
];

export const CURATED_EXTENSIONS: UserScript[] = [
  {
    id: 'c_anti_popup',
    name: 'Pelindung anti-pop-up ringan',
    match: '*',
    code: ANTI_POPUP,
    enabled: true,
    atStart: true,
    builtin: false,
    category: 'Privasi',
    description:
      'Mencegah jendela pop-up paksa dan menutup lapisan overlay iklan yang mengganggu tanpa menyentuh formulir atau pemutar video.',
    note: 'Aman dipakai sehari-hari di hampir semua situs.',
  },
  {
    id: 'c_lazy_images',
    name: 'Hemat data & muat gambar bertahap',
    match: '*',
    code: LAZY_IMAGES,
    enabled: true,
    atStart: false,
    builtin: false,
    category: 'Performa',
    description:
      'Mengaktifkan pemuatan bertahap (lazy loading) untuk gambar sehingga halaman berat terbuka lebih cepat dan menghemat kuota data.',
    note: 'Sangat ideal di koneksi seluler atau MiFi.',
  },
  {
    id: 'c_video_speed',
    name: 'Kontrol kecepatan video (1x / 1.5x / 2x)',
    match: '*',
    code: VIDEO_SPEED,
    enabled: true,
    atStart: false,
    builtin: false,
    category: 'Media',
    description:
      'Menambahkan tombol cepat pengatur kecepatan putar 1x, 1.5x, dan 2x tepat di bawah video HTML5 untuk mempercepat tontonan atau kuliah.',
    note: 'Ringan dan tidak mengganggu pemutar mini video.',
  },
  {
    id: 'c_focus_read',
    name: 'Baca fokus & redam sidebar',
    match: '*',
    code: FOCUS_READ,
    enabled: true,
    atStart: false,
    builtin: false,
    category: 'Membaca',
    description:
      'Memusatkan kolom artikel utama dan meredupkan sidebar/banner cookie yang mengalihkan perhatian (tetap tampil penuh saat disentuh).',
    note: 'Nyaman untuk membaca blog, dokumentasi, dan berita panjang.',
  },
  {
    id: 'c_scroll_top',
    name: 'Tombol cepat kembali ke atas',
    match: '*',
    code: SCROLL_TOP,
    enabled: true,
    atStart: false,
    builtin: false,
    category: 'Navigasi',
    description:
      'Menampilkan tombol panah atas (↑) di pojok kanan bawah saat Anda menggulir halaman cukup jauh ke bawah.',
    note: 'Hanya muncul ketika diperlukan agar layar tetap lega.',
  },
  {
    id: 'c_show_pass',
    name: 'Tombol lihat sandi saat mengetik',
    match: '*',
    code: SHOW_PASS,
    enabled: true,
    atStart: false,
    builtin: false,
    category: 'Utilitas',
    description:
      'Menambahkan tombol Lihat/Sembunyi di samping kolom kata sandi pada situs yang tidak menyediakannya agar terhindar dari salah ketik.',
    note: 'Berjalan lokal di halaman tanpa mengirim data ke mana pun.',
  },
];

export interface ExtensionRecommendation {
  script: UserScript;
  reason: string;
  installed: boolean;
  priority: number;
}

export interface ExtensionPreset {
  id: string;
  name: string;
  description: string;
  builtinOn: string[];
  curatedIds: string[];
}

export const EXTENSION_PRESETS: ExtensionPreset[] = [
  {
    id: 'balanced',
    name: 'Seimbang (Disarankan)',
    description: 'Paling pas untuk pemakaian harian: blokir iklan, anti-pop-up, dan hemat kuota.',
    builtinOn: ['b_cosmetic'],
    curatedIds: ['c_anti_popup', 'c_lazy_images'],
  },
  {
    id: 'reading',
    name: 'Mode Baca Nyaman',
    description: 'Fokus artikel panjang: bersihkan iklan, redam sidebar, aktifkan salin teks, dan tombol ke atas.',
    builtinOn: ['b_cosmetic', 'b_copy'],
    curatedIds: ['c_focus_read', 'c_scroll_top', 'c_lazy_images'],
  },
  {
    id: 'media',
    name: 'Mode Video & Media',
    description: 'Nonton lebih nyaman dengan blokir iklan, anti-pop-up, dan tombol kecepatan video 1x–2x.',
    builtinOn: ['b_cosmetic'],
    curatedIds: ['c_anti_popup', 'c_video_speed'],
  },
  {
    id: 'minimal',
    name: 'Minimal (Super Ringan)',
    description: 'Hanya mengaktifkan penyembunyi kotak iklan bawaan untuk performa maksimal.',
    builtinOn: ['b_cosmetic'],
    curatedIds: [],
  },
];

export function getExtensionRecommendations(
  installed: UserScript[],
  currentHost: string | null,
  options?: { adBlock?: boolean; ramSaver?: boolean }
): ExtensionRecommendation[] {
  const host = (currentHost ?? '').toLowerCase();
  const isMedia = /youtube|youtu\.be|vimeo|twitch|tiktok|bilibili|dailymotion|video|stream/.test(host);
  const isReading = /wikipedia|medium|news|kompas|detik|tribun|tempo|blog|docs|github|stackoverflow|reddit/.test(host);
  const isPortal = /login|signin|auth|account|bank|mail|admin/.test(host);

  const installedIds = new Set(installed.map((s) => s.id));
  const installedMap = new Map(installed.map((s) => [s.id, s]));

  const picks: ExtensionRecommendation[] = [];

  const pushPick = (script: UserScript, reason: string, priority: number) => {
    const existing = installedMap.get(script.id);
    if (existing?.enabled) return; // already active
    picks.push({
      script: existing ?? script,
      reason,
      installed: installedIds.has(script.id),
      priority,
    });
  };

  if (options?.adBlock !== false) {
    pushPick(
      BUILTIN_SCRIPTS[0],
      'Paling penting untuk menghilangkan kotak iklan agar halaman lebih bersih dan cepat.',
      100
    );
  }
  if (isMedia) {
    pushPick(
      CURATED_EXTENSIONS.find((s) => s.id === 'c_video_speed')!,
      `Cocok untuk situs media (${host.replace(/^www\./, '')}) agar Anda bisa mengatur kecepatan video.`,
      95
    );
  }
  if (isReading) {
    pushPick(
      CURATED_EXTENSIONS.find((s) => s.id === 'c_focus_read')!,
      `Ideal untuk membaca nyaman di ${host.replace(/^www\./, '')} tanpa gangguan sidebar.`,
      92
    );
    pushPick(
      BUILTIN_SCRIPTS[1],
      'Memudahkan menyalin kutipan atau referensi dari artikel.',
      82
    );
  }
  if (isPortal) {
    pushPick(
      CURATED_EXTENSIONS.find((s) => s.id === 'c_show_pass')!,
      'Membantu memeriksa ketikan kata sandi di halaman masuk.',
      90
    );
  }
  if (options?.ramSaver !== false) {
    pushPick(
      CURATED_EXTENSIONS.find((s) => s.id === 'c_lazy_images')!,
      'Selaras dengan mode Hemat RAM untuk mempercepat muat halaman dan hemat kuota.',
      85
    );
  }
  pushPick(
    CURATED_EXTENSIONS.find((s) => s.id === 'c_anti_popup')!,
    'Melindungi dari pop-up paksa dan overlay yang mengganggu.',
    88
  );
  pushPick(
    CURATED_EXTENSIONS.find((s) => s.id === 'c_scroll_top')!,
    'Praktis saat menjelajahi halaman panjang di layar ponsel.',
    70
  );
  pushPick(
    BUILTIN_SCRIPTS[2],
    'Mengurangi silau layar saat membaca situs berlatar putih di malam hari.',
    65
  );

  return picks
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 4);
}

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
    const curatedMeta = new Map(CURATED_EXTENSIONS.map((c) => [c.id, c]));
    const user = this.store.userScripts().map((s) => {
      const meta = curatedMeta.get(s.id);
      if (!meta) return s;
      return {
        ...s,
        description: s.description || meta.description,
        category: s.category || meta.category,
        note: s.note || meta.note,
      };
    });
    return [...builtins, ...user];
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

  installOrEnable(script: UserScript): void {
    if (script.builtin) {
      this.store.setBuiltinEnabled(script.id, true);
      return;
    }
    const list = this.store.userScripts();
    const idx = list.findIndex((item) => item.id === script.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], enabled: true };
    } else {
      list.push({ ...script, enabled: true, builtin: false });
    }
    this.store.saveUserScripts(list);
  }

  applyPreset(preset: ExtensionPreset): void {
    const builtinOn = new Set(preset.builtinOn);
    BUILTIN_SCRIPTS.forEach((b) => {
      this.store.setBuiltinEnabled(b.id, builtinOn.has(b.id));
    });
    const curatedIds = new Set(preset.curatedIds);
    const current = this.store.userScripts();
    const updated = current.map((s) =>
      CURATED_EXTENSIONS.some((c) => c.id === s.id)
        ? { ...s, enabled: curatedIds.has(s.id) }
        : s
    );
    preset.curatedIds.forEach((id) => {
      const template = CURATED_EXTENSIONS.find((c) => c.id === id);
      if (!template) return;
      if (!updated.some((s) => s.id === id)) {
        updated.push({ ...template, enabled: true, builtin: false });
      }
    });
    this.store.saveUserScripts(updated);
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
