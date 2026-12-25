import React from 'react';
import { Globe, RefreshCw, Router, ShieldCheck, Wifi } from 'lucide-react';
import { Sheet, SheetNote, SheetSection } from './Sheet';

export interface DetectedRouter {
  host: string;
  reachable: boolean;
  isMiFiApi: boolean;
  label: string;
  latencyMs: number;
}

export interface NetworkDetectResult {
  proxy: { url: string; reachable: boolean };
  internet: { online: boolean; ip?: string; location?: string; isJakarta?: boolean };
  interfaces: Array<{ name: string; address: string; subnet: string }>;
  routers: DetectedRouter[];
  recommendedRoute: 'PROXY' | 'DIRECT';
  detectedAt: number;
}

interface NetworkDetectSheetProps {
  open: boolean;
  scanning: boolean;
  result: NetworkDetectResult | null;
  activeRouterHost: string;
  onClose: () => void;
  onRescan: () => void;
  onSelectRouter: (host: string, openConfig: boolean) => void;
  onEditRouterHost: () => void;
  onEditProxy: () => void;
  onOpenMifiStudio: (host: string, route?: string) => void;
}

export const NetworkDetectSheet: React.FC<NetworkDetectSheetProps> = ({
  open,
  scanning,
  result,
  activeRouterHost,
  onClose,
  onRescan,
  onSelectRouter,
  onEditRouterHost,
  onEditProxy,
  onOpenMifiStudio,
}) => {
  const reachableRouters = result?.routers.filter((r) => r.reachable) ?? [];

  return (
    <Sheet open={open} title="Deteksi jaringan otomatis" onClose={onClose}>
      <div className="flex items-center justify-between gap-2 pb-2">
        <div className="text-[12px] text-[#8E8E93]">
          {scanning
            ? 'Memindai internet, proxy, dan router terhubung…'
            : result
              ? `Pemindaian terakhir: ${new Date(result.detectedAt).toLocaleTimeString('id-ID')}`
              : 'Ketuk Pindai untuk mendeteksi jaringan dan router'}
        </div>
        <button
          type="button"
          onClick={onRescan}
          disabled={scanning}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A84FF]/15 px-3 py-1.5 text-[13px] font-semibold text-[#0A84FF] hover:bg-[#0A84FF]/25 disabled:opacity-50 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
          <span>{scanning ? 'Memindai' : 'Pindai ulang'}</span>
        </button>
      </div>

      {/* Internet & Proxy summary */}
      <SheetSection text="Status koneksi" />
      <div className="space-y-2 pb-2">
        <div className="flex items-center justify-between rounded-[14px] bg-[#2C2C2E] px-3.5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <Globe className="w-5 h-5 text-[#0A84FF] shrink-0" />
            <div className="min-w-0">
              <div className="text-[15px] font-medium text-white">Internet</div>
              <div className="text-[12px] text-[#8E8E93] truncate">
                {result
                  ? result.internet.online
                    ? `${result.internet.ip || 'IP aktif'}${result.internet.location ? ` · ${result.internet.location}` : ''}`
                    : 'Tidak ada akses internet publik terdeteksi'
                  : 'Menunggu hasil pemindaian'}
              </div>
            </div>
          </div>
          <span
            className={`text-[12px] font-semibold shrink-0 ml-2 ${
              result?.internet.online ? 'text-[#30D158]' : 'text-[#8E8E93]'
            }`}
          >
            {result ? (result.internet.online ? 'Online' : 'Offline') : '—'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onEditProxy();
          }}
          className="w-full flex items-center justify-between rounded-[14px] bg-[#2C2C2E] px-3.5 py-3 text-left hover:bg-[#3A3A3C] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#FF9F0A] shrink-0" />
            <div className="min-w-0">
              <div className="text-[15px] font-medium text-white">Proxy</div>
              <div className="text-[12px] text-[#8E8E93] truncate font-mono">
                {result?.proxy.url || 'Ketuk untuk atur alamat proxy'}
              </div>
            </div>
          </div>
          <span
            className={`text-[12px] font-semibold shrink-0 ml-2 ${
              result?.proxy.reachable ? 'text-[#30D158]' : 'text-[#FF453A]'
            }`}
          >
            {result ? (result.proxy.reachable ? 'Aktif' : 'Mati') : '—'}
          </span>
        </button>
      </div>

      {/* Connected servers / routers */}
      <SheetSection text="Server & router terhubung" />
      {reachableRouters.length > 0 ? (
        <div className="space-y-2 pb-2">
          {reachableRouters.map((router) => (
            <div
              key={router.host}
              className="rounded-[14px] bg-[#2C2C2E] px-3.5 py-3 border border-[#38383A]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Router className="w-5 h-5 text-[#30D158] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[15px] font-semibold text-white font-mono truncate">
                      {router.host}
                    </div>
                    <div className="text-[12px] text-[#8E8E93] tabular-nums">
                      {router.label} · {router.latencyMs} ms
                    </div>
                  </div>
                </div>
                {router.isMiFiApi ? (
                  <span className="text-[11px] font-semibold text-[#30D158] bg-[#30D158]/15 px-2 py-0.5 rounded-md shrink-0">
                    MiFi M6
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-[#0A84FF] bg-[#0A84FF]/15 px-2 py-0.5 rounded-md shrink-0">
                    Gateway
                  </span>
                )}
              </div>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectRouter(router.host, true);
                  }}
                  className="flex-1 rounded-xl bg-[#0A84FF] px-3 py-2 text-[13px] font-semibold text-white hover:bg-[#0A84FF]/90 cursor-pointer"
                >
                  Konfigurasi Router
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectRouter(router.host, false);
                  }}
                  className="rounded-xl bg-[#3A3A3C] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#48484A] cursor-pointer"
                >
                  Jadikan default
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-[14px] bg-[#2C2C2E] px-3.5 py-3 mb-2">
          <div className="flex items-start gap-2.5">
            <Wifi className="w-5 h-5 text-[#8E8E93] shrink-0 mt-0.5" />
            <div>
              <div className="text-[14px] font-medium text-white">
                {scanning
                  ? 'Sedang mencari gateway router…'
                  : 'Belum ada router MiFi/gateway lokal terdeteksi'}
              </div>
              <div className="text-[12px] text-[#8E8E93] mt-0.5 leading-relaxed">
                Pastikan host server/perangkat ini berada di jaringan Wi-Fi yang sama dengan router, atau masukkan alamat router secara manual.
              </div>
            </div>
          </div>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMifiStudio(activeRouterHost);
              }}
              className="flex-1 rounded-xl bg-[#0A84FF] px-3 py-2 text-[13px] font-semibold text-white hover:bg-[#0A84FF]/90 cursor-pointer"
            >
              Buka MiFi Manager ({activeRouterHost})
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditRouterHost();
              }}
              className="rounded-xl bg-[#3A3A3C] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#48484A] cursor-pointer"
            >
              Ubah IP
            </button>
          </div>
        </div>
      )}

      {/* Quick configuration paths */}
      <SheetSection text="Jalur konfigurasi cepat" />
      <div className="grid grid-cols-2 gap-2 pb-2">
        {[
          { label: 'Wi-Fi & Hotspot', route: '/settings/wifi' },
          { label: 'APN & Seluler', route: '/settings/apn' },
          { label: 'LAN & DHCP', route: '/settings/lan' },
          { label: 'M6 Studio', route: '/studio' },
        ].map((item) => (
          <button
            key={item.route}
            type="button"
            onClick={() => {
              onClose();
              onOpenMifiStudio(activeRouterHost, item.route);
            }}
            className="rounded-[12px] bg-[#2C2C2E] px-3 py-2.5 text-left text-[13px] font-medium text-white hover:bg-[#3A3A3C] transition-colors cursor-pointer"
          >
            {item.label}
          </button>
        ))}
      </div>

      {result && result.interfaces.length > 0 ? (
        <>
          <SheetSection text="Antarmuka jaringan server" />
          {result.interfaces.map((iface) => (
            <div
              key={`${iface.name}-${iface.address}`}
              className="flex items-center justify-between py-2 text-[13px] border-b border-[#38383A]/40"
            >
              <span className="text-[#8E8E93]">{iface.name}</span>
              <span className="text-white font-mono">{iface.address}</span>
            </div>
          ))}
        </>
      ) : null}

      <SheetNote text="Rute yang disarankan otomatis didasarkan pada ketersediaan proxy saat pemindaian. Semua konfigurasi router MiFi dikirim melalui jalur lokal /api/router-proxy." />
    </Sheet>
  );
};
