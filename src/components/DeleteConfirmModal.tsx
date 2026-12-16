import { useEffect, useRef } from 'react';
import type { EquipmentRecord } from '../types/equipment';

interface DeleteConfirmModalProps {
  item: EquipmentRecord | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function DeleteConfirmModal({
  item,
  onConfirm,
  onClose,
}: DeleteConfirmModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (item) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [item]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="deleteTitle"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="m-auto border-0 rounded-[14px] p-0 w-[min(460px,94vw)] max-w-[460px] shadow-[0_20px_60px_rgba(0,0,0,0.5)] text-[#14261b] bg-white overflow-hidden"
    >
      <div className="bg-[#c62828] text-white px-5 py-3.5 flex justify-between items-center gap-3">
        <h3 id="deleteTitle" className="m-0 text-[1.05rem] font-bold">
          Delete equipment
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="cursor-pointer text-[1.6rem] leading-none w-8 h-8 text-center rounded-lg bg-transparent border-0 text-white hover:bg-white/15 flex items-center justify-center"
        >
          &times;
        </button>
      </div>

      {item && (
        <div className="p-5 sm:p-6">
          <p className="m-0 mb-3 text-[0.96rem] text-[#14261b]">
            Are you sure you want to remove this equipment record from the saved table?
          </p>
          <div className="rounded-lg border border-[#cfe3d5] bg-[#f6fbf7] px-3.5 py-2.5 mb-5 text-[0.9rem]">
            <div className="font-bold text-[#0a5c16]">{item.no}</div>
            <div className="text-[#14261b]">{item.desc}</div>
            <div className="text-[#506357] text-[0.82rem]">
              Sl. No. {item.sl} &middot; {item.loc}
            </div>
          </div>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="font-semibold cursor-pointer bg-white hover:bg-[#eef6f0] text-[#506357] px-4 py-2 rounded-lg border-2 border-[#cfe3d5] transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="font-semibold cursor-pointer bg-[#c62828] hover:bg-[#a61b1b] text-white px-4 py-2 rounded-lg border-2 border-[#c62828] hover:border-[#a61b1b] transition-colors"
            >
              Delete
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
