import React, { useEffect, useState } from 'react';
import { UserScript } from '../types';

export type ModalState =
  | null
  | {
      kind: 'prompt';
      title: string;
      hint: string;
      initial?: string;
      message?: string;
      inputType?: 'text' | 'password' | 'tel';
      onOk: (value: string) => void;
    }
  | {
      kind: 'choose';
      title: string;
      options: string[];
      checked: number;
      onPick: (index: number) => void;
    }
  | {
      kind: 'confirm';
      title: string;
      message: string;
      positiveLabel: string;
      negativeLabel?: string;
      onConfirm: () => void;
    }
  | {
      kind: 'actions';
      title: string;
      items: Array<{ label: string; onClick: () => void }>;
    }
  | {
      kind: 'scriptEditor';
      existing: UserScript | null;
      onSave: (script: UserScript) => void;
    };

interface DialogModalProps {
  modal: ModalState;
  onClose: () => void;
}

export const DialogModal: React.FC<DialogModalProps> = ({ modal, onClose }) => {
  const [text, setText] = useState('');
  const [scriptName, setScriptName] = useState('');
  const [scriptMatch, setScriptMatch] = useState('*');
  const [scriptCode, setScriptCode] = useState('');
  const [scriptAtStart, setScriptAtStart] = useState(false);

  useEffect(() => {
    if (!modal) return;
    if (modal.kind === 'prompt') {
      setText(modal.initial ?? '');
    } else if (modal.kind === 'scriptEditor') {
      setScriptName(modal.existing?.name ?? '');
      setScriptMatch(modal.existing?.match ?? '*');
      setScriptCode(modal.existing?.code ?? '');
      setScriptAtStart(modal.existing?.atStart ?? false);
    }
  }, [modal]);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, onClose]);

  if (!modal) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#1C1C1E] border border-[#38383A] text-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {modal.kind === 'prompt' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onClose();
              modal.onOk(text.trim());
            }}
            className="p-5"
          >
            <h3 className="text-[18px] font-bold text-white">{modal.title}</h3>
            {modal.message ? (
              <p className="text-[13px] text-[#8E8E93] mt-2 leading-relaxed whitespace-pre-line">
                {modal.message}
              </p>
            ) : null}
            <input
              autoFocus
              type={modal.inputType ?? 'text'}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={modal.hint}
              className="mt-4 w-full h-11 px-3.5 rounded-xl bg-[#2C2C2E] text-white placeholder-[#8E8E93] text-[15px] outline-none focus:ring-2 focus:ring-[#0A84FF]"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 min-h-[40px] rounded-xl text-[15px] text-[#8E8E93] hover:bg-white/5 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 min-h-[40px] rounded-xl bg-[#0A84FF] text-white text-[15px] font-semibold hover:bg-[#0A84FF]/90 cursor-pointer"
              >
                OK
              </button>
            </div>
          </form>
        ) : null}

        {modal.kind === 'choose' ? (
          <div className="p-5">
            <h3 className="text-[18px] font-bold text-white mb-3">{modal.title}</h3>
            <div className="max-h-[60vh] overflow-y-auto divide-y divide-[#38383A]/50">
              {modal.options.map((opt, idx) => (
                <button
                  key={`${opt}-${idx}`}
                  type="button"
                  onClick={() => {
                    onClose();
                    modal.onPick(idx);
                  }}
                  className="w-full flex items-center gap-3 py-3 text-left hover:bg-white/5 rounded-lg px-2 cursor-pointer min-h-[48px]"
                >
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      idx === modal.checked ? 'border-[#0A84FF]' : 'border-[#8E8E93]'
                    }`}
                  >
                    {idx === modal.checked ? (
                      <span className="w-2.5 h-2.5 rounded-full bg-[#0A84FF]" />
                    ) : null}
                  </span>
                  <span className="text-[15px] text-white">{opt}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 min-h-[40px] rounded-xl text-[15px] text-[#8E8E93] hover:bg-white/5 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        ) : null}

        {modal.kind === 'confirm' ? (
          <div className="p-5">
            <h3 className="text-[18px] font-bold text-white">{modal.title}</h3>
            <p className="text-[14px] text-[#8E8E93] mt-2 leading-relaxed whitespace-pre-line">
              {modal.message}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 min-h-[40px] rounded-xl text-[15px] text-[#8E8E93] hover:bg-white/5 cursor-pointer"
              >
                {modal.negativeLabel ?? 'Batal'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  modal.onConfirm();
                }}
                className="px-5 min-h-[40px] rounded-xl bg-[#0A84FF] text-white text-[15px] font-semibold hover:bg-[#0A84FF]/90 cursor-pointer"
              >
                {modal.positiveLabel}
              </button>
            </div>
          </div>
        ) : null}

        {modal.kind === 'actions' ? (
          <div className="p-5">
            <h3 className="text-[16px] font-bold text-white mb-2 truncate">{modal.title}</h3>
            <div className="divide-y divide-[#38383A]/50">
              {modal.items.map((item, idx) => (
                <button
                  key={`${item.label}-${idx}`}
                  type="button"
                  onClick={() => {
                    onClose();
                    item.onClick();
                  }}
                  className="w-full py-3 px-2 text-left text-[15px] text-white hover:bg-white/5 rounded-lg cursor-pointer min-h-[48px]"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 min-h-[40px] rounded-xl text-[15px] text-[#8E8E93] hover:bg-white/5 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        ) : null}

        {modal.kind === 'scriptEditor' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const saved: UserScript = {
                id: modal.existing?.id ?? `u_${Date.now()}`,
                name: scriptName.trim() || 'Tanpa nama',
                match: scriptMatch.trim() || '*',
                code: scriptCode,
                enabled: modal.existing?.enabled ?? true,
                atStart: scriptAtStart,
                builtin: false,
              };
              onClose();
              modal.onSave(saved);
            }}
            className="p-5"
          >
            <h3 className="text-[18px] font-bold text-white mb-3">
              {modal.existing ? 'Ubah ekstensi' : 'Ekstensi baru'}
            </h3>
            <div className="space-y-3">
              <input
                type="text"
                value={scriptName}
                onChange={(e) => setScriptName(e.target.value)}
                placeholder="Nama ekstensi"
                className="w-full h-11 px-3.5 rounded-xl bg-[#2C2C2E] text-white placeholder-[#8E8E93] text-[14px] outline-none focus:ring-2 focus:ring-[#0A84FF]"
              />
              <input
                type="text"
                value={scriptMatch}
                onChange={(e) => setScriptMatch(e.target.value)}
                placeholder="Situs: example.com, *.contoh.id, atau *"
                className="w-full h-11 px-3.5 rounded-xl bg-[#2C2C2E] text-white placeholder-[#8E8E93] text-[14px] outline-none focus:ring-2 focus:ring-[#0A84FF]"
              />
              <textarea
                rows={6}
                value={scriptCode}
                onChange={(e) => setScriptCode(e.target.value)}
                placeholder="Kode JavaScript"
                className="w-full p-3 rounded-xl bg-[#2C2C2E] text-white placeholder-[#8E8E93] font-mono text-[13px] outline-none focus:ring-2 focus:ring-[#0A84FF]"
              />
              <label className="flex items-center gap-2.5 text-[14px] text-white cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={scriptAtStart}
                  onChange={(e) => setScriptAtStart(e.target.checked)}
                  className="w-4 h-4 accent-[#0A84FF]"
                />
                <span>Jalankan lebih awal (saat halaman mulai tampil)</span>
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 min-h-[40px] rounded-xl text-[15px] text-[#8E8E93] hover:bg-white/5 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 min-h-[40px] rounded-xl bg-[#0A84FF] text-white text-[15px] font-semibold hover:bg-[#0A84FF]/90 cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </div>
  );
};
