import React from 'react';
import { Sparkles } from 'lucide-react';
import {
  CURATED_EXTENSIONS,
  EXTENSION_PRESETS,
  ExtensionPreset,
  ExtensionRecommendation,
} from '../lib/scripts';
import { ExtHit, UserScript } from '../types';
import { Sheet, SheetItem, SheetNote, SheetSection, SheetToggle } from './Sheet';

interface ExtensionsSheetProps {
  open: boolean;
  onClose: () => void;
  scripts: UserScript[];
  recommendations: ExtensionRecommendation[];
  currentHost: string | null;
  onToggleScript: (script: UserScript, enabled: boolean) => void;
  onInstallRecommended: (script: UserScript) => void;
  onApplyPreset: (preset: ExtensionPreset) => void;
  onAddScript: () => void;
  onScriptOptions: (script: UserScript) => void;
  onSearchByKeyword: () => void;
  onQuickSearch: (keyword: string) => void;
  onSearchForSite: (host: string) => void;
}

const QUICK_TOPICS = ['adblock', 'dark mode', 'youtube', 'translate', 'privacy'];

export const ExtensionsSheet: React.FC<ExtensionsSheetProps> = ({
  open,
  onClose,
  scripts,
  recommendations,
  currentHost,
  onToggleScript,
  onInstallRecommended,
  onApplyPreset,
  onAddScript,
  onScriptOptions,
  onSearchByKeyword,
  onQuickSearch,
  onSearchForSite,
}) => {
  const cleanHost = currentHost ? currentHost.replace(/^www\./, '') : null;
  const installedIds = new Set(scripts.map((s) => s.id));
  const otherCurated = CURATED_EXTENSIONS.filter((c) => !installedIds.has(c.id));

  return (
    <Sheet open={open} title="Ekstensi" onClose={onClose}>
      <SheetNote text="Setiap ekstensi dilengkapi penjelasan fungsinya. Pilih paket otomatis di bawah atau aktifkan satu per satu sesuai kebutuhan. Muat ulang halaman setelah mengubah." />

      {/* Smart preset selector */}
      <SheetSection text="Paket pilihan terbaik ModeSL" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pb-2">
        {EXTENSION_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onApplyPreset(preset)}
            className="text-left rounded-[14px] bg-[#2C2C2E] px-3.5 py-3 hover:bg-[#3A3A3C] active:scale-[0.99] transition-all cursor-pointer border border-[#38383A]"
          >
            <div className="text-[14px] font-semibold text-white">{preset.name}</div>
            <div className="text-[12px] text-[#8E8E93] mt-1 leading-relaxed">
              {preset.description}
            </div>
          </button>
        ))}
      </div>

      {/* Contextual smart recommendations */}
      {recommendations.length > 0 ? (
        <>
          <SheetSection
            text={cleanHost ? `Rekomendasi untuk ${cleanHost}` : 'Rekomendasi terbaik untuk Anda'}
          />
          <div className="space-y-2 pb-2">
            {recommendations.map((rec) => (
              <div
                key={rec.script.id}
                className="rounded-[14px] bg-[#2C2C2E] px-3.5 py-3 border border-[#0A84FF]/30"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Sparkles className="w-3.5 h-3.5 text-[#0A84FF] shrink-0" />
                      <span className="text-[14px] font-semibold text-white">
                        {rec.script.name}
                      </span>
                      {rec.script.category ? (
                        <span className="text-[11px] font-medium text-[#0A84FF] bg-[#0A84FF]/15 px-1.5 py-0.5 rounded-md">
                          {rec.script.category}
                        </span>
                      ) : null}
                    </div>
                    {rec.script.description ? (
                      <div className="text-[12px] text-[#E5E5EA]/90 mt-1.5 leading-relaxed">
                        {rec.script.description}
                      </div>
                    ) : null}
                    <div className="text-[12px] text-[#0A84FF] mt-1 leading-snug">
                      {rec.reason}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInstallRecommended(rec.script)}
                    className="shrink-0 rounded-xl bg-[#0A84FF] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#0A84FF]/90 cursor-pointer"
                  >
                    {rec.installed ? 'Aktifkan' : 'Pasang'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {/* Installed extensions with full function explanations */}
      <SheetSection text="Ekstensi terpasang" />
      {scripts.map((s) => {
        const meta = `${s.category ? `${s.category} · ` : ''}${s.match} · ${
          s.atStart ? 'dijalankan awal' : 'dijalankan akhir'
        }${s.builtin ? ' · bawaan' : ''}`;
        const descParts = [s.description, s.note].filter(Boolean).join(' ');
        const sub = descParts ? `${descParts}\n${meta}` : meta;
        return (
          <div key={s.id} className="border-b border-[#38383A]/40 last:border-b-0">
            <SheetToggle
              title={s.name}
              checked={s.enabled}
              sub={sub}
              onChange={(on) => onToggleScript(s, on)}
              onLongAction={s.builtin ? undefined : () => onScriptOptions(s)}
            />
          </div>
        );
      })}

      {/* Additional curated extensions ready to install */}
      {otherCurated.length > 0 ? (
        <>
          <SheetSection text="Katalog pilihan siap pakai" />
          <div className="space-y-2 pb-2">
            {otherCurated.map((ext) => (
              <div
                key={ext.id}
                className="rounded-[14px] bg-[#2C2C2E] px-3.5 py-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[14px] font-semibold text-white">{ext.name}</span>
                    {ext.category ? (
                      <span className="text-[11px] font-medium text-[#8E8E93] bg-[#3A3A3C] px-1.5 py-0.5 rounded-md">
                        {ext.category}
                      </span>
                    ) : null}
                  </div>
                  {ext.description ? (
                    <div className="text-[12px] text-[#8E8E93] mt-1 leading-relaxed">
                      {ext.description}
                    </div>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => onInstallRecommended(ext)}
                  className="shrink-0 rounded-xl bg-[#3A3A3C] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#48484A] cursor-pointer"
                >
                  Pasang
                </button>
              </div>
            ))}
          </div>
        </>
      ) : null}

      <SheetItem
        title="+ Tambah ekstensi kustom"
        sub="Tulis atau tempel skrip JavaScript Anda sendiri"
        onClick={onAddScript}
      />

      <SheetSection text="Cari ekstensi lainnya (Greasy Fork)" />
      <div className="flex flex-wrap gap-1.5 pb-2">
        {QUICK_TOPICS.map((topic) => (
          <button
            key={topic}
            type="button"
            onClick={() => {
              onClose();
              onQuickSearch(topic);
            }}
            className="rounded-lg bg-[#2C2C2E] px-2.5 py-1.5 text-[12px] font-medium text-[#E5E5EA] hover:bg-[#3A3A3C] cursor-pointer"
          >
            {topic}
          </button>
        ))}
      </div>
      <SheetItem
        title="Cari berdasarkan kata kunci"
        sub="Temukan skrip komunitas gratis dari greasyfork.org"
        onClick={() => {
          onClose();
          onSearchByKeyword();
        }}
      />
      {cleanHost ? (
        <SheetItem
          title="Ekstensi untuk situs ini"
          value={cleanHost}
          sub="Cari skrip yang dibuat khusus untuk domain yang sedang dibuka"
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
}) => {
  const sorted = [...hits].sort((a, b) => b.installs - a.installs);

  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <SheetNote text="Skrip pengguna pihak ketiga dari greasyfork.org diurutkan berdasarkan jumlah pengguna terbanyak. Skrip tanpa API GM_* bekerja paling baik di ModeSL." />
      {sorted.length === 0 ? (
        <SheetNote text="Tidak ada hasil." />
      ) : (
        sorted.map((h, idx) => (
          <SheetItem
            key={h.id}
            title={idx < 3 ? `★ ${h.name}` : h.name}
            sub={`${h.installs.toLocaleString('id-ID')} pengguna${
              idx === 0 ? ' · Paling populer' : ''
            }\n${h.desc || 'Tidak ada deskripsi tambahan.'}`}
            onClick={() => onInstall(h)}
          />
        ))
      )}
    </Sheet>
  );
};
