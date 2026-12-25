import express from 'express';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;
const HOST = '0.0.0.0';
const APP_VERSION = '2.1.0';

function isPrivateOrLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local')) return true;
  if (h === '::1' || h === '::' || h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

function parseSafeExternalUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (isPrivateOrLocalHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildBridgeScript(options: {
  finalUrl: string;
  cosmeticScript: string;
  miniPlayerScript: string;
  miniPlayerEnabled: boolean;
  rtcScript: string;
  earlyScripts: string[];
  lateScripts: string[];
}): string {
  const payload = JSON.stringify(options);
  return `<script>
(function(){
  const cfg = ${payload};
  window.__modeslMiniPlayerEnabled = Boolean(cfg.miniPlayerEnabled);
  const post = (msg) => {
    try { window.parent.postMessage(msg, '*'); } catch (_) {}
  };

  const runCode = (code) => {
    if (!code) return;
    try { (new Function(code))(); } catch (e) { console.log('ModeSL script error:', e); }
  };

  if (cfg.rtcScript) runCode(cfg.rtcScript);
  if (cfg.cosmeticScript) runCode(cfg.cosmeticScript);
  (cfg.earlyScripts || []).forEach(runCode);

  document.addEventListener('DOMContentLoaded', () => {
    if (cfg.cosmeticScript) runCode(cfg.cosmeticScript);
    if (cfg.miniPlayerScript) runCode(cfg.miniPlayerScript);
    (cfg.lateScripts || []).forEach(runCode);
    post({ type: 'modesl:title', title: document.title || '' });
  });

  // Intercept link clicks so browsing stays inside ModeSL viewport
  document.addEventListener('click', (e) => {
    const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!anchor) return;
    const rawHref = anchor.getAttribute('href') || '';
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:')) return;
    e.preventDefault();
    try {
      const resolved = new URL(rawHref, cfg.finalUrl).toString();
      if (resolved.startsWith('http://') || resolved.startsWith('https://')) {
        post({ type: 'modesl:navigate', url: resolved, newTab: e.metaKey || e.ctrlKey || anchor.target === '_blank' });
      }
    } catch (_) {}
  }, true);

  // Context menu / long press on link or image
  document.addEventListener('contextmenu', (e) => {
    const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    const img = e.target && e.target.closest ? e.target.closest('img[src]') : null;
    if (!anchor && !img) return;
    e.preventDefault();
    let link = null;
    let image = null;
    try { if (anchor) link = new URL(anchor.getAttribute('href'), cfg.finalUrl).toString(); } catch (_) {}
    try { if (img) image = new URL(img.getAttribute('src'), cfg.finalUrl).toString(); } catch (_) {}
    if (link || image) post({ type: 'modesl:context', link, image });
  }, true);

  // Intercept GET form submissions (search engines, forms)
  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (!form || !(form instanceof HTMLFormElement)) return;
    const method = (form.method || 'GET').toUpperCase();
    if (method !== 'GET') return;
    e.preventDefault();
    try {
      const actionUrl = new URL(form.getAttribute('action') || cfg.finalUrl, cfg.finalUrl);
      const fd = new FormData(form);
      for (const [k, v] of fd.entries()) {
        if (typeof v === 'string') actionUrl.searchParams.set(k, v);
      }
      post({ type: 'modesl:navigate', url: actionUrl.toString(), newTab: false });
    } catch (_) {}
  }, true);

  // Find in page + Reader Mode + TTS text extraction
  let findMarks = [];
  let findIndex = -1;

  const clearFind = () => {
    findMarks.forEach((mark) => {
      const parent = mark.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(mark.textContent || ''), mark);
      parent.normalize();
    });
    findMarks = [];
    findIndex = -1;
  };

  const highlightActive = () => {
    findMarks.forEach((m, i) => {
      m.style.background = i === findIndex ? '#FF9F0A' : '#FFD60A';
      m.style.color = '#000';
    });
    if (findIndex >= 0 && findMarks[findIndex]) {
      findMarks[findIndex].scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    post({
      type: 'modesl:find-count',
      current: findMarks.length === 0 ? 0 : findIndex + 1,
      total: findMarks.length
    });
  };

  const performFind = (query) => {
    clearFind();
    const q = (query || '').trim();
    if (!q || !document.body) {
      post({ type: 'modesl:find-count', current: 0, total: 0 });
      return;
    }
    const lowerQ = q.toLowerCase();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const tag = node.parentElement && node.parentElement.tagName;
        if (!tag || tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') return NodeFilter.FILTER_REJECT;
        if (!node.nodeValue || !node.nodeValue.toLowerCase().includes(lowerQ)) return NodeFilter.FILTER_SKIP;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    let current;
    while ((current = walker.nextNode())) nodes.push(current);
    nodes.forEach((textNode) => {
      const text = textNode.nodeValue || '';
      const frag = document.createDocumentFragment();
      let pos = 0;
      let idx;
      const lower = text.toLowerCase();
      while ((idx = lower.indexOf(lowerQ, pos)) !== -1) {
        if (idx > pos) frag.appendChild(document.createTextNode(text.slice(pos, idx)));
        const mark = document.createElement('mark');
        mark.textContent = text.slice(idx, idx + q.length);
        mark.style.cssText = 'background:#FFD60A;color:#000;border-radius:2px;padding:0 1px;';
        frag.appendChild(mark);
        findMarks.push(mark);
        pos = idx + q.length;
      }
      if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
      if (textNode.parentNode) textNode.parentNode.replaceChild(frag, textNode);
    });
    findIndex = findMarks.length > 0 ? 0 : -1;
    highlightActive();
  };

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'modesl:find') {
      performFind(data.query);
    } else if (data.type === 'modesl:find-step') {
      if (findMarks.length === 0) return;
      findIndex = (findIndex + (data.forward ? 1 : -1) + findMarks.length) % findMarks.length;
      highlightActive();
    } else if (data.type === 'modesl:get-text') {
      const txt = (document.body && document.body.innerText || '').slice(0, 30000);
      post({ type: 'modesl:text-result', text: txt });
    } else if (data.type === 'modesl:reader') {
      let best = null;
      let max = 0;
      const els = document.querySelectorAll('article,main,section,div');
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        let n = 0;
        const ch = el.children;
        for (let j = 0; j < ch.length; j++) {
          if (ch[j].tagName === 'P') n += (ch[j].innerText || '').length;
        }
        if (n > max) { max = n; best = el; }
      }
      if (!best || max < 200) {
        post({ type: 'modesl:reader-result', ok: false });
        return;
      }
      const c = best.cloneNode(true);
      ['script','style','iframe','nav','aside','form','button','noscript','svg','footer'].forEach((t) => {
        c.querySelectorAll(t).forEach((x) => x.remove());
      });
      post({
        type: 'modesl:reader-result',
        ok: true,
        title: document.title || '',
        html: c.innerHTML
      });
    } else if (data.type === 'modesl:mini-player') {
      const enabled = Boolean(data.enabled);
      window.__modeslMiniPlayerEnabled = enabled;
      if (typeof window.__modeslSetMiniPlayerEnabled === 'function') {
        window.__modeslSetMiniPlayerEnabled(enabled);
      }
    }
  });
})();
</script>`;
}

function buildInjectedHeadHtml(options: {
  finalUrl: string;
  textZoom: number;
  highContrast: boolean;
  looseText: boolean;
}): string {
  let a11yCss = `html { color-scheme: dark; }`;
  if (options.textZoom !== 100) {
    a11yCss += ` body { zoom: ${(options.textZoom / 100).toFixed(2)}; }`;
  }
  if (options.highContrast) {
    a11yCss += ` html { filter: contrast(1.3) !important; } a { text-decoration: underline !important; }`;
  }
  if (options.looseText) {
    a11yCss += ` body, body * { line-height: 1.6 !important; letter-spacing: .03em !important; word-spacing: .1em !important; }`;
  }
  return `<base href="${escapeHtml(options.finalUrl)}" target="_self" />` +
    `<style id="modesl-a11y-style">${a11yCss}</style>`;
}

async function checkTcpReachable(rawProxyUrl: string): Promise<boolean> {
  try {
    const parsed = new URL(rawProxyUrl);
    const port = Number(parsed.port);
    const host = parsed.hostname;
    if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
      return false;
    }
    return await new Promise<boolean>((resolve) => {
      const socket = net.createConnection({ host, port, timeout: 1500 });
      socket.on('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.on('timeout', () => {
        socket.destroy();
        resolve(false);
      });
      socket.on('error', () => {
        socket.destroy();
        resolve(false);
      });
    });
  } catch {
    return false;
  }
}

