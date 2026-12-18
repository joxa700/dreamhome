import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import AuthLayout from './AuthLayout';
import Spinner from '../../components/ui/Spinner';
import { Alert, PasswordField, SubmitButton } from '../../components/ui/FormControls';
import { authErrorKey, compactErrors, tError, validateConfirm, validateNewPassword } from '../../utils/validation';

/**
 * Reached after the 6-digit reset code is accepted on /forgot-password (verifyOtp
 * 'recovery' gives a session), or from an older reset link, where Supabase exchanges the code in the URL for a
 * temporary session (detectSessionInUrl), which lets us call updateUser().
 */
export default function ResetPassword() {
  const { t } = useTranslation();
  const { session, loading: authLoading, updatePassword, signOut } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  // `done`: keep the spinner while signing out, instead of flashing "reset expired".
  if (authLoading || done) return <Spinner fullPage />;

  if (!session) {
    return (
      <AuthLayout title={t('auth.reset.invalidTitle')}>
        <Alert>{t('auth.reset.invalidText')}</Alert>
        <Link to="/forgot-password" className="btn btn-primary mt-8 w-full">
          {t('auth.reset.requestNew')}
        </Link>
      </AuthLayout>
    );
  }

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: null }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const found = compactErrors({
      password: validateNewPassword(form.password),
      confirm: validateConfirm(form.password, form.confirm),
    });
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    try {
      await updatePassword(form.password);
      setDone(true);
      await signOut();
      navigate('/login', { replace: true, state: { notice: 'reset' } });
    } catch (err) {
      setSubmitError(t(authErrorKey(err)));
      setLoading(false);
    }
  };

  return (
    <AuthLayout title={t('auth.reset.title')} subtitle={t('auth.reset.subtitle')}>
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Alert>{submitError}</Alert>
        <PasswordField
          label={t('auth.fields.newPassword')}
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
        <SubmitButton loading={loading}>{t('auth.reset.submit')}</SubmitButton>
      </form>
    </AuthLayout>
  );
}
