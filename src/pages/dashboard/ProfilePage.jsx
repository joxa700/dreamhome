import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Page from '../../components/Page';
import { PageHeader } from '../../components/dashboard/DashboardUI';
import { SubmitButton, TextField } from '../../components/ui/FormControls';
import { CameraIcon } from '../../components/ui/Icons';
import { initials } from '../../components/layout/UserMenu';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { removeAvatarFile, updateProfile, uploadAvatar } from '../../lib/listings';
import { compactErrors, tError, validateFullName } from '../../utils/validation';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_INPUT_MB = 15;

export default function ProfilePage({ role }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { user, profile, refreshProfile } = useAuth();
  const fileRef = useRef(null);

  const [form, setForm] = useState({ full_name: profile?.full_name ?? '', phone: profile?.phone ?? '' });
  const [errors, setErrors] = useState({});
  const [avatar, setAvatar] = useState({ file: null, preview: profile?.avatar_url ?? null, removed: false });
  const [saving, setSaving] = useState(false);

  useEffect(() => () => avatar.file && URL.revokeObjectURL(avatar.preview), [avatar]);

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: null }));
  };

  const pickFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ACCEPT.includes(file.type)) return toast.show(t('profile.errors.type'));
    if (file.size > MAX_INPUT_MB * 1024 * 1024) return toast.show(t('profile.errors.size', { mb: MAX_INPUT_MB }));
    setAvatar({ file, preview: URL.createObjectURL(file), removed: false });
  };

  const removeAvatar = () => setAvatar({ file: null, preview: null, removed: true });

  const submit = async (e) => {
    e.preventDefault();
    const phone = form.phone.trim();
    const found = compactErrors({
      full_name: validateFullName(form.full_name),
      phone: phone && !/^\+?[0-9\s\-()]{7,20}$/.test(phone) ? 'validation.phone' : null,
    });
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    const previous = profile?.avatar_url ?? null;
    try {
      let avatar_url;
      if (avatar.file) avatar_url = await uploadAvatar(user.id, avatar.file);
      else if (avatar.removed) avatar_url = null;

      await updateProfile(user.id, { ...form, avatar_url });
      if (avatar_url !== undefined && previous && previous !== avatar_url) {
        removeAvatarFile(previous).catch(() => {});
      }
      const fresh = await refreshProfile();
      setAvatar({ file: null, preview: fresh?.avatar_url ?? null, removed: false });
      toast.show(t('profile.saved'));
    } catch {
      toast.show(t('profile.errors.save'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page className="space-y-8">
      <PageHeader eyebrow={t(`roles.${role}`)} title={t('profile.title')} subtitle={t('profile.subtitle')} />

      <form onSubmit={submit} noValidate className="card-lux grid gap-10 p-6 sm:p-8 lg:grid-cols-[14rem_1fr]">
        <div className="flex flex-col items-center gap-4 text-center lg:items-start lg:text-left">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="group relative h-32 w-32 overflow-hidden rounded-full bg-beige"
            aria-label={t('profile.avatar.upload')}
          >
            {avatar.preview ? (
              <img src={avatar.preview} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
            ) : (
              <span className="flex h-full w-full items-center justify-center font-serif text-3xl text-ink">
                {initials(form.full_name, user?.email)}
              </span>
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <CameraIcon className="h-7 w-7" />
            </span>
          </button>
          <input ref={fileRef} type="file" accept={ACCEPT.join(',')} onChange={pickFile} className="sr-only" tabIndex={-1} />
          <div className="flex flex-wrap justify-center gap-2 lg:justify-start">
            <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-outline px-4 py-2 text-xs">
              {t('profile.avatar.upload')}
            </button>
            {avatar.preview && (
              <button type="button" onClick={removeAvatar} className="btn btn-ghost px-4 py-2 text-xs text-[#a2473c]">
                {t('profile.avatar.remove')}
              </button>
            )}
          </div>
          <p className="text-xs text-muted">{t('profile.avatar.hint')}</p>
        </div>

        <div className="space-y-5">
          <TextField
            label={t('auth.fields.fullName')}
            autoComplete="name"
            value={form.full_name}
            onChange={update('full_name')}
            error={tError(t, errors.full_name)}
          />
          <TextField
            label={t('profile.phone')}
            type="tel"
            autoComplete="tel"
            placeholder="+998 90 123 45 67"
            value={form.phone}
            onChange={update('phone')}
            error={tError(t, errors.phone)}
          />
          <div>
            <p className="mb-2 block text-sm font-medium text-ink-soft">{t('auth.fields.email')}</p>
            <p className="rounded-xl border border-beige bg-ivory px-4 py-3 text-[0.95rem] text-ink-soft">{user?.email}</p>
          </div>
          <div className="pt-2 sm:max-w-xs">
            <SubmitButton loading={saving}>{t('profile.save')}</SubmitButton>
          </div>
        </div>
      </form>
    </Page>
  );
}
