import { Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (showInstallGuide && !dialog.open) {
      dialog.showModal();
    } else if (!showInstallGuide && dialog.open) {
      dialog.close();
    }
  }, [showInstallGuide]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowInstallGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 text-[0.84rem] font-semibold cursor-pointer px-3 py-2 rounded-lg bg-[#108820] hover:bg-[#0a5c16] text-white border border-[#108820] hover:border-[#0a5c16] transition-colors"
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Install App</span>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="installGuideTitle"
        onClose={() => setShowInstallGuide(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setShowInstallGuide(false);
        }}
        className="m-auto border-0 rounded-[14px] p-0 w-[min(430px,92vw)] shadow-[0_20px_60px_rgba(0,0,0,0.5)] text-[#14261b] bg-white overflow-hidden"
      >
        <div
          className="text-white px-5 py-3.5 flex justify-between items-center"
          style={{
            background: 'linear-gradient(120deg, #0a5c16, #108820 60%, #2f9e86)',
          }}
        >
          <h3 id="installGuideTitle" className="m-0 text-[1.02rem] font-bold">
            {isIOS ? 'Install on iPhone / iPad' : 'Install STS Certs App'}
          </h3>
          <button
            type="button"
            onClick={() => setShowInstallGuide(false)}
            aria-label="Close"
            className="cursor-pointer text-[1.5rem] leading-none w-8 h-8 rounded-lg bg-transparent border-0 text-white hover:bg-white/15 flex items-center justify-center"
          >
            &times;
          </button>
        </div>

        <div className="p-5 space-y-4 text-[0.92rem] text-[#14261b]">
          {isIOS ? (
            <ol className="m-0 pl-5 space-y-1.5">
              <li>
                Tap the <strong>Share</strong> button in Safari&rsquo;s toolbar.
              </li>
              <li>
                Scroll down and tap <strong>Add to Home Screen</strong>.
              </li>
            </ol>
          ) : (
            <div className="space-y-3">
              <div>
                <p className="m-0 mb-1 font-bold text-[#0a5c16]">
                  On Android (Google Chrome):
                </p>
                <ol className="m-0 pl-5 space-y-1">
                  <li>
                    Tap Chrome&rsquo;s menu (<strong>&#8942;</strong>) in the top-right
                    corner.
                  </li>
                  <li>
                    Select <strong>Add to Home screen</strong> or{' '}
                    <strong>Install app</strong>, then tap <strong>Install</strong>.
                  </li>
                </ol>
              </div>
              <div>
                <p className="m-0 mb-1 font-bold text-[#0a5c16]">
                  On Desktop (Chrome / Edge):
                </p>
                <p className="m-0 text-[#506357]">
                  Click the install icon in the right side of the browser address bar,
                  or open the browser menu and select{' '}
                  <strong>Install STS Certs</strong>.
                </p>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className="font-semibold cursor-pointer bg-[#108820] hover:bg-[#0a5c16] text-white px-4 py-2 rounded-lg border-0 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="print:hidden fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#b45f06] px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      Offline Mode &mdash; Cached workshop records active.
    </div>
  );
}
