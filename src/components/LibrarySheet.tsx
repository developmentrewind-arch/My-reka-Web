import React, { useState } from 'react';
import { Bookmark, DownloadItem, Visit } from '../types';
import { Sheet, SheetItem, SheetNote } from './Sheet';

interface LibrarySheetProps {
  open: boolean;
  onClose: () => void;
  bookmarks: Bookmark[];
  visits: Visit[];
  downloads: DownloadItem[];
  onNavigate: (url: string) => void;
  onToggleFavorite: (b: Bookmark) => void;
  onRemoveBookmark: (url: string) => void;
  onRemoveVisit: (url: string) => void;
  onClearHistory: () => void;
  onTriggerDownload: (item: DownloadItem) => void;
  onRemoveDownload: (id: string) => void;
  onShowBookmarkActions: (b: Bookmark) => void;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function downloadSummary(d: DownloadItem): string {
  const pct = d.total > 0 ? `${Math.min(100, Math.max(0, Math.round((d.downloaded * 100) / d.total)))}%` : '';
  const prefix = d.viaProxy ? 'lewat proxy · ' : '';
  switch (d.status) {
    case 'complete':
      return `Selesai · ${formatBytes(d.downloaded)}`;
    case 'downloading':
      return `Mengunduh ${prefix}${pct} ${formatBytes(d.downloaded)}`.trim();
    case 'paused':
      return `Dijeda · ${pct} ${formatBytes(d.downloaded)} · ketuk untuk lanjut`.trim();
    default:
      return 'Menunggu';
  }
}

export const LibrarySheet: React.FC<LibrarySheetProps> = ({
  open,
  onClose,
  bookmarks,
  visits,
  downloads,
  onNavigate,
  onRemoveVisit,
  onClearHistory,
  onTriggerDownload,
  onRemoveDownload,
  onShowBookmarkActions,
}) => {
  const [section, setSection] = useState<0 | 1 | 2>(0);
  const [, setRefreshTick] = useState(0);

  return (
    <Sheet open={open} onClose={onClose}>
      <div className="flex items-center gap-7 pt-2 pb-1 border-b border-[#38383A]/50 mb-2">
        {(['Markah', 'Riwayat', 'Unduhan'] as const).map((label, idx) => {
          const active = section === idx;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setSection(idx as 0 | 1 | 2)}
              className={`py-2.5 text-[18px] cursor-pointer transition-colors ${
                active ? 'text-[#0A84FF] font-bold' : 'text-[#8E8E93] font-normal hover:text-white'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {section === 0 ? (
        <div>
          {bookmarks.length === 0 ? (
            <SheetNote text="Belum ada markah." />
          ) : (
            bookmarks.map((b) => (
              <SheetItem
                key={b.url}
                title={b.title}
                sub={b.url}
                value={b.fav ? 'Favorit' : undefined}
                onClick={() => {
                  onClose();
                  onNavigate(b.url);
                }}
                onLongAction={() => onShowBookmarkActions(b)}
                longActionLabel={`Opsi untuk ${b.title}`}
              />
            ))
          )}
        </div>
      ) : null}

      {section === 1 ? (
        <div>
          {visits.length === 0 ? (
            <SheetNote text="Riwayat kosong." />
          ) : (
            <>
              {visits.slice(0, 100).map((v) => (
                <SheetItem
                  key={`${v.url}-${v.time}`}
                  title={v.title}
                  sub={v.url}
                  onClick={() => {
                    onClose();
                    onNavigate(v.url);
                  }}
                  onLongAction={() => onRemoveVisit(v.url)}
                  longActionLabel={`Hapus ${v.title}`}
                />
              ))}
              <SheetItem
                title="Hapus semua riwayat"
                destructive
                onClick={onClearHistory}
              />
            </>
          )}
        </div>
      ) : null}

      {section === 2 ? (
        <div>
          <SheetItem
            title="Perbarui progres"
            onClick={() => setRefreshTick((n) => n + 1)}
          />
          <SheetNote text="Unduhan langsung dan unduhan lewat proxy ditangani melalui pengelola unduhan ModeSL." />
          {downloads.length === 0 ? (
            <SheetNote text="Belum ada unduhan dari profil ini." />
          ) : (
            downloads.map((d) => (
              <SheetItem
                key={d.id}
                title={d.name}
                value={downloadSummary(d)}
                sub={d.url}
                onClick={() => {
                  onClose();
                  onTriggerDownload(d);
                }}
                onLongAction={() => onRemoveDownload(d.id)}
                longActionLabel={`Hapus unduhan ${d.name}`}
              />
            ))
          )}
        </div>
      ) : null}
    </Sheet>
  );
};
