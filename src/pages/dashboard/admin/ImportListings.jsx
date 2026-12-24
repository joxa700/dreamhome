import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Page from '../../../components/Page';
import { ConfirmModal, FilterTabs, PageHeader } from '../../../components/dashboard/DashboardUI';
import { Alert, Toggle } from '../../../components/ui/FormControls';
import { ChevronLeftIcon, ReceiptIcon, UploadIcon } from '../../../components/ui/Icons';
import { useToast } from '../../../components/ui/Toast';
import { useAuth } from '../../../context/AuthContext';
import {
  checkRows,
  columnLabel,
  downloadTemplate,
  fetchExisting,
  ImportFileError,
  insertRows,
  MAX_FILE_MB,
  MAX_ROWS,
  optionLabels,
  readRows,
} from '../../../lib/listingImport';
import { notifyPendingChange } from '../../../lib/listings';
import { formatArea, formatPrice, placeLabel } from '../../../utils/format';

/** ok · duplicate (ok, but looks like another listing) · error · example */
const kindOf = (row) => (row.status === 'ok' && row.duplicate ? 'duplicate' : row.status);

const KIND_STYLES = {
  ok: 'bg-[#e9f1ea] text-[#3f6b4a]',
  duplicate: 'bg-[#f6efe0] text-[#7a5f2b]',
  error: 'bg-[#fbecea] text-[#9a3f34]',
  example: 'bg-[#ecebe8] text-ink-soft',
};

