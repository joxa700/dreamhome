import { useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { StarInput, Stars } from './Stars';
import { ConfirmModal, LoadError } from '../dashboard/DashboardUI';
import { Alert } from '../ui/FormControls';
import { PencilIcon, TrashIcon } from '../ui/Icons';
import Spinner from '../ui/Spinner';
import { useToast } from '../ui/Toast';
import { useAuth } from '../../context/AuthContext';
import { isMissingSchema } from '../../lib/dbErrors';
import { deleteReview, fetchMyReview, fetchReviews, REVIEW_MAX, saveReview } from '../../lib/reviews';
import { formatDate } from '../../utils/format';

/**
 * Reviews of one product: the average, the user's own review (written,
 * edited and deleted here) and everybody else's. `onChanged` reloads the
 * average, which belongs to the page.
 */
export default function Reviews({ productId, rating, onChanged }) {
  const { t } = useTranslation();
  const { user, role } = useAuth();
  const toast = useToast();
  const { hash } = useLocation();
  const section = useRef(null);
  const userId = user.id;
  const [state, setState] = useState({ status: 'loading', mine: null, reviews: [], total: 0 });
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(null); // the review being deleted
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading', mine: null, reviews: [], total: 0 });
    setEditing(false);
    Promise.all([fetchMyReview(productId, userId), fetchReviews(productId, userId)])
      .then(([mine, page]) => alive && setState({ status: 'ready', mine, ...page }))
      .catch((err) => alive && setState({ status: isMissingSchema(err) ? 'missing' : 'error', mine: null, reviews: [], total: 0 }));
    return () => {
      alive = false;
    };
  }, [productId, userId, attempt]);

  // A link to …#reviews: the section appears only after the product has loaded.
  const { status, mine, reviews, total } = state;
  useEffect(() => {
    if (status === 'ready' && hash === '#reviews') section.current?.scrollIntoView();
  }, [status, hash]);

  // Migration 014 has not been run: visitors see no section, the admin sees why.
  if (status === 'missing') return role === 'admin' ? <Alert type="info">{t('reviews.missing')}</Alert> : null;

  const loadMore = async () => {
    setBusy(true);
    try {
      const page = await fetchReviews(productId, userId, reviews.length);
      setState((s) => {
        const known = new Set(s.reviews.map((r) => r.id));
        return { ...s, reviews: [...s.reviews, ...page.reviews.filter((r) => !known.has(r.id))], total: page.total };
      });
    } catch {
      toast.show(t('reviews.errors.load'));
    } finally {
      setBusy(false);
    }
  };

  const onSaved = (review) => {
    toast.show(t(mine ? 'reviews.toast.updated' : 'reviews.toast.added'));
    setState((s) => ({ ...s, mine: review }));
    setEditing(false);
    onChanged?.();
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteReview(removing.id);
      setState((s) =>
        removing.id === s.mine?.id
          ? { ...s, mine: null }
          : { ...s, reviews: s.reviews.filter((r) => r.id !== removing.id), total: s.total - 1 }
      );
      setEditing(false);
      toast.show(t('reviews.toast.deleted'));
      onChanged?.();
    } catch {
      toast.show(t('reviews.errors.delete'));
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  };

  return (
    <section ref={section} id="reviews" className="scroll-mt-28">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="text-2xl sm:text-3xl">{t('reviews.title')}</h2>
        {rating?.reviews > 0 && (
          <p className="flex items-center gap-2 text-sm text-ink-soft">
            <Stars value={rating.average} />
            <span className="font-medium text-ink tabular-nums">{rating.average.toFixed(1)}</span>
            <span>· {t('reviews.count', { count: rating.reviews })}</span>
          </p>
        )}
      </div>

      {status === 'loading' ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : status === 'error' ? (
        <div className="mt-6">
          <LoadError onRetry={() => setAttempt((n) => n + 1)} />
        </div>
      ) : (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {mine && !editing ? (
            <Review review={mine} own onEdit={() => setEditing(true)} onDelete={() => setRemoving(mine)} />
          ) : (
            <ReviewForm
              key={mine?.id ?? 'new'}
              review={mine}
              productId={productId}
              userId={userId}
              onSaved={onSaved}
              onCancel={mine ? () => setEditing(false) : null}
            />
          )}
          <div className="space-y-4">
            {reviews.map((r) => (
              <Review key={r.id} review={r} onDelete={role === 'admin' ? () => setRemoving(r) : null} />
            ))}
            {reviews.length === 0 && (
              <p className="rounded-[1.25rem] border border-dashed border-beige-dark px-6 py-10 text-center text-sm text-muted">
                {t(mine ? 'reviews.onlyYours' : 'reviews.empty')}
              </p>
            )}
            {reviews.length < total && (
              <button type="button" onClick={loadMore} disabled={busy} className="btn btn-outline w-full">
                {t('reviews.more', { count: total - reviews.length })}
              </button>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        title={t('reviews.delete.title')}
        text={t(removing && removing.id === mine?.id ? 'reviews.delete.own' : 'reviews.delete.other')}
        confirmLabel={t('reviews.delete.confirm')}
        danger
        busy={busy}
      />
    </section>
  );
}

function Review({ review, own = false, onEdit, onDelete }) {
  const { t, i18n } = useTranslation();
  const edited = new Date(review.updated_at) - new Date(review.created_at) > 60_000;
  const name = review.author_name || t('reviews.anonymous');
  return (
    <article className={`card-lux p-5 sm:p-6 ${own ? 'border-gold/60' : ''}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-beige font-serif text-ink" aria-hidden>
          {[...name][0].toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">
            {name}
            {own && <span className="font-normal text-gold-dark"> · {t('reviews.yours')}</span>}
          </p>
          <p className="text-xs text-muted">
            {formatDate(review.created_at, i18n.resolvedLanguage)}
            {edited && ` · ${t('reviews.edited')}`}
          </p>
        </div>
        <span className="mt-1">
          <Stars value={review.rating} />
          <span className="sr-only">{t('reviews.stars', { count: review.rating })}</span>
        </span>
      </div>
      {review.comment && <p className="mt-4 text-sm leading-relaxed break-words whitespace-pre-line text-ink-soft">{review.comment}</p>}
      {(onEdit || onDelete) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {onEdit && (
            <button type="button" onClick={onEdit} className="btn btn-outline px-4 py-2 text-xs">
              <PencilIcon className="h-4 w-4" />
              {t('reviews.edit')}
            </button>
          )}
          {onDelete && (
            <button type="button" onClick={onDelete} className="btn btn-ghost px-4 py-2 text-xs text-[#b4483c]">
              <TrashIcon className="h-4 w-4" />
              {t('reviews.delete.confirm')}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function ReviewForm({ review, productId, userId, onSaved, onCancel }) {
  const { t } = useTranslation();
  const id = useId();
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [comment, setComment] = useState(review?.comment ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!rating) {
      setError('reviews.errors.rating');
      return;
    }
    setError('');
    setBusy(true);
    try {
      onSaved(await saveReview({ productId, userId, rating, comment, exists: Boolean(review) }));
    } catch {
      setError('reviews.errors.save');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card-lux space-y-4 p-5 sm:p-6">
      <h3 className="text-lg">{t(review ? 'reviews.editTitle' : 'reviews.write')}</h3>
      <StarInput
        value={rating}
        disabled={busy}
        onChange={(n) => {
          setRating(n);
          setError('');
        }}
      />
      <div>
        <label htmlFor={id} className="mb-2 flex justify-between text-sm font-medium text-ink-soft">
          {t('reviews.comment')}
          <span className="text-xs font-normal text-muted tabular-nums">
            {comment.length}/{REVIEW_MAX}
          </span>
        </label>
        <textarea
          id={id}
          rows={4}
          maxLength={REVIEW_MAX}
          value={comment}
          disabled={busy}
          onChange={(e) => setComment(e.target.value)}
          placeholder={t('reviews.placeholder')}
          className="input-lux resize-y"
        />
      </div>
      <Alert>{error && t(error)}</Alert>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="btn btn-primary">
          {t(review ? 'reviews.save' : 'reviews.submit')}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={busy} className="btn btn-ghost">
            {t('common.cancel')}
          </button>
        )}
      </div>
      {!review && <p className="text-xs leading-relaxed text-muted">{t('reviews.nameHint')}</p>}
    </form>
  );
}