function isAllowedRouterHost(rawHost: string): string | null {
  const cleaned = rawHost
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/[/#?].*$/, '');
  if (!cleaned || !/^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(cleaned)) return null;
  const hostOnly = cleaned.split(':')[0].toLowerCase();
  if (hostOnly === 'localhost' || hostOnly.endsWith('.localhost')) return null;
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostOnly);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 0 || a === 127) return null;
    if (a === 169 && b === 254) return null;
  }
  return cleaned;
}

async function probeRouterHost(host: string): Promise<{
  host: string;
  reachable: boolean;
  isMiFiApi: boolean;
  label: string;
  latencyMs: number;
}> {
  const started = Date.now();
  const [hostname, portStr] = host.split(':');
  const port = portStr ? Number(portStr) : 80;

  const tcpOk = await new Promise<boolean>((resolve) => {
    const socket = net.createConnection({ host: hostname, port, timeout: 1100 });
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(false);
    });
  });

  if (!tcpOk) {
    return {
      host,
      reachable: false,
      isMiFiApi: false,
      label: 'Tidak terjangkau',
      latencyMs: Date.now() - started,
    };
  }

  // Probe HiMiFi / M6 JSON API without sending credentials
  let isMiFiApi = false;
  try {
    const resp = await fetch(`http://${host}/himiapi/json`, {
      method: 'POST',
      headers: {
        Accept: 'application/json, text/plain, */*',
        'Content-Type': 'application/json;charset=UTF-8',
      },
      body: JSON.stringify({ cmdid: 'getallstatus', sessionId: '' }),
      signal: AbortSignal.timeout(1400),
    });
    const text = await resp.text();
    if (text.includes('"reply"') || text.includes('SessionOut') || text.includes('cmdid')) {
      isMiFiApi = true;
    }
  } catch {
    // Reachable on port 80, but not HiMiFi JSON API
  }

  return {
    host,
    reachable: true,
    isMiFiApi,
    label: isMiFiApi ? 'Router MiFi M6 (API terdeteksi)' : 'Server / Gateway HTTP aktif',
    latencyMs: Date.now() - started,
  };
}

