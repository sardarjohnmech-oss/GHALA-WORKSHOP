import { useEffect, useRef, useState } from 'react';
import type { EquipmentRecord } from '../types/equipment';
import { decodeQrUrlFromDataUri } from '../utils/qrDecoder';

interface EquipmentEditModalProps {
  item: EquipmentRecord | null;
  mode?: 'create' | 'edit';
  existingLocations?: string[];
  existingEqptNos?: string[];
  onSave: (updated: EquipmentRecord) => void;
  onClose: () => void;
}

export function EquipmentEditModal({
  item,
  mode = 'edit',
  existingLocations = [],
  existingEqptNos = [],
  onSave,
  onClose,
}: EquipmentEditModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [sl, setSl] = useState('');
  const [no, setNo] = useState('');
  const [desc, setDesc] = useState('');
  const [loc, setLoc] = useState('');
  const [tpi, setTpi] = useState('');
  const [mpi, setMpi] = useState('');
  const [c1, setC1] = useState('');
  const [c2, setC2] = useState('');
  const [link, setLink] = useState('');
  const [qr, setQr] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (item) {
      setSl(item.sl);
      setNo(item.no);
      setDesc(item.desc);
      setLoc(item.loc);
      setTpi(item.tpi || '');
      setMpi(item.mpi || '');
      setC1(item.c1 || '');
      setC2(item.c2 || '');
      setLink(item.link || '');
      setQr(item.qr || '');
      setFormError('');
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [item]);

  const handleQrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const dataUri = reader.result;
        if (dataUri.length > 250000) {
          setFormError('QR image is too large (must stay under ~180 KB). Please choose a smaller QR image.');
          return;
        }
        setQr(dataUri);
        if (!link) {
          const decoded = await decodeQrUrlFromDataUri(dataUri);
          if (decoded) setLink(decoded);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;

    const cleanSl = sl.trim();
    const cleanNo = no.trim();
    const cleanDesc = desc.trim();
    const cleanLoc = loc.trim();
    const cleanLink = link.trim();

    if (!cleanSl || !cleanNo || !cleanDesc || !cleanLoc) {
      setFormError('Sl. No., Eqpt. No., Description, and Location are required.');
      return;
    }

    if (
      mode === 'create' &&
      existingEqptNos.some((existing) => existing.trim().toUpperCase() === cleanNo.toUpperCase())
    ) {
      setFormError(`Equipment No. "${cleanNo}" already exists in the table.`);
      return;
    }

    if (cleanLink && !/^https?:\/\/.+$/i.test(cleanLink)) {
      setFormError('Documents link must start with https:// or http://');
      return;
    }

    onSave({
      sl: cleanSl,
      no: cleanNo,
      desc: cleanDesc,
      loc: cleanLoc,
      tpi: tpi || null,
      mpi: mpi || null,
      c1: c1 || null,
      c2: c2 || null,
      qr,
      link: cleanLink,
    });
  };

  const isCreate = mode === 'create';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="editTitle"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="m-auto border-0 rounded-[14px] p-0 w-[min(680px,95vw)] max-w-[680px] shadow-[0_20px_60px_rgba(0,0,0,0.5)] text-[#14261b] bg-white overflow-hidden"
    >
      <div
        className="text-white px-5 py-3.5 flex justify-between items-center gap-3"
        style={{
          background: 'linear-gradient(120deg, #0a5c16, #108820 60%, #2f9e86)',
        }}
      >
        <h3 id="editTitle" className="m-0 text-[1.05rem] font-bold">
          {isCreate ? 'Add new equipment' : 'Edit equipment record'}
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
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1">
              Sl. No.
              <input
                type="text"
                value={sl}
                onChange={(e) => setSl(e.target.value)}
                required
                maxLength={32}
                placeholder="e.g. 74"
                className="text-[0.95rem] font-normal px-3 py-2 border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
              />
            </label>

            <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1">
              Eqpt. No.
              <input
                type="text"
                value={no}
                onChange={(e) => setNo(e.target.value)}
                required
                maxLength={120}
                placeholder="e.g. 24000999"
                className="text-[0.95rem] font-normal px-3 py-2 border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
              />
            </label>

            <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1">
              Description
              <input
                type="text"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                required
                maxLength={240}
                placeholder="e.g. HYDRAULIC JACK 20T"
                className="text-[0.95rem] font-normal px-3 py-2 border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
              />
            </label>

            <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1">
              Location
              <input
                type="text"
                list="workshop-locations-list"
                value={loc}
                onChange={(e) => setLoc(e.target.value)}
                required
                maxLength={160}
                placeholder="e.g. BAY-06"
                className="text-[0.95rem] font-normal px-3 py-2 border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
              />
              <datalist id="workshop-locations-list">
                {existingLocations.map((location) => (
                  <option key={location} value={location} />
                ))}
              </datalist>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            {[
              { label: 'TPI-EXP', value: tpi, setter: setTpi },
              { label: 'MPI-EXP', value: mpi, setter: setMpi },
              { label: 'CALI 1-EXP', value: c1, setter: setC1 },
              { label: 'CALI 2-EXP', value: c2, setter: setC2 },
            ].map((field) => (
              <div key={field.label} className="flex flex-col gap-1">
                <span className="text-[0.8rem] font-bold text-[#506357]">
                  {field.label}
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={field.value}
                    onChange={(e) => field.setter(e.target.value)}
                    className="flex-1 text-[0.93rem] px-3 py-2 border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
                  />
                  {field.value && (
                    <button
                      type="button"
                      onClick={() => field.setter('')}
                      className="text-xs font-semibold cursor-pointer px-2.5 py-2 rounded-lg border border-[#cfe3d5] text-[#506357] hover:text-[#c62828] hover:border-[#c62828] bg-white"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1">
            Documents link
            <input
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              maxLength={512}
              placeholder="https://q.me-qr.com/..."
              className="text-[0.95rem] font-normal px-3 py-2 border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
            />
          </label>

          {formError && (
            <p
              role="alert"
              className="m-0 rounded-lg bg-[#fde6e6] border border-[#c62828]/30 px-3 py-2 text-sm font-medium text-[#c62828]"
            >
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#cfe3d5]">
            <div className="flex items-center gap-3">
              {qr ? (
                <img
                  src={qr}
                  alt={`QR preview for ${no || 'equipment'}`}
                  className="w-12 h-12 object-contain border border-[#cfe3d5] rounded bg-white"
                />
              ) : null}
              <label className="text-[0.85rem] font-semibold cursor-pointer bg-white hover:bg-[#eef6f0] text-[#108820] px-3 py-2 rounded-lg border border-[#108820] transition-colors">
                {qr ? 'Replace QR image' : 'Upload QR image'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleQrUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="font-semibold cursor-pointer bg-white hover:bg-[#eef6f0] text-[#506357] px-4 py-2 rounded-lg border-2 border-[#cfe3d5] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="font-semibold cursor-pointer bg-[#108820] hover:bg-[#0a5c16] text-white px-4 py-2 rounded-lg border-2 border-[#108820] hover:border-[#0a5c16] transition-colors"
              >
                {isCreate ? 'Add equipment' : 'Save changes'}
              </button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  );
}
