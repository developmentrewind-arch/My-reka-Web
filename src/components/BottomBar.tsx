import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Lock,
  RotateCw,
  Share,
  X,
} from 'lucide-react';
import { Route } from '../types';

interface BottomBarProps {
  addressRef: React.RefObject<HTMLInputElement | null>;
  isStart: boolean;
  url: string;
  loading: boolean;
  progress: number;
  route: Route;
  siteRoutedViaProxy: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  findOpen: boolean;
  findQuery: string;
  findStatus: string;
  onFindQueryChange: (q: string) => void;
  onFindStep: (forward: boolean) => void;
  onFindClose: () => void;
  onNavigate: (input: string) => void;
  onOpenPageMenu: () => void;
  onReloadOrStop: () => void;
  onBack: () => void;
  onForward: () => void;
  onShare: () => void;
  onOpenLibrary: () => void;
  onOpenTabs: () => void;
  onNewTab: () => void;
}

function formatDisplayHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).host.replace(/^www\./, '') || rawUrl;
  } catch {
    return rawUrl;
  }
}

export const BottomBar: React.FC<BottomBarProps> = ({
  addressRef,
  isStart,
  url,
  loading,
  progress,
  route,
  siteRoutedViaProxy,
  canGoBack,
  canGoForward,
  findOpen,
  findQuery,
  findStatus,
  onFindQueryChange,
  onFindStep,
  onFindClose,
  onNavigate,
  onOpenPageMenu,
  onReloadOrStop,
  onBack,
  onForward,
  onShare,
  onOpenLibrary,
  onOpenTabs,
  onNewTab,
}) => {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');
  const findInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (findOpen) {
      setTimeout(() => findInputRef.current?.focus(), 30);
    }
  }, [findOpen]);

  const displayValue = focused
    ? draft
    : isStart || !url
    ? ''
    : formatDisplayHost(url);

  const isHttps = !isStart && url.startsWith('https://');
  const isProxied = route === 'PROXY' && siteRoutedViaProxy;

  return (
    <div className="bg-[#1C1C1E] shrink-0 select-none">
      {/* Progress indicator */}
      <div className="h-[2px] w-full bg-transparent overflow-hidden">
        {loading ? (
          <div
            className="h-full bg-[#0A84FF] transition-all duration-150"
            style={{ width: `${Math.max(5, Math.min(100, progress))}%` }}
          />
        ) : null}
      </div>

      {/* Find in page bar */}
      {findOpen ? (
        <div className="flex items-center gap-1.5 px-2 py-1.5 bg-[#1C1C1E] border-b border-[#38383A]/40">
          <input
            ref={findInputRef}
            type="text"
            value={findQuery}
            onChange={(e) => onFindQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onFindStep(true);
              }
            }}
            placeholder="Cari di halaman"
            className="flex-1 h-[44px] px-3.5 rounded-full bg-[#2C2C2E] text-white placeholder-[#8E8E93] text-[15px] outline-none"
          />
          <span className="min-w-[44px] text-center text-[13px] text-[#8E8E93] tabular-nums">
            {findStatus}
          </span>
          <button
            type="button"
            onClick={() => onFindStep(false)}
            aria-label="Cocok sebelumnya"
            className="w-[44px] h-[44px] flex items-center justify-center text-[#0A84FF] hover:bg-white/5 rounded-full cursor-pointer"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onFindStep(true)}
            aria-label="Cocok berikutnya"
            className="w-[44px] h-[44px] flex items-center justify-center text-[#0A84FF] hover:bg-white/5 rounded-full cursor-pointer"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onFindClose}
            className="px-2.5 h-[44px] text-[15px] font-bold text-[#0A84FF] hover:bg-white/5 rounded-lg cursor-pointer whitespace-nowrap"
          >
            Selesai
          </button>
        </div>
      ) : null}

      {/* Safari-style bottom address pill */}
      <div className="px-3 pt-1.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onNavigate(draft);
            addressRef.current?.blur();
          }}
          className="h-[44px] rounded-full bg-[#2C2C2E] flex items-center overflow-hidden"
        >
          <button
            type="button"
            onClick={onOpenPageMenu}
            aria-label="Pengaturan halaman dan ukuran teks"
            className="w-[52px] h-full flex items-center justify-center text-white hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <span className="text-[13px] leading-none">A</span>
            <span className="text-[19px] leading-none font-normal">A</span>
          </button>

          <div className="flex-1 flex items-center justify-center min-w-0 h-full">
            {!focused && isHttps ? (
              <Lock
                aria-label="Koneksi aman"
                className={`w-3.5 h-3.5 mr-1.5 shrink-0 ${
                  isProxied ? 'text-[#0A84FF]' : 'text-[#8E8E93]'
                }`}
              />
            ) : null}
            <input
              ref={addressRef}
              type="text"
              value={displayValue}
              placeholder="Cari atau ketik situs web"
              onFocus={(e) => {
                setFocused(true);
                const val = isStart ? '' : url;
                setDraft(val);
                const target = e.currentTarget;
                requestAnimationFrame(() => target.select());
              }}
              onBlur={() => {
                setFocused(false);
              }}
              onChange={(e) => setDraft(e.target.value)}
              className={`w-full h-full bg-transparent text-[16px] text-white placeholder-[#8E8E93] outline-none px-1.5 ${
                focused ? 'text-left' : 'text-center'
              }`}
            />
          </div>

          <button
            type="button"
            onClick={onReloadOrStop}
            aria-label="Muat ulang atau hentikan"
            className="w-[48px] h-full flex items-center justify-center text-white hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            {loading ? <X className="w-5 h-5" /> : <RotateCw className="w-[18px] h-[18px]" />}
          </button>
        </form>
      </div>

      {/* Bottom 5-icon navigation toolbar */}
      <div className="h-[52px] grid grid-cols-5 items-center">
        <button
          type="button"
          onClick={onBack}
          disabled={!canGoBack}
          aria-label="Kembali"
          className={`h-full flex items-center justify-center text-[#0A84FF] transition-opacity ${
            canGoBack ? 'opacity-100 cursor-pointer hover:bg-white/5' : 'opacity-35 cursor-default'
          }`}
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <button
          type="button"
          onClick={onForward}
          disabled={!canGoForward}
          aria-label="Maju"
          className={`h-full flex items-center justify-center text-[#0A84FF] transition-opacity ${
            canGoForward ? 'opacity-100 cursor-pointer hover:bg-white/5' : 'opacity-35 cursor-default'
          }`}
        >
          <ChevronRight className="w-6 h-6" />
        </button>

        <button
          type="button"
          onClick={onShare}
          aria-label="Bagikan"
          className="h-full flex items-center justify-center text-[#0A84FF] hover:bg-white/5 cursor-pointer"
        >
          <Share className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onOpenLibrary}
          aria-label="Markah dan riwayat"
          className="h-full flex items-center justify-center text-[#0A84FF] hover:bg-white/5 cursor-pointer"
        >
          <BookOpen className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onOpenTabs}
          onContextMenu={(e) => {
            e.preventDefault();
            onNewTab();
          }}
          aria-label="Tab"
          className="h-full flex items-center justify-center text-[#0A84FF] hover:bg-white/5 cursor-pointer"
        >
          <Copy className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
