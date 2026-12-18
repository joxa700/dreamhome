import { Link, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import AuthLayout from './AuthLayout';
import CodeStep from './CodeStep';
import { withNext } from '../../lib/authRedirect';

/*
 * /verify-email?email=…&next=… — the 6-digit sign-up code from the
 * "Confirm signup" email. Reached after registering (always, when Supabase
 * asks for confirmation), or from /login when the email is not confirmed yet.
 * The address comes from ?email=, else router state, else sessionStorage.
 */

const EMAIL_KEY = 'dh_verify_email';

/** Opens the code screen for `email`: call before navigating to /verify-email. */
export function rememberVerifyEmail(email) {
  sessionStorage.setItem(EMAIL_KEY, email.trim());
}

export default function VerifyEmail() {
  const { t } = useTranslation();
  const location = useLocation();
  const { verifySignupCode, resendSignupCode } = useAuth();

  const email = (
    new URLSearchParams(location.search).get('email') ||
    location.state?.email ||
    sessionStorage.getItem(EMAIL_KEY) ||
    ''
  ).trim();
  if (!email) return <Navigate to={withNext('/register', location)} replace />;

  const notice = location.state?.notice === 'unverified' ? t('auth.verify.unverified') : null;

  return (
    <AuthLayout
      title={t('auth.verify.title')}
      subtitle={t('auth.verify.subtitle', { email })}
      footer={
        <>
          {t('auth.verify.wrongEmail')}{' '}
          <Link
            to={withNext('/register', location)}
            className="font-medium text-ink underline-offset-4 hover:underline"
          >
            {t('auth.verify.changeEmail')}
          </Link>
        </>
      }
    >
      <CodeStep
        type="signup"
        email={email}
        notice={notice}
        // Success: a session appears, and <GuestRoute> follows ?next= (or the role's home).
        onVerify={async (code) => {
          await verifySignupCode(email, code);
          sessionStorage.removeItem(EMAIL_KEY);
        }}
        onResend={() => resendSignupCode(email)}
      />
    </AuthLayout>
  );
}
