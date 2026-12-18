import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import AuthLayout from './AuthLayout';
import { nextFrom, verifyEmailUrl, withNext } from '../../lib/authRedirect';
import GoogleButton from './GoogleButton';
import { markCodeSent } from './CodeStep';
import { rememberVerifyEmail } from './VerifyEmail';
import { Alert, PasswordField, SubmitButton, TextField } from '../../components/ui/FormControls';
import { authErrorKey, compactErrors, tError, validateEmail, validateLoginPassword } from '../../utils/validation';

const NOTICES = {
  reset: 'auth.login.resetDone',
  confirmEmail: 'auth.login.confirmEmail',
};

export default function Login() {
  const { t } = useTranslation();
  const { signIn, resendSignupCode } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '', remember: true });
  const [errors, setErrors] = useState({});
  // Back from Google with ?error=… (denied consent, provider error).
  const [submitError, setSubmitError] = useState(() =>
    /[?&#]error=/.test(location.search + location.hash) ? t('errors.oauth') : '',
  );
  const [loading, setLoading] = useState(false);

  const notice = NOTICES[location.state?.notice];
  // Sent here from a page of the site: say why.
  const required = !notice && nextFrom(location);

  const update = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [field]: value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: null }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const found = compactErrors({
      email: validateEmail(form.email),
      password: validateLoginPassword(form.password),
    });
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    try {
      // On success <GuestRoute> goes to ?next=, else by role: buyer → /buyer, seller → /seller, admin → /admin.
      await signIn(form);
    } catch (err) {
      // Registered but never entered the code: send a fresh one and open the code screen.
      if (authErrorKey(err) === 'errors.emailNotConfirmed') {
        const email = form.email.trim();
        try {
          await resendSignupCode(email);
          markCodeSent('signup', email);
        } catch {
          // Too soon after the last email: the code screen still works, with "send again" later.
        }
        rememberVerifyEmail(email);
        navigate(verifyEmailUrl(email, location), { state: { email, notice: 'unverified' } });
        return;
      }
      setSubmitError(t(authErrorKey(err)));
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={t('auth.login.title')}
      subtitle={t('auth.login.subtitle')}
      footer={
        <>
          {t('auth.login.noAccount')}{' '}
          <Link
            to={withNext('/register', location)}
            className="font-medium text-ink underline-offset-4 hover:underline"
          >
            {t('auth.login.registerLink')}
          </Link>
        </>
      }
    >
      <GoogleButton onError={setSubmitError} />
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {notice && <Alert type="success">{t(notice)}</Alert>}
        {required && <Alert type="info">{t('auth.login.required')}</Alert>}
        <Alert>{submitError}</Alert>

        <TextField
          label={t('auth.fields.email')}
          type="email"
          autoComplete="email"
          placeholder={t('auth.placeholders.email')}
          value={form.email}
          onChange={update('email')}
          error={tError(t, errors.email)}
        />
        <PasswordField
          label={t('auth.fields.password')}
          autoComplete="current-password"
          value={form.password}
          onChange={update('password')}
          error={tError(t, errors.password)}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <label className="flex cursor-pointer items-center gap-2.5 text-ink-soft select-none">
            <input
              type="checkbox"
              checked={form.remember}
              onChange={update('remember')}
              className="h-4 w-4 cursor-pointer rounded border-beige-dark accent-ink"
            />
            {t('auth.login.remember')}
          </label>
          <Link
            to={withNext('/forgot-password', location)}
            className="text-ink-soft underline-offset-4 hover:text-ink hover:underline"
          >
            {t('auth.login.forgot')}
          </Link>
        </div>

        <SubmitButton loading={loading}>{t('auth.login.submit')}</SubmitButton>
      </form>
    </AuthLayout>
  );
}
