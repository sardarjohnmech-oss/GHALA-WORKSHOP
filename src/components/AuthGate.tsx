import { ShieldCheck } from 'lucide-react';
import { STS_LOGO_DATA_URI } from '../data/equipmentData';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  authError: string;
  isBusy: boolean;
  onGoogleSignIn: () => Promise<void>;
}

export function AuthGate({ authError, isBusy, onGoogleSignIn }: AuthGateProps) {
  return (
    <div className="min-h-screen bg-[#eef6f0] flex flex-col">
      <header className="bg-white border-b-[5px] border-[#108820] shadow-[0_2px_14px_rgba(10,92,22,0.13)]">
        <div className="w-full px-5 sm:px-8 py-2.5 flex items-center justify-between gap-4">
          <img
            src={STS_LOGO_DATA_URI}
            alt="STS — Special Technical Services L.L.C."
            className="block h-12 sm:h-16 w-auto"
          />
          <PWAInstallButton />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-[430px] bg-white rounded-2xl shadow-[0_14px_40px_rgba(10,92,22,0.14)] border border-[#cfe3d5] overflow-hidden">
          <div
            className="px-6 py-5 text-white"
            style={{
              background: 'linear-gradient(120deg, #0a5c16 0%, #108820 60%, #2f9e86 100%)',
            }}
          >
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-[#d6f3dc] mb-1">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Ghala Plant Workshop — STS</span>
            </div>
            <h1 className="m-0 text-xl font-bold leading-snug">
              Google Account Verification
            </h1>
            <p className="m-0 mt-1 text-sm text-[#d6f3dc]">
              Verify with your Google account once to open the workshop certificates app.
            </p>
          </div>

          <div className="p-6 space-y-4">
            <p className="m-0 text-sm text-[#506357] leading-relaxed">
              This is a one-time setup for your device. After verifying once, the app opens
              directly on future visits without asking again.
            </p>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => void onGoogleSignIn()}
              className="w-full inline-flex items-center justify-center gap-2.5 font-semibold cursor-pointer bg-[#108820] hover:bg-[#0a5c16] disabled:opacity-60 text-white px-4 py-3 rounded-lg border-0 shadow-sm transition-colors"
            >
              <span className="bg-white rounded-full p-1 inline-flex items-center justify-center">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
              </span>
              <span>{isBusy ? 'Verifying Google account…' : 'Verify with Google Account'}</span>
            </button>

            {authError && (
              <p
                role="alert"
                className="m-0 rounded-lg bg-[#fde6e6] border border-[#c62828]/30 px-3.5 py-2.5 text-sm font-medium text-[#c62828]"
              >
                {authError}
              </p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
