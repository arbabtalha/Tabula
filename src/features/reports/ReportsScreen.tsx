import { useStore } from '../../app/store';
import { useI18n } from '../../i18n/provider';
import { Button, EmptyState } from '../../components/ui';
import { IconDownload, IconFileText } from '../../components/Icon';
import { buildHtmlReport, buildJsonReport } from '../../lib/report';
import { downloadText } from '../../lib/export';

export function ReportsScreen() {
  const { state, toast } = useStore();
  const { t, fmtNumber, fmtDate } = useI18n();
  const { dataset, quality, history } = state;

  if (!dataset || !quality || !history) {
    return (
      <EmptyState icon={<IconFileText size={48} />} title={t('reports.title')}>
        <p>{t('welcome.step2')}</p>
      </EmptyState>
    );
  }

  const input = {
    dataset,
    original: {
      rowCount: history.original().rowCount,
      columnCount: history.original().columns.length,
      fileName: dataset.meta.fileName,
      fileSize: dataset.meta.fileSize,
    },
    quality,
    history: history.entries(),
    importWarnings: state.importWarnings,
  };

  return (
    <>
      <h1>{t('reports.title')}</h1>
      <div className="panel">
        <div className="panel-title">
          <h2>{t('reports.summary')}</h2>
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              icon={<IconDownload />}
              onClick={() => {
                downloadText(
                  'tabula-quality-report.json',
                  JSON.stringify(buildJsonReport(input), null, 2),
                  'application/json',
                );
                toast('toast.exported');
              }}
            >
              {t('reports.downloadJson')}
            </Button>
            <Button
              variant="secondary"
              icon={<IconDownload />}
              onClick={() => {
                downloadText('tabula-quality-report.html', buildHtmlReport(input), 'text/html');
                toast('toast.exported');
              }}
            >
              {t('reports.downloadHtml')}
            </Button>
          </div>
        </div>
        <p>
          {t('common.rows')}: {fmtNumber(input.original.rowCount)} to {fmtNumber(dataset.rowCount)},{' '}
          {t('common.columns')}: {fmtNumber(input.original.columnCount)} to {fmtNumber(dataset.columns.length)}
        </p>
        <h2>{t('reports.operations')}</h2>
        {history.entries().length === 0 ? (
          <p>{t('history.empty')}</p>
        ) : (
          <ul>
            {history.entries().map((e, i) => (
              <li key={i}>
                {i + 1}. {t(e.labelKey, e.labelParams)}: {t('history.cellsChanged', { count: e.stats.cellsChanged })}
              </li>
            ))}
          </ul>
        )}
        <h2>{t('reports.remaining')}</h2>
        <p>
          {fmtNumber(quality.findings.length)}, {t('quality.severity.confirmed')}:{' '}
          {fmtNumber(quality.findings.filter((f) => f.severity === 'confirmed').length)},{' '}
          {t('quality.severity.possible')}: {fmtNumber(quality.findings.filter((f) => f.severity === 'possible').length)}
        </p>
        <h2>{t('reports.warnings')}</h2>
        <p>{state.importWarnings.join(', ') || t('common.none')}</p>
        <p className="hint">{t('reports.generated', { time: fmtDate(quality.generatedAt) })}</p>
      </div>
    </>
  );
}
