import React, { useState } from 'react';
import { useStore } from '../../app/store';
import { useI18n } from '../../i18n/provider';
import { EmptyState, StatTile } from '../../components/ui';
import { IconActivity, IconAlert, IconCheckCircle, IconInfo } from '../../components/Icon';
import type { FindingSeverity, QualityFinding } from '../../types';

const SEVERITY_ICON: Record<FindingSeverity, React.ReactNode> = {
  confirmed: <IconAlert />,
  possible: <IconAlert />,
  info: <IconInfo />,
};

const SEVERITY_BADGE: Record<FindingSeverity, string> = {
  confirmed: 'badge-error',
  possible: 'badge-warning',
  info: 'badge-info',
};

export function QualityScreen() {
  const { state } = useStore();
  const { t, fmtNumber, fmtDate } = useI18n();
  const [tab, setTab] = useState<'overview' | 'findings' | 'columns'>('overview');
  const report = state.quality;

  if (!report) {
    return (
      <EmptyState icon={<IconActivity size={48} />} title={t('quality.title')}>
        <p>{t('welcome.step2')}</p>
      </EmptyState>
    );
  }

  const grouped: Record<FindingSeverity, QualityFinding[]> = {
    confirmed: report.findings.filter((f) => f.severity === 'confirmed'),
    possible: report.findings.filter((f) => f.severity === 'possible'),
    info: report.findings.filter((f) => f.severity === 'info'),
  };

  return (
    <>
      <h1>{t('quality.title')}</h1>

      <div className="tab-strip" role="tablist" aria-label={t('quality.title')}>
        {(['overview', 'findings', 'columns'] as const).map((id) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {t(id === 'overview' ? 'quality.overview' : id === 'findings' ? 'quality.findings' : 'quality.columnProfile')}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <>
          <div className="stat-grid">
            <StatTile label={t('quality.rows')} value={fmtNumber(report.rowCount)} />
            <StatTile label={t('quality.columns')} value={fmtNumber(report.columnCount)} />
            <StatTile label={t('quality.emptyCells')} value={fmtNumber(report.emptyCells)} tone={report.emptyCells ? 'warning' : 'success'} />
            <StatTile label={t('quality.emptyRowsLabel')} value={fmtNumber(report.emptyRows)} tone={report.emptyRows ? 'warning' : 'success'} />
            <StatTile label={t('quality.duplicateRowsLabel')} value={fmtNumber(report.duplicateRows)} tone={report.duplicateRows ? 'warning' : 'success'} />
            <StatTile label={t('quality.whitespaceIssues')} value={fmtNumber(report.whitespaceIssues)} tone={report.whitespaceIssues ? 'warning' : 'success'} />
          </div>
          <p className="hint">{t('quality.generatedAt', { time: fmtDate(report.generatedAt) })}</p>
          {report.findings.length === 0 ? (
            <div className="panel">
              <EmptyState icon={<IconCheckCircle size={40} />} title={t('quality.noFindings')} />
            </div>
          ) : (
            <p>
              <strong>{fmtNumber(grouped.confirmed.length)}</strong> {t('quality.severity.confirmed')},{' '}
              <strong>{fmtNumber(grouped.possible.length)}</strong> {t('quality.severity.possible')},{' '}
              <strong>{fmtNumber(grouped.info.length)}</strong> {t('quality.severity.info')}
            </p>
          )}
        </>
      ) : null}

      {tab === 'findings' ? (
        <div className="panel" style={{ padding: 0 }}>
          {report.findings.length === 0 ? (
            <EmptyState icon={<IconCheckCircle size={40} />} title={t('quality.noFindings')} />
          ) : (
            (['confirmed', 'possible', 'info'] as const).map((sev) =>
              grouped[sev].length === 0 ? null : (
                <section key={sev} aria-label={t(`quality.severity.${sev}`)}>
                  <h2 style={{ padding: 'var(--space-4)', margin: 0 }}>{t(`quality.severity.${sev}`)}</h2>
                  {grouped[sev].map((f, i) => (
                    <div className="finding" key={`${f.rule}-${f.column ?? ''}-${i}`}>
                      <span className={`badge ${SEVERITY_BADGE[sev]}`}>{SEVERITY_ICON[sev]}</span>
                      <div className="finding-text">
                        <div>{t(f.messageKey, f.params)}</div>
                        {f.examples.length > 0 ? (
                          <ul className="finding-examples">
                            {f.examples.map((ex, j) => (
                              <li key={j}>
                                {t('preview.rowNumber')} {ex.row + 1}: {ex.value.slice(0, 120)}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                      <span className="badge badge-neutral">{fmtNumber(f.count)}</span>
                    </div>
                  ))}
                </section>
              ),
            )
          )}
        </div>
      ) : null}

      {tab === 'columns' ? (
        <div className="panel" style={{ padding: 0 }}>
          <div className="table-wrap" style={{ maxHeight: 'none', border: 'none' }}>
            <table className="data-table" aria-label={t('quality.columnProfile')}>
              <thead>
                <tr>
                  <th scope="col">{t('common.column')}</th>
                  <th scope="col">{t('quality.type')}</th>
                  <th scope="col">{t('quality.total')}</th>
                  <th scope="col">{t('quality.missing')}</th>
                  <th scope="col">{t('quality.unique')}</th>
                  <th scope="col">{t('quality.min')}</th>
                  <th scope="col">{t('quality.max')}</th>
                  <th scope="col">{t('quality.mean')}</th>
                  <th scope="col">{t('quality.median')}</th>
                  <th scope="col">{t('quality.topValues')}</th>
                </tr>
              </thead>
              <tbody>
                {report.columns.map((c) => (
                  <tr key={c.name}>
                    <th scope="row" style={{ fontFamily: 'var(--font-ui)' }}>
                      {c.name}
                    </th>
                    <td>{t(`preview.columnType`)}: {c.type}</td>
                    <td>{fmtNumber(c.total)}</td>
                    <td>{fmtNumber(c.missing)}</td>
                    <td>{fmtNumber(c.unique)}</td>
                    <td>{c.numeric ? fmtNumber(c.numeric.min) : c.dates ? c.dates.min : t('common.none')}</td>
                    <td>{c.numeric ? fmtNumber(c.numeric.max) : c.dates ? c.dates.max : t('common.none')}</td>
                    <td>{c.numeric ? fmtNumber(c.numeric.mean) : t('common.none')}</td>
                    <td>{c.numeric ? fmtNumber(c.numeric.median) : t('common.none')}</td>
                    <td>{c.topValues.slice(0, 3).map((tv) => `${tv.value} (${tv.count})`).join(', ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </>
  );
}
