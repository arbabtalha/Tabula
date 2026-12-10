import { useMemo, useRef, useState, useEffect } from 'react';
import { useStore } from '../../app/store';
import { useI18n } from '../../i18n/provider';
import { EmptyState } from '../../components/ui';
import { IconTable } from '../../components/Icon';

const ROW_HEIGHT = 36;
const OVERSCAN = 8;

/**
 * Virtualized data table: only the visible row window is rendered, so large
 * files stay smooth on low-memory devices (ux-guidelines rule 20).
 */
export function DataPreview() {
  const { state } = useStore();
  const { t } = useI18n();
  const dataset = state.dataset;
  const [query, setQuery] = useState('');
  const [missingOnly, setMissingOnly] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(480);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setViewportHeight(el.clientHeight));
    ro.observe(el);
    setViewportHeight(el.clientHeight);
    return () => ro.disconnect();
  }, []);

  const rowFilter = useMemo(() => {
    if (!dataset) return [] as number[];
    const q = query.trim().toLocaleLowerCase();
    const out: number[] = [];
    for (let r = 0; r < dataset.rowCount; r++) {
      if (missingOnly) {
        const hasMissing = dataset.columns.some((c) => (c.values[r] ?? '') === '');
        if (!hasMissing) continue;
      }
      if (q !== '') {
        const hit = dataset.columns.some((c) => (c.values[r] ?? '').toLocaleLowerCase().includes(q));
        if (!hit) continue;
      }
      out.push(r);
    }
    return out;
  }, [dataset, query, missingOnly]);

  if (!dataset) {
    return (
      <EmptyState icon={<IconTable size={48} />} title={t('preview.title')}>
        <p>{t('welcome.step1')}</p>
      </EmptyState>
    );
  }

  const total = rowFilter.length;
  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const end = Math.min(total, Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + OVERSCAN);
  const visible = rowFilter.slice(start, end);

  return (
    <>
      <h1>{t('preview.title')}</h1>
      <div className="panel">
        <div className="panel-title">
          <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', flexWrap: 'wrap' }}>
            <label htmlFor="preview-search" className="visually-hidden">
              {t('preview.search')}
            </label>
            <input
              id="preview-search"
              type="search"
              placeholder={t('preview.search')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ width: 'auto', minInlineSize: 220 }}
            />
            <div className="check-row" style={{ marginBottom: 0 }}>
              <input
                id="missing-only"
                type="checkbox"
                checked={missingOnly}
                onChange={(e) => setMissingOnly(e.target.checked)}
              />
              <label htmlFor="missing-only">{t('preview.showMissingOnly')}</label>
            </div>
          </div>
          <span className="hint">
            {t('preview.rowsShown', {
              from: total === 0 ? 0 : start + 1,
              to: end,
              total,
            })}
          </span>
        </div>

        {total === 0 ? (
          <EmptyState icon={<IconTable size={40} />} title={t('preview.noMatches')} />
        ) : (
          <div className="table-wrap" ref={wrapRef} onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}>
            <table className="data-table" aria-label={t('a11y.dataTable')} aria-rowcount={total + 1}>
              <thead>
                <tr>
                  <th className="row-num" scope="col">
                    {t('preview.rowNumber')}
                  </th>
                  {dataset.columns.map((col) => (
                    <th key={col.name} scope="col">
                      {col.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {start > 0 ? (
                  <tr aria-hidden="true" style={{ height: start * ROW_HEIGHT }}>
                    <td colSpan={dataset.columns.length + 1} style={{ padding: 0, border: 'none' }} />
                  </tr>
                ) : null}
                {visible.map((rowIndex, i) => (
                  <tr key={rowIndex} aria-rowindex={start + i + 2}>
                    <td className="row-num">{rowIndex + 1}</td>
                    {dataset.columns.map((col) => {
                      const v = col.values[rowIndex] ?? '';
                      return (
                        <td key={col.name} className={v === '' ? 'missing' : undefined} title={v}>
                          {v === '' ? t('preview.emptyCell') : v}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {end < total ? (
                  <tr aria-hidden="true" style={{ height: (total - end) * ROW_HEIGHT }}>
                    <td colSpan={dataset.columns.length + 1} style={{ padding: 0, border: 'none' }} />
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
