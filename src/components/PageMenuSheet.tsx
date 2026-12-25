import React from 'react';
import { Mode, Route } from '../types';
import { Sheet, SheetItem, SheetSection, SheetToggle } from './Sheet';

interface PageMenuSheetProps {
  open: boolean;
  onClose: () => void;
  isStart: boolean;
  isSuperUser: boolean;
  host: string | null;
  textZoom: number;
  desktop: boolean;
  miniPlayer: boolean;
  speaking: boolean;
  siteMode: Mode;
  siteRoute: Route;
  siteLearned: boolean;
  onChangeTextZoom: (next: number) => void;
  onToggleDesktop: (on: boolean) => void;
  onToggleMiniPlayer: (on: boolean) => void;
  onPickRule: (host: string) => void;
  onReaderMode: () => void;
  onToggleSpeak: () => void;
  onOpenFind: () => void;
  onAddFavorite: () => void;
  onAddBookmark: () => void;
  onCopyLink: () => void;
  onExitSuperUser: () => void;
  onOpenExtensions: () => void;
  onOpenMifiStudio: () => void;
  onOpenSettings: () => void;
}

function modeLabel(m: Mode): string {
  switch (m) {
    case 'AUTO':
      return 'Otomatis';
    case 'PROXY':
      return 'Proxy';
    case 'DIRECT':
      return 'Langsung';
  }
}

export const TextSizeRow: React.FC<{
  textZoom: number;
  onChangeTextZoom: (next: number) => void;
}> = ({ textZoom, onChangeTextZoom }) => (
  <div>
    <SheetSection text="Ukuran teks" />
    <div className="flex items-center py-1">
      <button
        type="button"
        onClick={() => onChangeTextZoom(Math.max(50, textZoom - 10))}
        aria-label="Perkecil teks"
        className="min-w-[64px] min-h-[48px] flex items-center justify-center text-[14px] font-bold text-[#0A84FF] hover:bg-white/5 rounded-xl cursor-pointer"
      >
        A
      </button>
      <div className="flex-1 text-center text-[16px] font-bold text-white tabular-nums">
        {textZoom}%
      </div>
      <button
        type="button"
        onClick={() => onChangeTextZoom(Math.min(300, textZoom + 10))}
        aria-label="Perbesar teks"
        className="min-w-[64px] min-h-[48px] flex items-center justify-center text-[26px] font-bold text-[#0A84FF] hover:bg-white/5 rounded-xl cursor-pointer"
      >
        A
      </button>
    </div>
  </div>
);

export const PageMenuSheet: React.FC<PageMenuSheetProps> = ({
  open,
  onClose,
  isStart,
  isSuperUser,
  host,
  textZoom,
  desktop,
  miniPlayer,
  speaking,
  siteMode,
  siteRoute,
  siteLearned,
  onChangeTextZoom,
  onToggleDesktop,
  onToggleMiniPlayer,
  onPickRule,
  onReaderMode,
  onToggleSpeak,
  onOpenFind,
  onAddFavorite,
  onAddBookmark,
  onCopyLink,
  onExitSuperUser,
  onOpenExtensions,
  onOpenMifiStudio,
  onOpenSettings,
}) => {
  const cleanHost = host ? host.replace(/^www\./, '') : null;
  const title = isSuperUser ? 'Super User' : cleanHost || 'ModeSL';
  const learnedSuffix = siteLearned && siteMode === 'AUTO' ? ' (dipelajari otomatis)' : '';
  const routeInfo = `Rute saat ini: ${siteRoute === 'PROXY' ? 'lewat proxy' : 'langsung'}${learnedSuffix}`;

  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <TextSizeRow textZoom={textZoom} onChangeTextZoom={onChangeTextZoom} />

      {!isStart && host ? (
        <>
          <SheetSection text="Halaman ini" />
          <SheetToggle
            title="Minta situs desktop"
            checked={desktop}
            onChange={onToggleDesktop}
          />
          <SheetItem
            title="Aturan akses situs"
            value={modeLabel(siteMode)}
            sub={routeInfo}
            onClick={() => {
              onClose();
              onPickRule(host);
            }}
          />
          <SheetItem
            title="Tampilan pembaca"
            onClick={() => {
              onClose();
              onReaderMode();
            }}
          />
          <SheetItem
            title={speaking ? 'Berhenti membaca' : 'Bacakan halaman'}
            onClick={() => {
              onClose();
              onToggleSpeak();
            }}
          />
          <SheetItem
            title="Cari di halaman"
            onClick={() => {
              onClose();
              onOpenFind();
            }}
          />
          <SheetItem
            title="Tambah ke Favorit"
            onClick={() => {
              onAddFavorite();
              onClose();
            }}
          />
          <SheetItem
            title="Tambah markah"
            onClick={() => {
              onAddBookmark();
              onClose();
            }}
          />
          <SheetItem
            title="Salin tautan"
            onClick={() => {
              onCopyLink();
              onClose();
            }}
          />
        </>
      ) : null}

      <SheetSection text="ModeSL" />
      <SheetToggle
        title="Pemutar mini video"
        checked={miniPlayer}
        sub="Tampilkan pemutar mini mengambang saat video diputar"
        onChange={onToggleMiniPlayer}
      />
      {isSuperUser ? (
        <SheetItem
          title="Keluar Mode Super User"
          onClick={() => {
            onClose();
            onExitSuperUser();
          }}
        />
      ) : null}
      <SheetItem
        title="MiFi Manager (M6 Studio)"
        sub="Kelola router MiFi, sinyal, perangkat & APN"
        onClick={() => {
          onClose();
          onOpenMifiStudio();
        }}
      />
      <SheetItem
        title="Ekstensi"
        onClick={() => {
          onClose();
          onOpenExtensions();
        }}
      />
      <SheetItem
        title="Pengaturan"
        onClick={() => {
          onClose();
          onOpenSettings();
        }}
      />
    </Sheet>
  );
};
