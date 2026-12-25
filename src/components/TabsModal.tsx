import React from 'react';
import { Plus, X } from 'lucide-react';
import { Tab } from '../types';

interface TabsModalProps {
  open: boolean;
  tabs: Tab[];
  currentTab: Tab;
  onSelect: (tab: Tab) => void;
  onCloseTab: (tab: Tab) => void;
  onNewTab: () => void;
  onDone: () => void;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export const TabsModal: React.FC<TabsModalProps> = ({
  open,
  tabs,
  currentTab,
  onSelect,
  onCloseTab,
  onNewTab,
  onDone,
}) => {
  if (!open) return null;

  const contextTabs = tabs.filter((t) => t.profileId === currentTab.profileId);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Daftar Tab"
    >
      <div className="flex-1 overflow-y-auto p-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 max-w-6xl mx-auto">
          {contextTabs.map((t) => {
            const hostName = hostOf(t.url);
            const title = t.isStart
              ? t.profileId
                ? `Halaman Awal · ${t.profileLabel || 'Profil'}`
                : 'Halaman Awal'
              : t.title || hostName || 'Tab';
            const subtitle = t.isStart
              ? t.profileId
                ? t.profileLabel || 'Profil terpisah'
                : 'Favorit'
              : hostName;
            const isCurrent = t.id === currentTab.id;

            return (
              <div
                key={t.id}
                className={`rounded-[14px] bg-[#1C1C1E] overflow-hidden flex flex-col transition-all ${
                  isCurrent ? 'ring-[3px] ring-[#0A84FF]' : 'ring-1 ring-[#38383A]/50'
                }`}
              >
                <div className="flex items-center pl-2.5 h-[44px] shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(t);
                      onDone();
                    }}
                    className="flex-1 text-left text-[13px] font-bold text-white truncate cursor-pointer pr-1"
                  >
                    {title}
                  </button>
                  <button
                    type="button"
                    onClick={() => onCloseTab(t)}
                    aria-label="Tutup tab"
                    className="w-[44px] h-[44px] flex items-center justify-center text-white hover:bg-white/10 rounded-full cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSelect(t);
                    onDone();
                  }}
                  className="h-[180px] w-full bg-black flex flex-col items-center justify-center p-3 text-center cursor-pointer hover:bg-[#101012] transition-colors"
                >
                  <span className="text-[14px] text-[#8E8E93] break-all line-clamp-2">
                    {subtitle || 'Tab'}
                  </span>
                  {!t.isStart && t.url ? (
                    <span className="mt-2 text-[11px] text-[#8E8E93]/70 truncate max-w-full">
                      {t.url}
                    </span>
                  ) : null}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="h-[56px] bg-[#1C1C1E] flex items-center shrink-0 border-t border-[#38383A]/40">
        <button
          type="button"
          onClick={onNewTab}
          aria-label="Tab baru"
          className="w-16 h-full flex items-center justify-center text-[#0A84FF] hover:bg-white/5 cursor-pointer"
        >
          <Plus className="w-6 h-6" />
        </button>

        <div className="flex-1 text-center text-[16px] font-bold text-white tabular-nums">
          {contextTabs.length} Tab
        </div>

        <button
          type="button"
          onClick={onDone}
          className="min-w-[64px] px-4 h-full flex items-center justify-center text-[16px] font-bold text-[#0A84FF] hover:bg-white/5 cursor-pointer"
        >
          Selesai
        </button>
      </div>
    </div>
  );
};