function collectNetworkInterfaces(): {
  interfaces: Array<{ name: string; address: string; subnet: string }>;
  gatewayHints: string[];
} {
  const nets = os.networkInterfaces();
  const interfaces: Array<{ name: string; address: string; subnet: string }> = [];
  const gatewayHints = new Set<string>();

  for (const [name, list] of Object.entries(nets)) {
    if (!list) continue;
    for (const info of list) {
      if (info.family !== 'IPv4' || info.internal) continue;
      const parts = info.address.split('.');
      if (parts.length !== 4) continue;
      const subnet = `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
      interfaces.push({ name, address: info.address, subnet });
      const gw = `${parts[0]}.${parts[1]}.${parts[2]}.1`;
      if (gw !== info.address) gatewayHints.add(gw);
    }
  }

  return { interfaces, gatewayHints: Array.from(gatewayHints) };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Browse / Fetch page endpoint
  app.post('/api/browse', async (req, res) => {
    const {
      url,
      userAgent,
      sendDnt = true,
      noCache = false,
      route = 'DIRECT',
      proxyUrl = '',
      strictProxy = false,
      textZoom = 100,
      highContrast = false,
      looseText = false,
      cosmeticScript = '',
      miniPlayerScript = '',
      miniPlayerEnabled = false,
      rtcScript = '',
      earlyScripts = [],
      lateScripts = [],
    } = req.body ?? {};

    const parsed = parseSafeExternalUrl(String(url ?? ''));
    if (!parsed) {
      res.status(400).json({ error: 'URL tidak valid atau dibatasi.' });
      return;
    }

    const originalHost = parsed.hostname.toLowerCase().replace(/^www\./, '');
    let usedRoute: 'DIRECT' | 'PROXY' = route === 'PROXY' ? 'PROXY' : 'DIRECT';
    let proxyFallback = false;

    if (usedRoute === 'PROXY') {
      const reachable = await checkTcpReachable(String(proxyUrl || ''));
      if (!reachable) {
        if (strictProxy) {
          res.status(503).json({
            error:
              'Proxy wajib aktif tetapi tidak terjangkau. Periksa alamat proxy di Pengaturan → Akses otomatis atau matikan mode wajib proxy.',
            code: 'PROXY_UNREACHABLE',
          });
          return;
        }
        usedRoute = 'DIRECT';
        proxyFallback = true;
      }
    }

    try {
      const headers: Record<string, string> = {
        'User-Agent':
          typeof userAgent === 'string' && userAgent.trim()
            ? userAgent.trim()
            : 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/*,*/*;q=0.8',
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'Upgrade-Insecure-Requests': '1',
      };
      if (sendDnt) {
        headers['DNT'] = '1';
        headers['Sec-GPC'] = '1';
      }
      if (noCache) {
        headers['Cache-Control'] = 'no-cache';
        headers['Pragma'] = 'no-cache';
      }

      const upstream = await fetch(parsed.toString(), {
        method: 'GET',
        headers,
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      });

      const finalUrl = upstream.url || parsed.toString();
      const finalHost = new URL(finalUrl).hostname.toLowerCase().replace(/^www\./, '');
      const contentType = (upstream.headers.get('content-type') || 'text/html').toLowerCase();
      const status = upstream.status;

      if (contentType.startsWith('image/')) {
        const buf = Buffer.from(await upstream.arrayBuffer());
        const b64 = buf.toString('base64');
        const imgHtml = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#000;display:flex;align-items:center;justify-content:center;min-height:100vh}img{max-width:100%;max-height:100vh;object-fit:contain}</style></head><body><img src="data:${escapeHtml(contentType)};base64,${b64}" alt="" /></body></html>`;
        res.json({
          finalUrl,
          originalHost,
          finalHost,
          status,
          contentType,
          title: path.basename(new URL(finalUrl).pathname) || 'Gambar',
          html: imgHtml,
          textSample: '',
          rawTextLength: 0,
          usedRoute,
          proxyFallback,
        });
        return;
      }

      if (!contentType.includes('html') && !contentType.includes('xml')) {
        const text = await upstream.text();
        const plainHtml = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#111;color:#e5e5ea;font:13px/1.5 ui-monospace,monospace;white-space:pre-wrap;word-break:break-word}</style></head><body>${escapeHtml(text.slice(0, 100000))}</body></html>`;
        res.json({
          finalUrl,
          originalHost,
          finalHost,
          status,
          contentType,
          title: finalUrl,
          html: plainHtml,
          textSample: text.slice(0, 1200),
          rawTextLength: text.length,
          usedRoute,
          proxyFallback,
        });
        return;
      }

      let rawHtml = await upstream.text();
      // Strip meta CSP frame-ancestors / X-Frame-Options meta tags if present
      rawHtml = rawHtml.replace(/<meta[^>]+http-equiv=["']?(?:Content-Security-Policy|X-Frame-Options)["']?[^>]*>/gi, '');

      const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(rawHtml);
      const title = titleMatch
        ? titleMatch[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
        : finalHost;

      const fullVisibleText = rawHtml
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const rawTextLength = fullVisibleText.length;
      const textSample = rawTextLength <= 1200 ? fullVisibleText : fullVisibleText.slice(0, 1200);

      const headInject = buildInjectedHeadHtml({
        finalUrl,
        textZoom: Number(textZoom) || 100,
        highContrast: Boolean(highContrast),
        looseText: Boolean(looseText),
      });

      const bridgeInject = buildBridgeScript({
        finalUrl,
        cosmeticScript: String(cosmeticScript || ''),
        miniPlayerScript: String(miniPlayerScript || ''),
        miniPlayerEnabled: Boolean(miniPlayerEnabled),
        rtcScript: String(rtcScript || ''),
        earlyScripts: Array.isArray(earlyScripts) ? earlyScripts.map(String) : [],
        lateScripts: Array.isArray(lateScripts) ? lateScripts.map(String) : [],
      });

      let patchedHtml = rawHtml;
      if (/<head[^>]*>/i.test(patchedHtml)) {
        patchedHtml = patchedHtml.replace(/<head[^>]*>/i, (m) => `${m}\n${headInject}`);
      } else {
        patchedHtml = `<head>${headInject}</head>\n${patchedHtml}`;
      }

      if (/<\/body>/i.test(patchedHtml)) {
        patchedHtml = patchedHtml.replace(/<\/body>/i, `${bridgeInject}\n</body>`);
      } else {
        patchedHtml += `\n${bridgeInject}`;
      }

      res.json({
        finalUrl,
        originalHost,
        finalHost,
        status,
        contentType,
        title,
        html: patchedHtml,
        textSample,
        rawTextLength,
        usedRoute,
        proxyFallback,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Koneksi gagal';
      res.status(502).json({ error: msg, usedRoute, proxyFallback });
    }
  });

  // TCP reachability check for configured proxy URL
  app.post('/api/proxy/test', async (req, res) => {
    const raw = String(req.body?.proxyUrl ?? '');
    const reachable = await checkTcpReachable(raw);
    res.json({ reachable });
  });

  // Egress IP check (matches checkProxyEgress in MainActivity.kt)
  app.post('/api/egress', async (req, res) => {
    const proxyUrl = String(req.body?.proxyUrl ?? '');
    try {
      const parsed = new URL(proxyUrl);
      const port = Number(parsed.port);
      if (!parsed.hostname || port < 1 || port > 65535) {
        res.status(400).json({ error: 'Atur alamat proxy yang valid terlebih dahulu.' });
        return;
      }
    } catch {
      res.status(400).json({ error: 'Atur alamat proxy yang valid terlebih dahulu.' });
      return;
    }

    try {
      const resp = await fetch('https://ipapi.co/json/', {
        headers: { 'User-Agent': 'ModeSL-Web/2.1.0' },
        signal: AbortSignal.timeout(10000),
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const json = (await resp.json()) as {
        ip?: string;
        city?: string;
        region?: string;
        country_name?: string;
      };
      const ip = json.ip || '';
      if (!ip) throw new Error('Layanan tidak mengembalikan IP');
      const locationParts = [json.city, json.region, json.country_name]
        .filter((v): v is string => Boolean(v && v.trim()))
        .filter((v, idx, arr) => arr.indexOf(v) === idx);
      const location = locationParts.join(', ');
      const isJakarta =
        (json.city || '').toLowerCase().includes('jakarta') ||
        (json.region || '').toLowerCase().includes('jakarta');

      res.json({
        ip,
        location: location || 'lokasi tidak diketahui',
        isJakarta,
      });
    } catch (err) {
      res.status(502).json({
        error: `Pemeriksaan IP gagal: ${err instanceof Error ? err.message : 'koneksi tidak tersedia'}`,
      });
    }
  });

  // MiFi Manager M6 JSON API proxy (/himiapi/json)
  app.post('/api/router-proxy', async (req, res) => {
    const rawHost = String(req.headers['x-router-host'] ?? '192.168.100.1');
    const targetHost = isAllowedRouterHost(rawHost);
    if (!targetHost) {
      res.status(400).json({ reply: 'error', message: 'Alamat router tidak valid.' });
      return;
    }
    try {
      const authHeader = String(req.headers['authorization'] ?? '');
      const upstream = await fetch(`http://${targetHost}/himiapi/json`, {
        method: 'POST',
        headers: {
          Accept: 'application/json, text/plain, */*',
          'Content-Type': 'application/json;charset=UTF-8',
          Authorization: authHeader,
        },
        body: JSON.stringify(req.body ?? {}),
        signal: AbortSignal.timeout(8000),
      });
      const text = await upstream.text();
      res.status(upstream.status).setHeader('Content-Type', 'application/json; charset=utf-8');
      res.send(text);
    } catch {
      res.status(502).json({ error: 'Router unreachable' });
    }
  });

  // Automatic network, proxy, and connected router/server detection for Super User
  app.post('/api/network/detect', async (req, res) => {
    const proxyUrl = String(req.body?.proxyUrl ?? '');
    const customRouterHost = isAllowedRouterHost(String(req.body?.customRouterHost ?? ''));
    const { interfaces, gatewayHints } = collectNetworkInterfaces();

    const candidateSet = new Set<string>();
    if (customRouterHost) candidateSet.add(customRouterHost);
    gatewayHints.forEach((h) => candidateSet.add(h));
    ['192.168.100.1', '192.168.8.1', '192.168.1.1', '192.168.0.1', '192.168.43.1', '10.0.0.1'].forEach(
      (h) => candidateSet.add(h)
    );
    const candidates = Array.from(candidateSet).slice(0, 8);

    const [proxyReachable, internetResult, probedRouters] = await Promise.all([
      proxyUrl ? checkTcpReachable(proxyUrl) : Promise.resolve(false),
      (async () => {
        try {
          const resp = await fetch('https://ipapi.co/json/', {
            headers: { 'User-Agent': 'ModeSL-Web/2.1.0' },
            signal: AbortSignal.timeout(2500),
          });
          if (!resp.ok) return { online: false as const };
          const json = (await resp.json()) as {
            ip?: string;
            city?: string;
            region?: string;
            country_name?: string;
          };
          const location = [json.city, json.region, json.country_name]
            .filter((v): v is string => Boolean(v && v.trim()))
            .filter((v, idx, arr) => arr.indexOf(v) === idx)
            .join(', ');
          const isJakarta =
            (json.city || '').toLowerCase().includes('jakarta') ||
            (json.region || '').toLowerCase().includes('jakarta');
          return {
            online: true as const,
            ip: json.ip || undefined,
            location: location || undefined,
            isJakarta,
          };
        } catch {
          return { online: false as const };
        }
      })(),
      Promise.all(candidates.map((h) => probeRouterHost(h))),
    ]);

    const sortedRouters = probedRouters
      .filter((r) => r.reachable)
      .sort((a, b) => Number(b.isMiFiApi) - Number(a.isMiFiApi) || a.latencyMs - b.latencyMs);

    res.json({
      proxy: { url: proxyUrl, reachable: proxyReachable },
      internet: internetResult,
      interfaces,
      routers: sortedRouters,
      recommendedRoute: proxyReachable ? 'PROXY' : 'DIRECT',
      detectedAt: Date.now(),
    });
  });

  // Greasy Fork extension search
  app.get('/api/extensions/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const site = typeof req.query.site === 'string' ? req.query.site.trim() : '';
    if (!q && !site) {
      res.status(400).json({ error: 'Kata kunci atau situs diperlukan.' });
      return;
    }
    const targetUrl = site
      ? `https://greasyfork.org/en/scripts/by-site/${encodeURIComponent(site)}.json`
      : `https://greasyfork.org/en/scripts.json?sort=total_installs&q=${encodeURIComponent(q)}`;

    try {
      const resp = await fetch(targetUrl, {
        headers: { 'User-Agent': 'ModeSL-Web/2.1.0', Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const arr = (await resp.json()) as Array<{
        id?: number | string;
        name?: string;
        description?: string;
        total_installs?: number;
        code_url?: string;
      }>;
      const hits = (Array.isArray(arr) ? arr : [])
        .filter(
          (item) =>
            typeof item.code_url === 'string' &&
            (item.code_url.startsWith('https://greasyfork.org/') ||
              item.code_url.startsWith('https://update.greasyfork.org/'))
        )
        .slice(0, 25)
        .map((item) => ({
          id: String(item.id ?? ''),
          name: String(item.name ?? 'Tanpa nama'),
          desc: String(item.description ?? ''),
          installs: Number(item.total_installs ?? 0),
          codeUrl: String(item.code_url ?? ''),
        }));
      res.json({ hits });
    } catch {
      res.status(502).json({ error: 'Gagal mencari. Periksa koneksi atau proxy.' });
    }
  });

  // Fetch Greasy Fork script source
  app.get('/api/extensions/fetch', async (req, res) => {
    const codeUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (
      !codeUrl.startsWith('https://greasyfork.org/') &&
      !codeUrl.startsWith('https://update.greasyfork.org/')
    ) {
      res.status(400).json({ error: 'Sumber skrip tidak diizinkan.' });
      return;
    }
    try {
      const resp = await fetch(codeUrl, {
        headers: { 'User-Agent': 'ModeSL-Web/2.1.0' },
        signal: AbortSignal.timeout(15000),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const code = await resp.text();
      if (code.length > 600_000) throw new Error('Terlalu besar');
      res.json({ code });
    } catch {
      res.status(502).json({ error: 'Gagal mengunduh ekstensi.' });
    }
  });

  // Update blocklist from StevenBlack hosts
  app.post('/api/blocklist/update', async (_req, res) => {
    try {
      const resp = await fetch(
        'https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts',
        { signal: AbortSignal.timeout(25000) }
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const text = await resp.text();
      const domains = new Set<string>();
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.split('#')[0].trim();
        if (!line) continue;
        const parts = line.split(/\s+/);
        const host = (parts.length >= 2 ? parts[1] : parts[0]).toLowerCase();
        if (host === 'localhost' || !host.includes('.') || /^\d/.test(host)) continue;
        domains.add(host);
      }
      res.json({ count: domains.size, domains: Array.from(domains).slice(0, 25000) });
    } catch {
      res.status(502).json({ error: 'Gagal memperbarui daftar. Periksa koneksi.' });
    }
  });

  // Check GitHub latest release (AppUpdater.kt)
  app.get('/api/updates/check', async (_req, res) => {
    try {
      const resp = await fetch(
        'https://api.github.com/repos/developmentrewind-arch/MySL-by-Rekaulang/releases/latest',
        {
          headers: {
            Accept: 'application/vnd.github+json',
            'User-Agent': 'ModeSL-Web',
          },
          signal: AbortSignal.timeout(15000),
        }
      );
      if (!resp.ok) {
        res.status(502).json({
          error: `GitHub tidak dapat memberikan informasi rilis (HTTP ${resp.status}).`,
        });
        return;
      }
      const release = (await resp.json()) as {
        tag_name?: string;
        html_url?: string;
      };
      const tag = String(release.tag_name || '').trim();
      res.json({
        currentVersion: APP_VERSION,
        latestTag: tag,
        releaseUrl: release.html_url || '',
      });
    } catch {
      res.status(502).json({ error: 'Pemeriksaan pembaruan gagal.' });
    }
  });

  // Download file proxy
  app.get('/api/download', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const parsed = parseSafeExternalUrl(rawUrl);
    if (!parsed) {
      res.status(400).send('URL tidak valid.');
      return;
    }
    try {
      const upstream = await fetch(parsed.toString(), {
        signal: AbortSignal.timeout(30000),
      });
      if (!upstream.ok) {
        res.status(upstream.status).send(`HTTP ${upstream.status}`);
        return;
      }
      const fileName =
        path.basename(parsed.pathname).replace(/[^A-Za-z0-9._ -]/g, '_') || 'download';
      const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.send(buf);
    } catch {
      res.status(502).send('Gagal mengunduh file.');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`ModeSL server listening on http://${HOST}:${PORT}`);
  });
}

startServer();
