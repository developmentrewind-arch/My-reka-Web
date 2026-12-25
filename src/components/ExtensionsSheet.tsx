import React from 'react';
import { ExtHit, UserScript } from '../types';
import { Sheet, SheetItem, SheetNote, SheetSection, SheetToggle } from './Sheet';

interface ExtensionsSheetProps {
  open: boolean;
  onClose: () => void;
  scripts: UserScript[];
  currentHost: string | null;
  onToggleScript: (script: UserScript, enabled: boolean) => void;
  onAddScript: () => void;
  onScriptOptions: (script: UserScript) => void;
  onSearchByKeyword: () => void;
  onSearchForSite: (host: string) => void;
}

export const ExtensionsSheet: React.FC<ExtensionsSheetProps> = ({
  open,
  onClose,
  scripts,
  currentHost,
  onToggleScript,
  onAddScript,
  onScriptOptions,
  onSearchByKeyword,
  onSearchForSite,
}) => {
  const cleanHost = currentHost ? currentHost.replace(/^www\./, '') : null;

  return (
    <Sheet open={open} title="Ekstensi" onClose={onClose}>
      <SheetNote text="Ekstensi ModeSL berupa skrip pengguna (JavaScript) yang berjalan otomatis di situs yang cocok. Tahan atau ketuk ikon opsi untuk mengubah atau menghapus. Muat ulang halaman setelah mengubah." />

      {scripts.map((s) => {
        const sub = `${s.match} · ${s.atStart ? 'dijalankan awal' : 'dijalankan akhir'}${
          s.builtin ? ' · bawaan' : ''
        }`;
        return (
          <SheetToggle
            key={s.id}
            title={s.name}
            checked={s.enabled}
            sub={sub}
            onChange={(on) => onToggleScript(s, on)}
            onLongAction={s.builtin ? undefined : () => onScriptOptions(s)}
          />
        );
      })}

      <SheetItem title="+ Tambah ekstensi baru" onClick={onAddScript} />

      <SheetSection text="Cari ekstensi (gratis, Greasy Fork)" />
      <SheetItem
        title="Cari berdasarkan kata kunci"
        onClick={() => {
          onClose();
          onSearchByKeyword();
        }}
      />
      {cleanHost ? (
        <SheetItem
          title="Ekstensi untuk situs ini"
          value={cleanHost}
          onClick={() => {
            onClose();
            onSearchForSite(cleanHost);
          }}
        />
      ) : null}
    </Sheet>
  );
};

interface ExtensionResultsSheetProps {
  open: boolean;
  title: string;
  hits: ExtHit[];
  onClose: () => void;
  onInstall: (hit: ExtHit) => void;
}

export const ExtensionResultsSheet: React.FC<ExtensionResultsSheetProps> = ({
  open,
  title,
  hits,
  onClose,
  onInstall,
}) => (
  <Sheet open={open} title={title} onClose={onClose}>
    <SheetNote text="Skrip pengguna pihak ketiga dari greasyfork.org. Hanya skrip tanpa API GM_* yang pasti berfungsi di ModeSL." />
    {hits.length === 0 ? (
      <SheetNote text="Tidak ada hasil." />
    ) : (
      hits.map((h) => (
        <SheetItem
          key={h.id}
          title={h.name}
          sub={`${h.installs} pemasang · ${h.desc.slice(0, 90)}`}
          onClick={() => onInstall(h)}
        />
      ))
    )}
  </Sheet>
);
