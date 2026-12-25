import React from 'react';
import { BrowserProfile, PrefsData, UA_NAMES } from '../types';
import { Sheet, SheetItem, SheetNote, SheetSection, SheetToggle } from './Sheet';

interface SuperUserSheetProps {
  open: boolean;
  onClose: () => void;
  prefs: PrefsData;
  profiles: BrowserProfile[];
  onChooseProfile: () => void;
  onPickUserAgent: () => void;
  onPickProxyPreset: () => void;
  onEditCustomProxy: () => void;
  onToggleStrictProxy: (v: boolean) => void;
  onCheckEgress: () => void;
  networkSummary?: string;
  onDetectNetwork: () => void;
  onOpenMifiStudio: () => void;
  onEditRouterHost: () => void;
  onToggleNoCache: (v: boolean) => void;
  onToggleDebugWeb: (v: boolean) => void;
  onOpenRequestLog: () => void;
  onChangePin: () => void;
  onLockNow: () => void;
}

export const SuperUserSheet: React.FC<SuperUserSheetProps> = ({
  open,
  onClose,
  prefs,
  profiles,
  onChooseProfile,
  onPickUserAgent,
  onPickProxyPreset,
  onEditCustomProxy,
  onToggleStrictProxy,
  onCheckEgress,
  networkSummary,
  onDetectNetwork,
  onOpenMifiStudio,
  onEditRouterHost,
  onToggleNoCache,
  onToggleDebugWeb,
  onOpenRequestLog,
  onChangePin,
  onLockNow,
}) => {
  const uaName = UA_NAMES[Math.min(Math.max(0, prefs.uaMode), UA_NAMES.length - 1)];

  return (
    <Sheet open={open} title="Super User" onClose={onClose}>
      <SheetNote text="Mode Super User memakai profil web terpisah, bukan akses root/OS. Ketersediaan situs tetap bergantung pada kebijakan situs." />

      <SheetItem
        title="Pilih / tambah profil"
        value={`${profiles.length} profil`}
        onClick={() => {
          onClose();
          onChooseProfile();
        }}
      />

      <SheetSection text="Identitas peramban" />
      <SheetItem
        title="User-Agent"
        value={uaName}
        sub="Yang dilaporkan ke situs. Chrome memakai kode yang sama untuk Windows 10 dan 11."
        onClick={onPickUserAgent}
      />

      <SheetSection text="Jaringan" />
      <SheetItem
        title="Preset proxy"
        value={prefs.proxyUrl}
        onClick={onPickProxyPreset}
      />
      <SheetItem title="Alamat proxy kustom" onClick={onEditCustomProxy} />
      <SheetToggle
        title="Wajib lewat proxy"
        checked={prefs.suStrictProxy}
        sub="Aktif: halaman tidak dimuat bila proxy mati (IP asli tidak bocor). Nonaktif: bila proxy tidak tersedia, Super User otomatis memakai koneksi langsung."
        onChange={onToggleStrictProxy}
      />
      <SheetItem
        title="Periksa IP keluar"
        sub="Otomatis melalui proxy saat profil dibuka. ipapi.co menerima permintaan IP/lokasi."
        onClick={onCheckEgress}
      />
      <SheetToggle
        title="Nonaktifkan cache"
        checked={prefs.noCache}
        sub="Selalu ambil ulang dari jaringan"
        onChange={onToggleNoCache}
      />

      <SheetSection text="Server & Router Terhubung" />
      <SheetItem
        title="Deteksi jaringan otomatis"
        sub={networkSummary || 'Pindai otomatis internet, proxy, dan router MiFi yang terhubung'}
        onClick={() => {
          onClose();
          onDetectNetwork();
        }}
      />
      <SheetItem
        title="Konfigurasi Router (MiFi M6 Studio)"
        value={prefs.routerHost}
        sub="Atur Wi-Fi, APN, LAN & DHCP, perangkat, sinyal, dan keamanan router"
        onClick={() => {
          onClose();
          onOpenMifiStudio();
        }}
      />
      <SheetItem
        title="Alamat router / server"
        value={prefs.routerHost}
        onClick={onEditRouterHost}
      />

      <SheetSection text="Pemeriksaan" />
      <SheetToggle
        title="Debug WebView"
        checked={prefs.debugWeb}
        sub="Catat permintaan jaringan ke memori sementara. Matikan bila tidak dipakai."
        onChange={onToggleDebugWeb}
      />
      <SheetItem
        title="Catatan permintaan"
        sub="Aktif saat Debug WebView menyala. Hanya di memori, tidak disimpan."
        onClick={() => {
          onClose();
          onOpenRequestLog();
        }}
      />

      <SheetSection text="Keamanan" />
      <SheetItem
        title="Ubah PIN"
        onClick={() => {
          onClose();
          onChangePin();
        }}
      />
      <SheetItem
        title="Kunci sekarang"
        destructive
        onClick={() => {
          onClose();
          onLockNow();
        }}
      />
    </Sheet>
  );
};

export const RequestLogSheet: React.FC<{
  open: boolean;
  logs: string[];
  onClose: () => void;
}> = ({ open, logs, onClose }) => (
  <Sheet open={open} title="Catatan permintaan" onClose={onClose}>
    {logs.length === 0 ? (
      <SheetNote text="Kosong. Nyalakan Debug WebView lalu buka halaman." />
    ) : (
      logs.map((line, i) => (
        <div
          key={`${line}-${i}`}
          className="py-1.5 text-[12px] font-mono text-[#8E8E93] border-b border-[#38383A]/40 break-all"
        >
          {line}
        </div>
      ))
    )}
  </Sheet>
);
