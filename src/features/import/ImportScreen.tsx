import { useCallback, useRef, useState } from 'react';
import { useStore } from '../../app/store';
import { useI18n } from '../../i18n/provider';
import { Button, Field } from '../../components/ui';
import { IconUpload, IconFileText, IconShield } from '../../components/Icon';
import { parseCsvBytes } from '../../lib/csv';
import { SAMPLE_CSV } from '../../lib/sample';
import type { ParseWarning } from '../../types';

const WARN_LIMIT_BYTES = 25 * 1024 * 1024;
const HARD_LIMIT_BYTES = 128 * 1024 * 1024;

/** Deterministic sample CSV with realistic messiness — clearly labeled sample data. */
function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function ImportScreen() {
  const { loadDataset, toast, state } = useStore();
  const { t } = useI18n();
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [errorParams, setErrorParams] = useState<Record<string, string | number>>({});
  const [preview, setPreview] = useState<{ name: string; size: number; rows: number; cols: number; warnings: ParseWarning[] } | null>(null);
  const [hasHeader, setHasHeader] = useState(true);
  const [delimiter, setDelimiter] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const pendingFile = useRef<File | null>(null);

  const doParse = useCallback(
    async (file: File, opts: { hasHeader: boolean; delimiter: string }) => {
      setBusy(true);
      setErrorKey(null);
      try {
        if (file.size > HARD_LIMIT_BYTES) {
          setErrorKey('error.fileTooLarge');
          setErrorParams({ limit: 128 });
          setPreview(null);
          return;
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        const result = parseCsvBytes(
          bytes,
          {
            hasHeader: opts.hasHeader,
            ...(opts.delimiter ? { delimiter: opts.delimiter } : {}),
            previewOnly: true,
            previewRows: 20,
          },
          { fileName: file.name, fileSize: file.size },
        );
        const full = result.dataset.rowCount;
        setPreview({
          name: file.name,
          size: file.size,
          rows: full,
          cols: result.dataset.columns.length,
          warnings: result.warnings,
        });
        pendingFile.current = file;
      } catch {
        setErrorKey('error.parseFailed');
        setPreview(null);
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const confirmImport = useCallback(async () => {
    const file = pendingFile.current;
    if (!file) return;
    setBusy(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const result = parseCsvBytes(
        bytes,
        {
          hasHeader,
          ...(delimiter ? { delimiter } : {}),
        },
        { fileName: file.name, fileSize: file.size },
      );
      if (result.dataset.rowCount === 0 && result.dataset.columns.length === 0) {
        setErrorKey('error.parseFailed');
        return;
      }
      await loadDataset(
        result.dataset,
        result.warnings.map((w) => t(`warn.${w.code}`, { count: w.count ?? 0, value: w.detail ?? '' })),
      );
      toast('import.imported', 'info', {
        rows: result.dataset.rowCount,
        columns: result.dataset.columns.length,
      });
    } catch {
      setErrorKey('error.parseFailed');
    } finally {
      setBusy(false);
    }
  }, [hasHeader, delimiter, loadDataset, toast, t]);

  const onFiles = useCallback(
    (files: FileList | null) => {
      const file = files?.[0];
      if (!file) return;
      void doParse(file, { hasHeader, delimiter });
    },
    [doParse, hasHeader, delimiter],
  );

  const loadSample = useCallback(() => {
    const file = new File([SAMPLE_CSV], 'tabula-sample.csv', { type: 'text/csv' });
    void doParse(file, { hasHeader: true, delimiter: ',' });
  }, [doParse]);

  return (
    <>
      <h1>{t('import.title')}</h1>
      {state.dataset ? (
        <p>
          {t('import.fileInfo', {
            name: state.dataset.meta.fileName,
            size: formatBytes(state.dataset.meta.fileSize),
          })}
        </p>
      ) : null}

      <div
        className={`dropzone${dragOver ? ' drag-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          onFiles(e.dataTransfer.files);
        }}
      >
        <IconUpload size={40} />
        <p>{t('import.dropzone')}</p>
        <Button
          variant="primary"
          icon={<IconFileText />}
          onClick={() => fileInput.current?.click()}
          disabled={busy}
        >
          {t('import.browse')}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,text/csv,text/plain"
          className="visually-hidden"
          aria-label={t('import.browse')}
          onChange={(e) => onFiles(e.target.files)}
        />
        <Button variant="ghost" size="sm" onClick={loadSample} disabled={busy}>
          {t('welcome.loadSample')}
        </Button>
      </div>

      <p>
        <IconShield /> {t('welcome.privacyNote')}
      </p>

      {errorKey ? (
        <p role="alert" style={{ color: 'var(--color-error)' }}>
          {t(errorKey, errorParams)}
        </p>
      ) : null}

      {preview ? (
        <div className="panel">
          <div className="panel-title">
            <h2>{t('import.preview')}</h2>
            <Button variant="primary" onClick={() => void confirmImport()} disabled={busy}>
              {busy ? t('import.parsing') : t('import.confirm')}
            </Button>
          </div>
          <p>
            {t('import.fileInfo', { name: preview.name, size: formatBytes(preview.size) })},{' '}
            {t('import.rowCount', { count: preview.rows })}, {t('import.columnCount', { count: preview.cols })}
          </p>
          {preview.size > WARN_LIMIT_BYTES ? (
            <p role="status" style={{ color: 'var(--color-warning)' }}>
              {t('warn.large-file')}
            </p>
          ) : null}

          <div className="tool-grid">
            <div>
              <h3>{t('import.options')}</h3>
              <div className="check-row">
                <input
                  id="opt-header"
                  type="checkbox"
                  checked={hasHeader}
                  onChange={(e) => {
                    setHasHeader(e.target.checked);
                    const f = pendingFile.current;
                    if (f) void doParse(f, { hasHeader: e.target.checked, delimiter });
                  }}
                />
                <label htmlFor="opt-header">
                  {t('import.hasHeader')}
                  <br />
                  <span className="hint">{t('import.hasHeaderHelp')}</span>
                </label>
              </div>
              <Field label={t('import.delimiter')} htmlFor="opt-delim">
                <select
                  id="opt-delim"
                  value={delimiter}
                  onChange={(e) => {
                    setDelimiter(e.target.value);
                    const f = pendingFile.current;
                    if (f) void doParse(f, { hasHeader, delimiter: e.target.value });
                  }}
                >
                  <option value="">{t('import.delimiterAuto', { value: ',' })}</option>
                  <option value=",">,</option>
                  <option value=";">;</option>
                  <option value={'\t'}>Tab</option>
                  <option value="|">|</option>
                </select>
              </Field>
            </div>
            <div>
              <h3>{t('import.warnings')}</h3>
              {preview.warnings.length === 0 ? (
                <p>{t('quality.noFindings')}</p>
              ) : (
                <ul>
                  {preview.warnings.map((w, i) => (
                    <li key={i}>{t(`warn.${w.code}`, { count: w.count ?? 0, value: w.detail ?? '' })}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
