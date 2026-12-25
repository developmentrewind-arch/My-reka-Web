const EXTRA_LIST_KEY = 'modesl_extra_blocklist';

const AD_URL_PATTERN =
  /(?:^|[/._?&=-])(?:ads|advert|advertising|advertisement|adserver|adservice|pagead|sponsor(?:ed)?|promoted)(?:[/._?&=-]|$)/i;

const KNOWN_VERIFICATION_PROVIDERS = [
  'recaptcha.net',
  'hcaptcha.com',
  'challenges.cloudflare.com',
  'arkoselabs.com',
  'funcaptcha.com',
  'geetest.com',
];

export const COSMETIC_SCRIPT = `(() => {
  if (window.__modeslAdBlockInstalled) return;
  window.__modeslAdBlockInstalled = true;
  const adToken = /(^|[-_\\s])(ad|ads|advert|advertisement|sponsor|sponsored|promoted)([-_\\s]|$)/i;
  const selector = [
    'iframe[src*="doubleclick.net"]',
    'iframe[src*="googlesyndication.com"]',
    'iframe[src*="googleadservices.com"]',
    '[id^="google_ads_"]',
    '[id^="div-gpt-ad"]',
    '[data-ad-slot]',
    '[data-ad-client]',
    '[data-ad-unit]',
    '[class~="ad"]',
    '[class~="ads"]',
    '[class*="advertisement"]',
    '[class*="sponsored"]'
  ].join(',');
  const hideElement = el => {
    const label = [
      el.id,
      typeof el.className === 'string' ? el.className : '',
      el.getAttribute && el.getAttribute('aria-label') || '',
      el.getAttribute && el.getAttribute('data-ad') || ''
    ].join(' ');
    if ((el.matches && el.matches(selector)) || (adToken.test(label) && !(el.querySelector && el.querySelector('video')))) {
      el.style.setProperty('display', 'none', 'important');
    }
  };
  const hide = root => {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll(selector).forEach(hideElement);
    root.querySelectorAll('iframe,div,aside,section').forEach(hideElement);
  };
  hide(document);
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(records => records.forEach(record =>
      record.addedNodes.forEach(node => {
        if (node.nodeType === 1) {
          hideElement(node);
          hide(node);
        }
      })
    )).observe(document, { childList: true, subtree: true });
  }
})();`;

class AdBlockerEngine {
  private domains = new Set<string>();
  public blockedCount = 0;
  private loaded = false;

  parseHostLine(raw: string): string | null {
    const line = raw.split('#')[0].trim();
    if (!line) return null;
    const parts = line.split(/\s+/);
    const host = (parts.length >= 2 ? parts[1] : parts[0]).toLowerCase();
    if (host === 'localhost' || !host.includes('.') || /^\d/.test(host)) return null;
    return host;
  }

  async load(): Promise<void> {
    if (this.loaded) return;
    const next = new Set<string>();
    try {
      const res = await fetch('/blocklist.txt');
      if (res.ok) {
        const text = await res.text();
        for (const line of text.split(/\r?\n/)) {
          const parsed = this.parseHostLine(line);
          if (parsed) next.add(parsed);
        }
      }
    } catch {
      // fallback silently
    }
    try {
      const rawExtra = localStorage.getItem(EXTRA_LIST_KEY);
      if (rawExtra) {
        const arr = JSON.parse(rawExtra) as string[];
        if (Array.isArray(arr)) {
          for (const d of arr) next.add(d);
        }
      }
    } catch {
      // ignore invalid cache
    }
    this.domains = next;
    this.loaded = true;
  }

  setExtraDomains(extra: string[]): number {
    try {
      localStorage.setItem(EXTRA_LIST_KEY, JSON.stringify(extra));
    } catch {
      // ignore quota
    }
    for (const d of extra) this.domains.add(d);
    return this.domains.size;
  }

  size(): number {
    return this.domains.size;
  }

  private normalizeHost(host: string | null | undefined): string {
    if (!host) return '';
    return host
      .trim()
      .toLowerCase()
      .replace(/^\[|\]$/g, '')
      .replace(/:\d+$/, '')
      .replace(/\.+$/, '')
      .replace(/^www\./, '');
  }

  isVerificationUrl(host: string | null | undefined, pathAndQuery: string): boolean {
    const h = this.normalizeHost(host);
    if (!h) return false;
    if (KNOWN_VERIFICATION_PROVIDERS.some((p) => h === p || h.endsWith(`.${p}`))) {
      return true;
    }
    return (
      (h === 'google.com' ||
        h.endsWith('.google.com') ||
        h === 'gstatic.com' ||
        h.endsWith('.gstatic.com')) &&
      pathAndQuery.toLowerCase().includes('recaptcha')
    );
  }

  isBlocked(host: string | null | undefined): boolean {
    let h = this.normalizeHost(host);
    if (!h || h === 'localhost' || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(h)) return false;
    while (h.includes('.')) {
      if (this.domains.has(h)) return true;
      h = h.slice(h.indexOf('.') + 1);
    }
    return false;
  }

  shouldBlockRequest(
    host: string | null | undefined,
    pathAndQuery: string,
    isMainFrame: boolean
  ): boolean {
    if (this.isVerificationUrl(host, pathAndQuery)) return false;
    if (this.isBlocked(host)) return true;
    return !isMainFrame && AD_URL_PATTERN.test(pathAndQuery);
  }

  isAdUrl(host: string | null | undefined, pathAndQuery: string, isMainFrame = false): boolean {
    return this.shouldBlockRequest(host, pathAndQuery, isMainFrame);
  }

  incrementBlocked(by = 1): number {
    this.blockedCount += by;
    return this.blockedCount;
  }
}

export const adBlocker = new AdBlockerEngine();
