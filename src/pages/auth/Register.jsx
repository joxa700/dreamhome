import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import AuthLayout from './AuthLayout';
import { verifyEmailUrl, withNext } from '../../lib/authRedirect';
import GoogleButton from './GoogleButton';
import { markCodeSent } from './CodeStep';
import { rememberVerifyEmail } from './VerifyEmail';
import { Alert, PasswordField, SubmitButton, TextField } from '../../components/ui/FormControls';
import {
  authErrorKey,
  compactErrors,
  tError,
  validateConfirm,
  validateEmail,
  validateFullName,
  validateNewPassword,
} from '../../utils/validation';

export default function Register() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { signUp } = useAuth();

  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: null }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const found = compactErrors({
      fullName: validateFullName(form.fullName),
      email: validateEmail(form.email),
      password: validateNewPassword(form.password),
      confirm: validateConfirm(form.password, form.confirm),
    });
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    try {
      const result = await signUp(form);
      // No session yet = Supabase mailed a 6-digit code → always the code screen.
      // (With a session, confirmation is off: <GuestRoute> moves on by itself.)
      if (result.needsConfirmation) {
        const email = form.email.trim();
        rememberVerifyEmail(email);
        markCodeSent('signup', email);
        navigate(verifyEmailUrl(email, location), { state: { email } });
      }
    } catch (err) {
      setSubmitError(t(authErrorKey(err)));
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      heroKey="registerTitle"
      title={t('auth.register.title')}
      subtitle={t('auth.register.subtitle')}
      footer={
        <>
          {t('auth.register.haveAccount')}{' '}
          <Link to={withNext('/login', location)} className="font-medium text-ink underline-offset-4 hover:underline">
            {t('auth.register.loginLink')}
          </Link>
        </>
      }
    >
      <GoogleButton onError={setSubmitError} />
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Alert>{submitError}</Alert>

        <TextField
          label={t('auth.fields.fullName')}
          autoComplete="name"
          placeholder={t('auth.placeholders.fullName')}
          value={form.fullName}
          onChange={update('fullName')}
          error={tError(t, errors.fullName)}
        />
        <TextField
          label={t('auth.fields.email')}
          type="email"
          autoComplete="email"
          placeholder={t('auth.placeholders.email')}
          value={form.email}
          onChange={update('email')}
          error={tError(t, errors.email)}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <PasswordField
            label={t('auth.fields.password')}
            autoComplete="new-password"
            placeholder={t('auth.placeholders.password')}
            value={form.password}
            onChange={update('password')}
            error={tError(t, errors.password)}
          />
          <PasswordField
            label={t('auth.fields.confirmPassword')}
            autoComplete="new-password"
            value={form.confirm}
            onChange={update('confirm')}
            error={tError(t, errors.confirm)}
          />
        </div>

        <SubmitButton loading={loading}>{t('auth.register.submit')}</SubmitButton>
      </form>
    </AuthLayout>
  );
}
