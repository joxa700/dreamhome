import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import OtpInput from '../../components/ui/OtpInput';
import { Alert, SubmitButton } from '../../components/ui/FormControls';
import { useToast } from '../../components/ui/Toast';
import { authErrorKey } from '../../utils/validation';

/*
 * The "enter the 6-digit code" step, shared by sign-up (type 'signup') and
 * password reset (type 'recovery').
 * When a code was sent is kept in sessionStorage per type + email, so the
 * 60-second "send again" countdown survives a reload.
 */

export const CODE_LENGTH = 6;
export const RESEND_SECONDS = 60;

const sentKey = (type, email) => `dh_code_sent:${type}:${email.trim().toLowerCase()}`;

export function markCodeSent(type, email) {
  sessionStorage.setItem(sentKey(type, email), String(Date.now()));
}

function secondsLeft(type, email) {
  const at = Number(sessionStorage.getItem(sentKey(type, email)));
  if (!at) return 0;
  return Math.max(0, Math.ceil(RESEND_SECONDS - (Date.now() - at) / 1000));
}

function useCountdown(type, email) {
  const [left, setLeft] = useState(() => secondsLeft(type, email));
  useEffect(() => {
    if (left <= 0) return undefined;
    const id = setInterval(() => setLeft(secondsLeft(type, email)), 500);
    return () => clearInterval(id);
  }, [left, type, email]);
  return [left, () => setLeft(secondsLeft(type, email))];
}

export default function CodeStep({ type, email, notice, onVerify, onResend }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [left, refreshCountdown] = useCountdown(type, email);

  const verify = async (value = code) => {
    if (loading) return;
    if (value.length !== CODE_LENGTH) {
      setError(t('errors.codeIncomplete'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      // On success the session appears and the guest-only route moves on by itself.
      await onVerify(value);
    } catch (err) {
      setError(t(authErrorKey(err)));
      setCode('');
      setLoading(false);
    }
  };

  const resend = async () => {
    if (left > 0 || resending) return;
    setError('');
    setResending(true);
    try {
      await onResend();
      markCodeSent(type, email);
      refreshCountdown();
      setCode('');
      toast.show(t('auth.code.resent'));
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setResending(false);
    }
  };

  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        verify();
      }}
    >
      {notice && <Alert type="info">{notice}</Alert>}
      <Alert>{error}</Alert>

      <OtpInput
        value={code}
        onChange={(v) => {
          setCode(v);
          if (error) setError('');
        }}
        onComplete={verify}
        disabled={loading}
        invalid={Boolean(error)}
      />

      <SubmitButton loading={loading}>{t('auth.code.submit')}</SubmitButton>

      <div className="flex flex-col items-center gap-2 text-sm text-ink-soft">
        <button
          type="button"
          onClick={resend}
          disabled={left > 0 || resending}
          className="font-medium text-ink underline-offset-4 hover:underline disabled:cursor-default disabled:text-muted disabled:no-underline"
        >
          {left > 0 ? t('auth.code.resendIn', { seconds: left }) : t('auth.code.resend')}
        </button>
        <p className="text-center text-xs text-muted">{t('auth.code.spamHint')}</p>
      </div>
    </form>
  );
}
