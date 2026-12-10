import { useStore } from '../../app/store';
import { useI18n } from '../../i18n/provider';
import { Button, EmptyState } from '../../components/ui';
import { IconClock, IconRedo, IconUndo, IconRefresh } from '../../components/Icon';

export function HistoryScreen() {
  const { state, undo, redo, reset, toast } = useStore();
  const { t, fmtNumber } = useI18n();
  const history = state.history;

  if (!history) {
    return (
      <EmptyState icon={<IconClock size={48} />} title={t('history.title')}>
        <p>{t('history.empty')}</p>
      </EmptyState>
    );
  }

  const entries = history.entries();

  return (
    <>
      <h1>{t('history.title')}</h1>
      <div className="panel">
        <div className="panel-title">
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              icon={<IconUndo />}
              disabled={!history.canUndo()}
              onClick={() => void undo()}
            >
              {t('history.undo')}
            </Button>
            <Button
              variant="secondary"
              icon={<IconRedo />}
              disabled={!history.canRedo()}
              onClick={() => void redo()}
            >
              {t('history.redo')}
            </Button>
            <Button
              variant="ghost"
              icon={<IconRefresh />}
              disabled={entries.length === 0}
              onClick={() => {
                if (window.confirm(t('history.resetConfirm'))) {
                  void reset();
                  toast('toast.dataCleared');
                }
              }}
            >
              {t('history.reset')}
            </Button>
          </div>
        </div>

        <ul className="history-list">
          <li>
            <span className="step-num">0</span>
            <div className="step-detail">
              <div>{t('history.original')}</div>
              <div className="step-meta">{t('history.rowsAfter', { count: history.original().rowCount })}</div>
            </div>
          </li>
          {entries.map((entry, i) => (
            <li key={i}>
              <span className="step-num">{i + 1}</span>
              <div className="step-detail">
                <div>{t(entry.labelKey, entry.labelParams)}</div>
                <div className="step-meta">
                  {t('history.rowsAfter', { count: entry.stats.rowsAfter })},{' '}
                  {t('history.cellsChanged', { count: entry.stats.cellsChanged })}
                </div>
              </div>
              <span className={`badge ${i < history.index() ? 'badge-success' : 'badge-neutral'}`}>
                {fmtNumber(entry.stats.cellsChanged)}
              </span>
            </li>
          ))}
        </ul>
        {entries.length === 0 ? <p>{t('history.empty')}</p> : null}
      </div>
    </>
  );
}
