import { KeyRound, Lock, LockOpen } from 'lucide-react';
import { STS_LOGO_DATA_URI } from '../data/equipmentData';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderHeroProps {
  isAdminUnlocked: boolean;
  onOpenSecurityModal: () => void;
  onLockAdmin: () => void;
}

export function HeaderHero({
  isAdminUnlocked,
  onOpenSecurityModal,
  onLockAdmin,
}: HeaderHeroProps) {
  return (
    <>
      <header className="bg-white border-b-[5px] border-[#108820] shadow-[0_2px_14px_rgba(10,92,22,0.13)]">
        <div className="w-full px-5 sm:px-8 py-2.5 flex items-center justify-between gap-4">
          <img
            src={STS_LOGO_DATA_URI}
            alt="STS — Special Technical Services L.L.C."
            className="block h-12 sm:h-16 w-auto"
          />

          <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={onOpenSecurityModal}
              aria-label={isAdminUnlocked ? 'Security key settings' : 'Security Key'}
              title={
                isAdminUnlocked
                  ? 'Security Key unlocked — manage cloud sync'
                  : 'Click and enter Security Key to unlock Import, Edit & Delete'
              }
              className={`inline-flex items-center gap-1.5 text-[0.84rem] font-semibold cursor-pointer px-3 py-2 rounded-lg border transition-colors ${
                isAdminUnlocked
                  ? 'bg-[#e1f4e5] border-[#108820] text-[#0a5c16] hover:bg-[#d2eed8]'
                  : 'bg-white border-[#cfe3d5] text-[#506357] hover:border-[#108820] hover:text-[#0a5c16]'
              }`}
            >
              {isAdminUnlocked ? (
                <LockOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{isAdminUnlocked ? 'Unlocked' : 'Security Key'}</span>
            </button>

            {isAdminUnlocked && (
              <button
                type="button"
                onClick={onLockAdmin}
                aria-label="Lock admin controls"
                title="Lock and hide Import, Edit & Delete"
                className="inline-flex items-center gap-1.5 text-[0.84rem] font-semibold cursor-pointer px-3 py-2 rounded-lg border border-[#cfe3d5] bg-white text-[#506357] hover:border-[#c62828] hover:text-[#c62828] transition-colors"
              >
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Lock</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <section
        aria-label="Workshop overview"
        className="text-white px-5 sm:px-8 pt-[clamp(26px,5vh,46px)] pb-[70px]"
        style={{
          background: 'linear-gradient(120deg, #0a5c16 0%, #108820 55%, #2f9e86 100%)',
        }}
      >
        <div className="w-full">
          <h1 className="text-[clamp(1.5rem,3.6vw,2.1rem)] font-bold tracking-[0.01em] mb-1.5 leading-tight">
            GHALA PLANT WORKSHOP CERTIFICATES
          </h1>
          <p className="text-[#d6f3dc] m-0">
            Search equipment, filter by status, location or certificate, and open any item to see its QR code.
          </p>
        </div>
      </section>
    </>
  );
}
