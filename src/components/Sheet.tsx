import React, { useEffect } from 'react';
import { MoreVertical } from 'lucide-react';

interface SheetProps {
  open: boolean;
  title?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const Sheet: React.FC<SheetProps> = ({ open, title, onClose, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Menu'}
    >
      <div
        className="w-full max-w-xl max-h-[85vh] flex flex-col rounded-t-2xl bg-[#1C1C1E] text-white shadow-2xl border-t border-[#38383A]/70 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-9 h-1 rounded-full bg-[#38383A]" />
        </div>
        <div className="overflow-y-auto px-5 pb-8 pt-1">
          {title ? (
            <h2 className="text-[20px] font-bold text-white pt-2 pb-2">{title}</h2>
          ) : null}
          {children}
        </div>
      </div>
    </div>
  );
};

export const SheetSection: React.FC<{ text: string }> = ({ text }) => (
  <div className="text-[13px] font-bold text-[#8E8E93] pt-[18px] pb-1">{text}</div>
);

export const SheetNote: React.FC<{ text: string }> = ({ text }) => (
  <p className="text-[13px] text-[#8E8E93] py-1 leading-relaxed">{text}</p>
);

interface SheetItemProps {
  title: string;
  value?: string | null;
  sub?: string | null;
  onClick: () => void;
  onLongAction?: () => void;
  longActionLabel?: string;
  destructive?: boolean;
}

export const SheetItem: React.FC<SheetItemProps> = ({
  title,
  value,
  sub,
  onClick,
  onLongAction,
  longActionLabel = 'Opsi lain',
  destructive = false,
}) => {
  return (
    <div
      className="flex items-center min-h-[52px] border-b border-[#38383A]/40 last:border-b-0"
      onContextMenu={
        onLongAction
          ? (e) => {
              e.preventDefault();
              onLongAction();
            }
          : undefined
      }
    >
      <button
        type="button"
        onClick={onClick}
        className="flex-1 flex items-center text-left py-2 pr-2 rounded-lg hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer min-h-[48px]"
      >
        <div className="flex-1 min-w-0">
          <div
            className={`text-[16px] leading-snug ${
              destructive ? 'text-[#FF453A]' : 'text-white'
            }`}
          >
            {title}
          </div>
          {sub ? (
            <div className="text-[13px] text-[#8E8E93] leading-snug mt-0.5 break-words whitespace-pre-line">
              {sub}
            </div>
          ) : null}
        </div>
        {value ? (
          <div className="text-[15px] text-[#8E8E93] pl-3 shrink-0 tabular-nums">
            {value}
          </div>
        ) : null}
      </button>
      {onLongAction ? (
        <button
          type="button"
          onClick={onLongAction}
          aria-label={longActionLabel}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#8E8E93] hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer shrink-0"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      ) : null}
    </div>
  );
};

interface SheetToggleProps {
  title: string;
  checked: boolean;
  sub?: string | null;
  onChange: (checked: boolean) => void;
  onLongAction?: () => void;
}

export const SheetToggle: React.FC<SheetToggleProps> = ({
  title,
  checked,
  sub,
  onChange,
  onLongAction,
}) => {
  return (
    <div
      className="flex items-center min-h-[56px] border-b border-[#38383A]/40 last:border-b-0"
      onContextMenu={
        onLongAction
          ? (e) => {
              e.preventDefault();
              onLongAction();
            }
          : undefined
      }
    >
      <button
        type="button"
        onClick={() => onChange(!checked)}
        role="switch"
        aria-checked={checked}
        className="flex-1 flex items-center text-left py-2 pr-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer min-h-[52px]"
      >
        <div className="flex-1 min-w-0 pr-3">
          <div className="text-[16px] text-white leading-snug">{title}</div>
          {sub ? (
            <div className="text-[13px] text-[#8E8E93] leading-snug mt-0.5 break-words whitespace-pre-line">
              {sub}
            </div>
          ) : null}
        </div>
        <span
          className={`relative inline-flex h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-150 ${
            checked ? 'bg-[#0A84FF]' : 'bg-[#38383A]'
          }`}
        >
          <span
            className={`inline-block h-[26px] w-[26px] rounded-full bg-white shadow transform transition-transform duration-150 mt-[2px] ${
              checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
            }`}
          />
        </span>
      </button>
      {onLongAction ? (
        <button
          type="button"
          onClick={onLongAction}
          aria-label="Opsi ekstensi"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#8E8E93] hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer shrink-0 ml-1"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      ) : null}
    </div>
  );
};