function KindBadge({ kind }) {
  const { t } = useTranslation();
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${KIND_STYLES[kind]}`}>
      {t(`listingImport.kinds.${kind}`)}
    </span>
  );
}

function issueText(t, issue) {
  const params = { value: issue.value };
  if (issue.key === 'listingImport.issues.option') params.allowed = optionLabels(t, issue.field);
  return `${columnLabel(t, issue.field)}: ${t(issue.key, params)}`;
}

function RowNotes({ row }) {
  const { t } = useTranslation();
  const notes = row.issues.map((issue) => issueText(t, issue));
  if (row.status === 'example') notes.push(t('listingImport.exampleRow'));
  if (row.duplicate)
    notes.push(
      row.duplicate.row
        ? t('listingImport.duplicateRow', { n: row.duplicate.row })
        : t('listingImport.duplicateListing', { title: row.duplicate.title })
    );
  if (row.unknownCity) notes.push(t('listingImport.unknownCity', { city: row.form.city }));
  if (!notes.length) return null;
  return (
    <ul className={`mt-2 space-y-1 text-sm break-words ${row.status === 'error' ? 'text-[#9a3f34]' : 'text-ink-soft'}`}>
      {notes.map((note) => (
        <li key={note}>{note}</li>
      ))}
    </ul>
  );
}

function RowItem({ row }) {
  const { t } = useTranslation();
  const { form, issues } = row;
  const fine = (field) => form[field] !== '' && !issues.some((i) => i.field === field);
  const facts = [
    fine('price') && formatPrice(form.price, form.listing_type, t),
    fine('listing_type') && t(`property.listing.${form.listing_type}`),
    fine('property_type') && t(`property.types.${form.property_type}`),
    placeLabel(form),
    fine('bedrooms') && t('property.rooms', { count: Number(form.bedrooms) }),
    fine('area_m2') && t('property.area', { value: formatArea(form.area_m2) }),
  ].filter(Boolean);
  return (
    <li className="flex gap-4 px-4 py-4 sm:px-6">
      <span className="w-9 shrink-0 pt-0.5 text-right text-sm text-muted tabular-nums">{row.n}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between sm:gap-4">
          <p className="min-w-0 font-medium break-words">{form.title || '—'}</p>
          <KindBadge kind={kindOf(row)} />
        </div>
        {facts.length > 0 && <p className="mt-1 text-sm break-words text-ink-soft">{facts.join(' · ')}</p>}
        <RowNotes row={row} />
      </div>
    </li>
  );
}

function FileError({ error }) {
  const { t } = useTranslation();
  const { missing, ...params } = error.params;
  if (missing) params.list = missing.map((key) => columnLabel(t, key)).join(', ');
  return <Alert>{t(`listingImport.fileErrors.${error.code}`, params)}</Alert>;
}

export default function ImportListings() {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useAuth();
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(null); // 'template' | 'file' | 'insert'
  const [fileError, setFileError] = useState(null);
  const [result, setResult] = useState(null); // { name, rows, ignored }
  const [added, setAdded] = useState(0);
  const [tab, setTab] = useState('all');
  const [withDuplicates, setWithDuplicates] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const rows = useMemo(() => result?.rows ?? [], [result]);
  const counts = useMemo(() => {
    const c = { all: rows.length, ok: 0, duplicate: 0, error: 0, example: 0 };
    rows.forEach((row) => (c[kindOf(row)] += 1));
    return c;
  }, [rows]);
  const toAdd = rows.filter((row) => row.status === 'ok' && (withDuplicates || !row.duplicate));
  const visible = tab === 'all' ? rows : rows.filter((row) => kindOf(row) === tab);

  const template = async () => {
    setBusy('template');
    try {
      await downloadTemplate(t);
    } catch {
      toast.show(t('listingImport.templateError'));
    } finally {
      setBusy(null);
    }
  };

  const openFile = async (file) => {
    if (!file || busy) return;
    setBusy('file');
    setFileError(null);
    setResult(null);
    setAdded(0);
    setTab('all');
    setWithDuplicates(false);
    try {
      const cells = await readRows(file);
      setResult({ name: file.name, ...checkRows(cells, await fetchExisting()) });
    } catch (err) {
      setFileError(err instanceof ImportFileError ? err : new ImportFileError('load'));
    } finally {
      setBusy(null);
    }
  };

  const insert = async () => {
    setBusy('insert');
    try {
      const { placeLost } = await insertRows(toAdd, user.id);
      const done = new Set(toAdd.map((row) => row.id));
      setAdded(done.size);
      // What was not added stays on screen, so it can be fixed in the file.
      setResult((r) => ({ ...r, rows: r.rows.filter((row) => !done.has(row.id)) }));
      setTab('all');
      notifyPendingChange();
      toast.show(t('listingImport.added', { count: done.size }));
      if (placeLost) toast.show(t('map.placeLost'), { duration: 8000 });
    } catch {
      toast.show(t('listingImport.insertError'));
    } finally {
      setConfirming(false);
      setBusy(null);
    }
  };

  return (
    <Page className="space-y-7">
      <Link to="/admin/properties" className="inline-flex items-center gap-1.5 text-sm text-ink-soft transition-colors hover:text-ink">
        <ChevronLeftIcon className="h-4 w-4" />
        {t('admin.properties.title')}
      </Link>
      <PageHeader
        title={t('listingImport.title')}
        subtitle={t('listingImport.subtitle', { max: MAX_ROWS })}
        action={
          <button type="button" onClick={template} disabled={Boolean(busy)} className="btn btn-outline">
            <ReceiptIcon className="h-4 w-4" />
            {busy === 'template' ? t('common.loading') : t('listingImport.template')}
          </button>
        }
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          openFile(e.dataTransfer.files?.[0]);
        }}
        className={`flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-10 text-center transition-colors duration-300 ${
          over ? 'border-gold bg-[#f6efe0]' : 'border-beige-dark bg-surface'
        }`}
      >
        <p className="max-w-full font-medium break-words">{result?.name ?? t('listingImport.drop')}</p>
        <p className="max-w-md text-sm text-ink-soft">{t('listingImport.dropHint', { mb: MAX_FILE_MB })}</p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={Boolean(busy)}
          className={`btn mt-1 ${result ? 'btn-outline' : 'btn-primary'}`}
        >
          <UploadIcon className="h-4 w-4" />
          {busy === 'file' ? t('listingImport.checking') : t(result ? 'listingImport.chooseAnother' : 'listingImport.choose')}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          tabIndex={-1}
          aria-label={t('listingImport.choose')}
          onChange={(e) => {
            openFile(e.target.files?.[0]);
            e.target.value = ''; // the same file can be picked again after a fix
          }}
        />
      </div>

      {fileError && <FileError error={fileError} />}

      {added > 0 && (
        <div role="status" className="card-lux flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="font-medium">{t('listingImport.added', { count: added })}</p>
            <p className="mt-1 text-sm text-ink-soft">{t('listingImport.addedHint')}</p>
          </div>
          <Link to="/admin/properties?tab=pending" className="btn btn-primary shrink-0">
            {t('listingImport.goToPending')}
          </Link>
        </div>
      )}

      {rows.length > 0 && (
        <section className="space-y-5">
          <div>
            <h2 className="text-2xl">{t(added ? 'listingImport.leftTitle' : 'listingImport.previewTitle')}</h2>
            {result.ignored.length > 0 && (
              <p className="mt-2 text-sm break-words text-ink-soft">
                {t('listingImport.ignored', { list: result.ignored.join(', ') })}
              </p>
            )}
          </div>
          <FilterTabs
            label={t('listingImport.previewTitle')}
            value={tab}
            onChange={setTab}
            tabs={['all', 'ok', 'duplicate', 'error', 'example']
              .filter((key) => key === 'all' || counts[key])
              .map((key) => ({ key, text: t(`listingImport.kinds.${key}`), count: counts[key] }))}
          />

          {!added && (
            <div className="card-lux flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-3">
                {counts.duplicate > 0 && (
                  <Toggle checked={withDuplicates} onChange={setWithDuplicates} disabled={Boolean(busy)}>
                    {t('listingImport.withDuplicates', { count: counts.duplicate })}
                  </Toggle>
                )}
                <p className="text-sm text-ink-soft">{t('listingImport.onlyValid')}</p>
              </div>
              <button
                type="button"
                onClick={() => setConfirming(true)}
                disabled={!toAdd.length || Boolean(busy)}
                className="btn btn-gold shrink-0"
              >
                {t('listingImport.add', { count: toAdd.length })}
              </button>
            </div>
          )}

          <ul className="card-lux divide-y divide-beige overflow-hidden">
            {visible.map((row) => (
              <RowItem key={row.id} row={row} />
            ))}
          </ul>
        </section>
      )}

      <ConfirmModal
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={insert}
        busy={busy === 'insert'}
        title={t('listingImport.confirmTitle', { count: toAdd.length })}
        text={t('listingImport.confirmText')}
        confirmLabel={t('listingImport.add', { count: toAdd.length })}
      />
    </Page>
  );
}
