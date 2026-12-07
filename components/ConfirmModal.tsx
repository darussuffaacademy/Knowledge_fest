import React, { useEffect } from 'react';
import ReactDOM from 'react-dom';
import { AlertTriangle, Trash2, X, Loader2 } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning';
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  message,
  confirmText = 'Delete',
  cancelText = 'Cancel',
  variant = 'danger',
  isLoading = false,
  onConfirm,
  onClose,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isLoading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const isDanger = variant === 'danger';

  return ReactDOM.createPortal(
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200"
      onClick={() => { if (!isLoading) onClose(); }}
    >
      <div
        className="bg-white dark:bg-[#121412] w-full max-w-md rounded-2xl shadow-2xl border border-[#EAE4DD] dark:border-white/10 overflow-hidden transform animate-in zoom-in-95 duration-200"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-6 flex gap-4 items-start">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
            isDanger
              ? 'bg-rose-50 text-rose-600 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900/50'
              : 'bg-amber-50 text-amber-600 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50'
          }`}>
            {isDanger ? <Trash2 size={20} strokeWidth={2} /> : <AlertTriangle size={20} strokeWidth={2} />}
          </div>

          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <h3 className="text-base sm:text-lg font-bold tracking-tight text-[#1C1917] dark:text-white font-serif">
                {title}
              </h3>
              {!isLoading && (
                <button
                  onClick={onClose}
                  className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-zinc-200 rounded-full hover:bg-stone-100 dark:hover:bg-white/5 transition-colors"
                >
                  <X size={18} />
                </button>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[#6B645E] dark:text-zinc-400 font-normal leading-relaxed">
              {message}
            </p>
          </div>
        </div>

        <div className="px-6 py-4 bg-[#FAF6F2] dark:bg-white/[0.02] border-t border-[#EAE4DD] dark:border-white/5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={onClose}
            className="px-4 py-2 rounded-full text-xs font-medium text-[#57534E] dark:text-zinc-400 hover:bg-stone-200/60 dark:hover:bg-white/10 transition-colors disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            className={`px-5 py-2 rounded-full text-xs font-medium text-white shadow-sm transition-all active:scale-95 flex items-center gap-2 disabled:opacity-50 ${
              isDanger
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            {isLoading && <Loader2 size={14} className="animate-spin" />}
            {confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
