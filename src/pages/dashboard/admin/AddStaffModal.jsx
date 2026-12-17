import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { Alert, SubmitButton, TextField } from '../../../components/ui/FormControls';
import {
  compactErrors,
  tError,
  validateEmail,
  validateFullName,
  validateNewPassword,
  validatePhone,
} from '../../../utils/validation';
import { SERVER_FIELD_ERRORS, generatePassword, staffAction, staffErrorKey } from '../../../lib/staffApi';

const EMPTY = { fullName: '', email: '', phone: '', password: '' };

function CopyRow({ label, value }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-beige bg-ivory px-4 py-3">
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p className="truncate font-mono text-sm text-ink">{value}</p>
      </div>
      <button type="button" onClick={copy} className="btn btn-ghost shrink-0 px-3 py-1.5 text-xs">
        {copied ? t('admin.users.modal.copied') : t('admin.users.modal.copy')}
      </button>
    </div>
  );
}

export default function AddStaffModal({ open, onClose, onCreated }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(null);
  const [allCopied, setAllCopied] = useState(false);

  const reset = () => {
    setForm(EMPTY);
    setErrors({});
    setSubmitError('');
    setCreated(null);
    setAllCopied(false);
  };

  const close = () => {
    if (loading) return;
    reset();
    onClose();
  };

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: null }));
  };

  const handleGenerate = () => {
    setForm((f) => ({ ...f, password: generatePassword() }));
    setErrors((er) => ({ ...er, password: null }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const found = compactErrors({
      fullName: validateFullName(form.fullName),
      email: validateEmail(form.email),
      phone: validatePhone(form.phone),
      password: validateNewPassword(form.password),
    });
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    try {
      await staffAction('create', {
        full_name: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
      });
      setCreated({ fullName: form.fullName.trim(), email: form.email.trim().toLowerCase(), password: form.password });
      onCreated?.();
    } catch (err) {
      if (err.fields) {
        const map = { full_name: 'fullName', email: 'email', phone: 'phone', password: 'password' };
        setErrors(
          Object.fromEntries(Object.keys(err.fields).map((f) => [map[f] ?? f, SERVER_FIELD_ERRORS[f] ?? 'validation.required']))
        );
      }
      setSubmitError(t(staffErrorKey(err)));
    } finally {
      setLoading(false);
    }
  };

  const loginUrl = `${window.location.origin}/login`;

  const copyAll = async () => {
    const text = [
      `${t('admin.users.modal.fullName')}: ${created.fullName}`,
      `${t('admin.users.modal.email')}: ${created.email}`,
      `${t('admin.users.modal.password')}: ${created.password}`,
      `${t('admin.users.modal.loginUrl')}: ${loginUrl}`,
    ].join('\n');
    await navigator.clipboard.writeText(text);
    setAllCopied(true);
    setTimeout(() => setAllCopied(false), 1600);
  };

  if (created) {
    return (
      <Modal
        open={open}
        onClose={close}
        title={t('admin.users.modal.successTitle')}
        subtitle={t('admin.users.modal.successText')}
      >
        <div className="space-y-3">
          <CopyRow label={t('admin.users.modal.fullName')} value={created.fullName} />
          <CopyRow label={t('admin.users.modal.email')} value={created.email} />
          <CopyRow label={t('admin.users.modal.password')} value={created.password} />
          <CopyRow label={t('admin.users.modal.loginUrl')} value={loginUrl} />
        </div>
        <div className="mt-7 grid gap-3 sm:grid-cols-3">
          <button type="button" onClick={copyAll} className="btn btn-gold">
            {allCopied ? t('admin.users.modal.copied') : t('admin.users.modal.copyAll')}
          </button>
          <button type="button" onClick={reset} className="btn btn-outline">
            {t('admin.users.modal.createAnother')}
          </button>
          <button type="button" onClick={close} className="btn btn-primary">
            {t('admin.users.modal.done')}
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onClose={close}
      dismissible={!loading}
      title={t('admin.users.modal.title')}
      subtitle={t('admin.users.modal.subtitle')}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Alert>{submitError}</Alert>
        <TextField
          label={t('admin.users.modal.fullName')}
          autoComplete="off"
          placeholder={t('auth.placeholders.fullName')}
          value={form.fullName}
          onChange={update('fullName')}
          error={tError(t, errors.fullName)}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label={t('admin.users.modal.email')}
            type="email"
            autoComplete="off"
            placeholder={t('auth.placeholders.email')}
            value={form.email}
            onChange={update('email')}
            error={tError(t, errors.email)}
          />
          <TextField
            label={t('admin.users.modal.phone')}
            type="tel"
            autoComplete="off"
            placeholder={t('admin.users.modal.phonePlaceholder')}
            value={form.phone}
            onChange={update('phone')}
            error={tError(t, errors.phone)}
          />
        </div>
        <div>
          <div className="flex items-end gap-2">
            <TextField
              className="flex-1"
              label={t('admin.users.modal.password')}
              autoComplete="new-password"
              placeholder={t('auth.placeholders.password')}
              value={form.password}
              onChange={update('password')}
              error={tError(t, errors.password)}
              spellCheck={false}
              style={{ fontFamily: 'ui-monospace, monospace' }}
            />
            <button
              type="button"
              onClick={handleGenerate}
              className={`btn btn-outline shrink-0 px-4 py-3 ${errors.password ? 'mb-[1.65rem]' : ''}`}
            >
              {t('admin.users.modal.generate')}
            </button>
          </div>
          <p className="mt-2 text-xs text-muted">{t('admin.users.modal.passwordHint')}</p>
        </div>
        <div className="grid gap-3 pt-2 sm:grid-cols-2">
          <button type="button" onClick={close} disabled={loading} className="btn btn-outline order-2 sm:order-1">
            {t('admin.users.modal.cancel')}
          </button>
          <SubmitButton loading={loading} className="order-1 sm:order-2">
            {t('admin.users.modal.submit')}
          </SubmitButton>
        </div>
      </form>
    </Modal>
  );
}
