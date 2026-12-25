import React from 'react';
import { Wifi } from 'lucide-react';
import { Bookmark, TILE_COLORS } from '../types';

interface StartPageProps {
  isSuperUser: boolean;
  favorites: Bookmark[];
  blockedCount: number;
  learnedCount: number;
  routerHost: string;
  onNavigate: (url: string) => void;
  onFavoriteOptions: (bookmark: Bookmark) => void;
  onOpenSettings: () => void;
  onOpenMifiStudio: () => void;
}

function hashColor(host: string): string {
  let hash = 0;
  for (let i = 0; i < host.length; i++) {
    hash = (hash * 31 + host.charCodeAt(i)) | 0;
  }
  const positive = hash & 0x7fffffff;
  return TILE_COLORS[positive % TILE_COLORS.length];
}

function getHost(url: string): string {
  try {
    return new URL(url).host || url;
  } catch {
    return url;
  }
}

export const StartPage: React.FC<StartPageProps> = ({
  isSuperUser,
  favorites,
  blockedCount,
  learnedCount,
  routerHost,
  onNavigate,
  onFavoriteOptions,
  onOpenSettings,
  onOpenMifiStudio,
}) => {
  return (
    <div className="h-full w-full overflow-y-auto bg-black px-5 py-6">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3">
          <img
            src="/icons/icon-192.png"
            alt="ModeSL by Reka"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-[11px] border border-[#38383A]/70 shadow-sm shrink-0 object-cover"
          />
          <div className="min-w-0">
            <h1 className="text-[22px] font-bold text-white leading-tight">
              {isSuperUser ? 'Mode Super User' : 'Favorit'}
            </h1>
            {isSuperUser ? (
              <p className="text-[13px] text-[#8E8E93] mt-0.5">
                Profil web dan data penjelajahan terpisah
              </p>
            ) : (
              <p className="text-[13px] text-[#8E8E93] mt-0.5">ModeSL by Reka</p>
            )}
          </div>
        </div>

        {favorites.length > 0 ? (
          <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-y-4 gap-x-2 mt-4">
            {favorites.map((b) => {
              const host = getHost(b.url);
              const letter = (b.title.trim()[0] || '?').toUpperCase();
              const bgColor = hashColor(host);
              return (
                <div
                  key={b.url}
                  className="flex flex-col items-center group"
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onFavoriteOptions(b);
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onNavigate(b.url)}
                    aria-label={b.title}
                    className="flex flex-col items-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] rounded-2xl p-1"
                  >
                    <div
                      className="w-[60px] h-[60px] rounded-[14px] flex items-center justify-center text-[24px] font-bold text-white shadow-sm group-hover:scale-[1.03] transition-transform"
                      style={{ backgroundColor: bgColor }}
                    >
                      {letter}
                    </div>
                    <span className="mt-1.5 w-[72px] text-[12px] text-[#8E8E93] text-center truncate">
                      {b.title}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-[14px] text-[#8E8E93] mt-3 leading-relaxed">
            Belum ada favorit. Buka situs, ketuk aA, lalu Tambah ke Favorit.
          </p>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          className="mt-7 w-full text-left rounded-[14px] bg-[#1C1C1E] px-4 py-3.5 hover:bg-[#242426] active:bg-[#2C2C2E] transition-colors cursor-pointer"
        >
          <div className="text-[17px] font-bold text-white">Laporan privasi</div>
          <div className="text-[14px] text-[#8E8E93] mt-1.5 tabular-nums">
            {blockedCount} iklan dan pelacak diblokir sesi ini
          </div>
          <div className="text-[14px] text-[#8E8E93] mt-0.5 tabular-nums">
            {learnedCount} situs dialihkan otomatis lewat proxy
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenMifiStudio}
          className="mt-3 w-full text-left rounded-[14px] bg-[#1C1C1E] px-4 py-3.5 hover:bg-[#242426] active:bg-[#2C2C2E] transition-colors cursor-pointer flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0A84FF]/15 text-[#0A84FF] flex items-center justify-center shrink-0">
              <Wifi className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[16px] font-bold text-white">MiFi Manager · M6 Studio</div>
              <div className="text-[13px] text-[#8E8E93] mt-0.5 truncate">
                Kelola Wi-Fi, sinyal, APN, perangkat &amp; keamanan router ({routerHost})
              </div>
            </div>
          </div>
          <span className="text-[13px] font-semibold text-[#0A84FF] shrink-0">Buka</span>
        </button>
      </div>
    </div>
  );
};
