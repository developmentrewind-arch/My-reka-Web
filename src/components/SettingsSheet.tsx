import React from 'react';
import { APP_VERSION, ENGINES, PrefsData } from '../types';
import { TextSizeRow } from './PageMenuSheet';
import { Sheet, SheetItem, SheetSection, SheetToggle } from './Sheet';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  prefs: PrefsData;
  blockedCount: number;
  rulesCount: number;
  onPickSearchEngine: () => void;
  onUpdatePref: <K extends keyof PrefsData>(key: K, value: PrefsData[K]) => void;
  onEditProxy: () => void;
  onTestProxy: () => void;
  onOpenRules: () => void;
  onToggleProxyAll: (on: boolean) => void;
  onToggleAdBlock: (on: boolean) => void;
  onToggleMiniPlayer: (on: boolean) => void;
  onUpdateBlocklist: () => void;
  onClearAllData: () => void;
  onChangeTextZoom: (next: number) => void;
  onToggleSpeak: () => void;
  onOpenExtensions: () => void;
  onOpenMifiStudio: () => void;
  onOpenSuperUser: () => void;
  onCheckUpdate: () => void;
}

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  open,
  onClose,
  prefs,
  blockedCount,
  rulesCount,
  onPickSearchEngine,
  onUpdatePref,
  onEditProxy,
  onTestProxy,
  onOpenRules,
  onToggleProxyAll,
  onToggleAdBlock,
  onToggleMiniPlayer,
  onUpdateBlocklist,
  onClearAllData,
  onChangeTextZoom,
  onToggleSpeak,
  onOpenExtensions,
  onOpenMifiStudio,
  onOpenSuperUser,
  onCheckUpdate,
}) => {
  const engine = ENGINES[Math.min(Math.max(0, prefs.searchEngine), ENGINES.length - 1)];

  return (
    <Sheet open={open} title="Pengaturan" onClose={onClose}>
      <SheetSection text="Umum" />
      <SheetItem
        title="Mesin pencari"
        value={engine.name}
        onClick={onPickSearchEngine}
      />
      <SheetToggle
        title="Pemutar mini video"
        checked={prefs.miniPlayer}
        sub="Tampilkan pemutar mini mengambang saat video diputar"
        onChange={onToggleMiniPlayer}
      />
      <SheetItem
        title="MiFi Manager (M6 Studio)"
        value={prefs.routerHost}
        sub="Kelola Wi-Fi, sinyal, APN, perangkat & keamanan router"
        onClick={() => {
          onClose();
          onOpenMifiStudio();
        }}
      />

      <SheetSection text="Akses otomatis" />
      <SheetToggle
        title="Buka situs terblokir otomatis"
        checked={prefs.autoRoute}
        sub="Bila situs gagal dimuat langsung, ModeSL mencoba lewat proxy lalu mengingatnya."
        onChange={(v) => onUpdatePref('autoRoute', v)}
      />
      <SheetItem
        title="Alamat proxy"
        value={prefs.proxyUrl}
        onClick={onEditProxy}
      />
      <SheetItem title="Tes koneksi proxy" onClick={onTestProxy} />
      <SheetItem
        title="Aturan situs"
        value={String(rulesCount)}
        onClick={() => {
          onClose();
          onOpenRules();
        }}
      />
      <SheetToggle
        title="Semua situs lewat proxy"
        checked={prefs.proxyAll}
        sub="Mode Samar IP. Bila proxy mati, halaman tidak dimuat."
        onChange={onToggleProxyAll}
      />

      <SheetSection text="Privasi" />
      <SheetToggle
        title="Blokir iklan dan pelacak"
        checked={prefs.adBlock}
        sub={`${blockedCount} diblokir sesi ini`}
        onChange={onToggleAdBlock}
      />
      <SheetItem title="Perbarui daftar blokir" onClick={onUpdateBlocklist} />
      <SheetToggle
        title="Hanya HTTPS"
        checked={prefs.httpsOnly}
        sub="Naikkan http:// ke https:// otomatis"
        onChange={(v) => onUpdatePref('httpsOnly', v)}
      />
      <SheetToggle
        title="Kirim sinyal Jangan Lacak"
        checked={prefs.sendDnt}
        onChange={(v) => onUpdatePref('sendDnt', v)}
      />
      <SheetToggle
        title="Autofill penyedia sandi"
        checked={prefs.systemAutofill}
        sub="Gunakan pengisi otomatis browser; ModeSL tidak menyimpan sandi."
        onChange={(v) => onUpdatePref('systemAutofill', v)}
      />
      <SheetToggle
        title="Penelusuran Aman"
        checked={prefs.safeBrowsing}
        sub="Peringatan situs berbahaya. Mati = tidak ada data keluar."
        onChange={(v) => onUpdatePref('safeBrowsing', v)}
      />
      <SheetToggle
        title="Hapus data saat keluar"
        checked={prefs.clearOnExit}
        sub="Riwayat, cookie, dan cache dihapus saat sesi ditutup"
        onChange={(v) => onUpdatePref('clearOnExit', v)}
      />
      <SheetItem
        title="Hapus data penelusuran"
        destructive
        onClick={onClearAllData}
      />

      <SheetSection text="Performa" />
      <SheetToggle
        title="Hemat RAM"
        checked={prefs.ramSaver}
        sub="Bersihkan cache saat memori hampir habis. Tab di latar belakang tetap aktif."
        onChange={(v) => onUpdatePref('ramSaver', v)}
      />

      <SheetSection text="Aksesibilitas" />
      <TextSizeRow textZoom={prefs.textZoom} onChangeTextZoom={onChangeTextZoom} />
      <SheetToggle
        title="Izinkan zoom di semua situs"
        checked={prefs.forceZoom}
        sub="Mengabaikan situs yang mengunci zoom"
        onChange={(v) => onUpdatePref('forceZoom', v)}
      />
      <SheetToggle
        title="Kontras tinggi"
        checked={prefs.highContrast}
        sub="Teks lebih tajam, tautan bergaris bawah"
        onChange={(v) => onUpdatePref('highContrast', v)}
      />
      <SheetToggle
        title="Jarak teks lega"
        checked={prefs.looseText}
        sub="Spasi huruf, kata, dan baris lebih longgar"
        onChange={(v) => onUpdatePref('looseText', v)}
      />
      <SheetItem
        title="Bacakan halaman"
        sub="Teks halaman dibacakan oleh mesin suara perangkat"
        onClick={() => {
          onClose();
          onToggleSpeak();
        }}
      />

      <SheetSection text="Ekstensi" />
      <SheetItem
        title="Kelola ekstensi"
        onClick={() => {
          onClose();
          onOpenExtensions();
        }}
      />

      <SheetSection text="Pengembang" />
      <SheetItem
        title="Mode Pengembang (Super User)"
        sub="Dikunci PIN di perangkat ini"
        onClick={() => {
          onClose();
          onOpenSuperUser();
        }}
      />

      <SheetSection text="Tentang" />
      <SheetItem
        title="Periksa pembaruan aplikasi"
        onClick={() => {
          onClose();
          onCheckUpdate();
        }}
      />
      <SheetItem title="ModeSL by Reka" value={APP_VERSION} onClick={() => {}} />
    </Sheet>
  );
};
