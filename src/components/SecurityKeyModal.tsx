import { Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  hasConfiguredSecurityKey,
  saveSecurityKey,
  verifySecurityKey,
} from '../utils/securityKey';

interface SecurityKeyModalProps {
  open: boolean;
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onClose: () => void;
}

export function SecurityKeyModal({
  open,
  isUnlocked,
  onUnlock,
  onLock,
  onClose,
}: SecurityKeyModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [hasKey, setHasKey] = useState(false);
  const [changeMode, setChangeMode] = useState(false);

  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setHasKey(hasConfiguredSecurityKey());
      setChangeMode(false);
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setError('');
      if (!dialog.open) {
        dialog.showModal();
      }
      setTimeout(() => inputRef.current?.focus(), 0);
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (!hasKey) {
        if (newPassword.length < 4) {
          setError('Security key must be at least 4 characters.');
          return;
        }
        if (newPassword !== confirmPassword) {
          setError('Passwords do not match.');
          return;
        }
        await saveSecurityKey(newPassword);
        onUnlock();
        onClose();
        return;
      }

      if (isUnlocked && changeMode) {
        const validCurrent = await verifySecurityKey(password);
        if (!validCurrent) {
          setError('Current security key is incorrect.');
          return;
        }
        if (newPassword.length < 4) {
          setError('New security key must be at least 4 characters.');
          return;
        }
        if (newPassword !== confirmPassword) {
          setError('New passwords do not match.');
          return;
        }
        await saveSecurityKey(newPassword);
        onClose();
        return;
      }

      const valid = await verifySecurityKey(password);
      if (!valid) {
        setError('Incorrect security key. Please try again.');
        return;
      }
      onUnlock();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const title = !hasKey
    ? 'Set Security Key'
    : isUnlocked
      ? changeMode
        ? 'Change Security Key'
        : 'Security Key Unlocked'
      : 'Enter Security Key';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="securityTitle"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="m-auto border-0 rounded-[14px] p-0 w-[min(440px,94vw)] max-w-[440px] shadow-[0_20px_60px_rgba(0,0,0,0.5)] text-[#14261b] bg-white overflow-hidden"
    >
      <div
        className="text-white px-5 py-3.5 flex justify-between items-center gap-3"
        style={{
          background: 'linear-gradient(120deg, #0a5c16, #108820 60%, #2f9e86)',
        }}
      >
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
          <h3 id="securityTitle" className="m-0 text-[1.05rem] font-bold">
            {title}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="cursor-pointer text-[1.6rem] leading-none w-8 h-8 text-center rounded-lg bg-transparent border-0 text-white hover:bg-white/15 flex items-center justify-center"
        >
          &times;
        </button>
      </div>

      {isUnlocked && !changeMode ? (
        <div className="p-5 sm:p-6 space-y-4">
          <p className="m-0 text-[0.95rem] text-[#14261b]">
            Admin actions (<strong>Import Excel</strong>, <strong>Edit</strong>, and{' '}
            <strong>Delete</strong>) are currently visible.
          </p>
          <div className="flex flex-wrap justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setChangeMode(true)}
              className="font-semibold cursor-pointer bg-white hover:bg-[#eef6f0] text-[#108820] px-3.5 py-2 rounded-lg border-2 border-[#108820] transition-colors"
            >
              Change key
            </button>
            <button
              type="button"
              onClick={() => {
                onLock();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 font-semibold cursor-pointer bg-[#108820] hover:bg-[#0a5c16] text-white px-4 py-2 rounded-lg border-2 border-[#108820] hover:border-[#0a5c16] transition-colors"
            >
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              Lock now
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <p className="m-0 text-[0.9rem] text-[#506357]">
            {!hasKey
              ? 'Create a security password to protect Excel import, edit, and delete controls.'
              : changeMode
                ? 'Verify your current password and enter a new security key.'
                : 'Enter your security password to unlock Excel import and row edit/delete controls.'}
          </p>

          {(hasKey && (!isUnlocked || changeMode)) && (
            <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1">
              {changeMode ? 'Current security key' : 'Security key password'}
              <div className="relative">
                <input
                  ref={inputRef}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="Enter password"
                  className="w-full text-[0.95rem] font-normal pl-3 pr-10 py-2 border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#506357] hover:text-[#14261b] bg-transparent border-0 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>
          )}

          {(!hasKey || changeMode) && (
            <>
              <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1">
                {changeMode ? 'New security key' : 'Create security key'}
                <div className="relative">
                  <input
                    ref={!hasKey ? inputRef : undefined}
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={4}
                    autoComplete="new-password"
                    placeholder="At least 4 characters"
                    className="w-full text-[0.95rem] font-normal pl-3 pr-10 py-2 border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
                  />
                  {!hasKey && (
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#506357] hover:text-[#14261b] bg-transparent border-0 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  )}
                </div>
              </label>

              <label className="flex flex-col text-[0.8rem] font-bold text-[#506357] gap-1">
                Confirm security key
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={4}
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  className="text-[0.95rem] font-normal px-3 py-2 border-2 border-[#cfe3d5] rounded-lg bg-white text-[#14261b] focus:border-[#108820]"
                />
              </label>
            </>
          )}

          {error && (
            <p role="alert" className="m-0 text-[0.86rem] font-semibold text-[#c62828]">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={changeMode ? () => setChangeMode(false) : onClose}
              className="font-semibold cursor-pointer bg-white hover:bg-[#eef6f0] text-[#506357] px-4 py-2 rounded-lg border-2 border-[#cfe3d5] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="font-semibold cursor-pointer bg-[#108820] hover:bg-[#0a5c16] disabled:opacity-60 text-white px-4 py-2 rounded-lg border-2 border-[#108820] hover:border-[#0a5c16] transition-colors"
            >
              {!hasKey ? 'Save & Unlock' : changeMode ? 'Update key' : 'Unlock'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
