import React from 'react';
import { Tab } from '../types';

interface WebViewportProps {
  tabs: Tab[];
  activeTabId: string;
  iframeRefs: React.MutableRefObject<Record<string, HTMLIFrameElement | null>>;
  onRetry: (tab: Tab) => void;
  onExitReader: (tab: Tab) => void;
}

export const WebViewport: React.FC<WebViewportProps> = ({
  tabs,
  activeTabId,
  iframeRefs,
  onRetry,
  onExitReader,
}) => {
  return (
    <div className="relative h-full w-full bg-black">
      {tabs.map((t) => {
        if (t.isStart || !t.loaded) return null;
        const active = t.id === activeTabId;

        return (
          <div
            key={t.id}
            className={active ? 'absolute inset-0 flex flex-col bg-black' : 'hidden'}
          >
            {t.readerActive && t.readerHtml ? (
              <div className="flex-1 overflow-y-auto bg-[#111111] text-[#dddddd] px-5 py-6">
                <div className="max-w-[42em] mx-auto">
                  <div className="flex justify-end mb-4">
                    <button
                      type="button"
                      onClick={() => onExitReader(t)}
                      className="px-3.5 py-2 rounded-xl bg-[#2C2C2E] text-[#0A84FF] text-[14px] font-semibold cursor-pointer hover:bg-[#38383A]"
                    >
                      Tutup tampilan pembaca
                    </button>
                  </div>
                  <h1 className="font-sans font-bold text-[1.6em] leading-[1.3] mb-5 text-white">
                    {t.title || t.url}
                  </h1>
                  <div
                    className="font-serif text-[20px] leading-[1.7] [&_img]:max-w-full [&_img]:h-auto [&_a]:text-[#5aa9ff] [&_p]:mb-4"
                    dangerouslySetInnerHTML={{ __html: t.readerHtml }}
                  />
                </div>
              </div>
            ) : t.errorUrl ? (
              <div className="flex-1 overflow-y-auto bg-black text-[#eeeeee] px-7 py-12">
                <div className="max-w-lg">
                  <h2 className="text-[22px] font-bold text-white mt-0">
                    Tidak dapat membuka halaman
                  </h2>
                  <p className="text-[15px] text-[#dddddd] mt-3 leading-relaxed">
                    {t.errorMessage ||
                      'Periksa koneksi internet. Bila situs diblokir, atur proxy di Pengaturan → Akses otomatis.'}
                  </p>
                  <p className="text-[13px] text-[#8E8E93] mt-3 break-all">{t.errorUrl}</p>
                  <button
                    type="button"
                    onClick={() => onRetry(t)}
                    className="inline-block mt-5 px-5 py-3 rounded-xl bg-[#007AFF] text-white text-[15px] font-medium hover:bg-[#0A84FF] cursor-pointer"
                  >
                    Coba lagi
                  </button>
                </div>
              </div>
            ) : (
              <iframe
                ref={(el) => {
                  iframeRefs.current[t.id] = el;
                }}
                title={t.title || t.url || 'Halaman Web'}
                srcDoc={t.htmlContent || ''}
                sandbox="allow-scripts allow-forms allow-popups"
                referrerPolicy="no-referrer"
                className="w-full h-full border-0 bg-black"
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
