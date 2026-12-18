import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import AuthLayout from './AuthLayout';
import { withNext } from '../../lib/authRedirect';
import CodeStep, { markCodeSent } from './CodeStep';
import { Alert, SubmitButton, TextField } from '../../components/ui/FormControls';
import { authErrorKey, tError, validateEmail } from '../../utils/validation';

export default function ForgotPassword() {
  const { t } = useTranslation();
  const { resetPassword, verifyResetCode } = useAuth();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const err = validateEmail(email);
    setError(err);
    if (err) return;

    setLoading(true);
    try {
      await resetPassword(email);
      markCodeSent('recovery', email);
      setSentTo(email.trim());
    } catch (e2) {
      setSubmitError(t(authErrorKey(e2)));
    } finally {
      setLoading(false);
    }
  };

  const backLink = (
    <Link to={withNext('/login', location)} className="font-medium text-ink underline-offset-4 hover:underline">
      {t('auth.forgot.back')}
    </Link>
  );

  // Step 2: the code from the "Reset password" email. Success gives a recovery
  // session and <GuestRoute> opens /reset-password for the new password.
  if (sentTo) {
    return (
      <AuthLayout
        title={t('auth.forgot.codeTitle')}
        subtitle={t('auth.forgot.codeSubtitle', { email: sentTo })}
        footer={backLink}
      >
        <CodeStep
          type="recovery"
          email={sentTo}
          onVerify={(code) => verifyResetCode(sentTo, code)}
          onResend={() => resetPassword(sentTo)}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t('auth.forgot.title')} subtitle={t('auth.forgot.subtitle')} footer={backLink}>
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Alert>{submitError}</Alert>
        <TextField
          label={t('auth.fields.email')}
          type="email"
          autoComplete="email"
          placeholder={t('auth.placeholders.email')}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError(null);
          }}
          error={tError(t, error)}
        />
        <SubmitButton loading={loading}>{t('auth.forgot.submit')}</SubmitButton>
      </form>
    </AuthLayout>
  );
}
