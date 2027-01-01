import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import { errorText } from '../services/supabase';

export function PasswordRecoveryModal() {
  const { isPasswordRecovery, completePasswordRecovery, cancelPasswordRecovery } = useCalothrix();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isPasswordRecovery) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelPasswordRecovery();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPasswordRecovery, cancelPasswordRecovery]);

  useAndroidBackHandler(
    isPasswordRecovery,
    () => {
      cancelPasswordRecovery();
      return true;
    },
    15
  );

  if (!isPasswordRecovery) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (newPassword.length < 10) {
      setError('Password must be at least 10 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await completePasswordRecovery(newPassword);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="password-recovery-title"
      className="fixed inset-0 z-[90] bg-primary/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5"
    >
      <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] bg-surface border border-outline-variant p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <h2
              id="password-recovery-title"
              className="font-headline text-xl font-bold text-on-surface"
            >
              Set a new password
            </h2>
            <p className="font-body text-sm text-on-surface-variant">
              Enter a new password for your Calothrix account (10 characters minimum).
            </p>
          </div>
          <button
            type="button"
            onClick={cancelPasswordRecovery}
            aria-label="Close password reset"
            className="w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label className="flex items-center gap-2.5 h-12 pl-4 pr-1.5 rounded-2xl bg-surface-container-low border border-outline-variant focus-within:border-primary focus-within:bg-surface transition-colors">
            <Lock className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              enterKeyHint="next"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (error) setError('');
              }}
              placeholder="New password (min 10 chars)"
              aria-label="New password"
              className="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </label>

          <label className="flex items-center gap-2.5 h-12 px-4 rounded-2xl bg-surface-container-low border border-outline-variant focus-within:border-primary focus-within:bg-surface transition-colors">
            <Lock className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              enterKeyHint="done"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (error) setError('');
              }}
              placeholder="Confirm new password"
              aria-label="Confirm new password"
              className="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
            />
          </label>

          {error && (
            <p role="alert" className="font-label text-xs font-medium text-brand-coral px-1">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-11 mt-1 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all disabled:opacity-60"
          >
            {submitting ? 'Updating password…' : 'Update password'}
          </button>
        </form>
      </div>
    </div>
  );
}
