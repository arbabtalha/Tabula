import { useMemo, useState } from 'react';
import { useStore } from '../../app/store';
import { useI18n } from '../../i18n/provider';
import { Button, Dialog, Field } from '../../components/ui';
import { IconTool } from '../../components/Icon';
import { previewOp } from '../../lib/cleanOps';
import type { CleaningOp, OpPreview } from '../../types';

type OpType = CleaningOp['type'];

const OP_GROUPS: Array<{ titleKey: string; ops: OpType[] }> = [
  { titleKey: 'ops.title', ops: ['removeDuplicates', 'trim', 'normalizeSpaces', 'changeCase'] },
  { titleKey: 'ops.title', ops: ['removeEmptyRows', 'removeEmptyColumns', 'findReplace', 'removeRowsByValue'] },
  { titleKey: 'ops.title', ops: ['fillMissing', 'fillMissingNumeric', 'dropMissingRows', 'replaceMissingInColumn'] },
  { titleKey: 'ops.title', ops: ['standardizeDates', 'validateEmail', 'validateNumbers', 'convertColumn'] },
  { titleKey: 'ops.title', ops: ['renameColumn', 'reorderColumns', 'splitColumn', 'mergeColumns', 'removeColumns', 'selectColumns'] },
];

const ALL_OPS: OpType[] = OP_GROUPS.flatMap((g) => g.ops);

export function CleaningScreen() {
  const { state, runOp, toast } = useStore();
  const { t } = useI18n();
  const dataset = state.dataset;
  const [opType, setOpType] = useState<OpType>('trim');
  const [preview, setPreview] = useState<OpPreview | null>(null);

  const columns = useMemo(() => dataset?.columns.map((c) => c.name) ?? [], [dataset]);

  // per-op form state
  const [selColumns, setSelColumns] = useState<string[]>([]);
  const [mode, setMode] = useState<'upper' | 'lower' | 'title' | 'sentence'>('lower');
  const [find, setFind] = useState('');
  const [replace, setReplace] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(true);
  const [wholeCell, setWholeCell] = useState(false);
  const [fillValue, setFillValue] = useState('');
  const [strategy, setStrategy] = useState<'mean' | 'median' | 'zero' | 'value'>('mean');
  const [action, setAction] = useState<'reportOnly' | 'clearInvalid' | 'dropInvalidRows'>('clearInvalid');
  const [dateFormat, setDateFormat] = useState<'iso' | 'dmy' | 'mdy'>('iso');
  const [targetType, setTargetType] = useState<'number' | 'text' | 'date'>('number');
  const [fromName, setFromName] = useState(columns[0] ?? '');
  const [toName, setToName] = useState('');
  const [order, setOrder] = useState(columns.join(', '));
  const [splitCol, setSplitCol] = useState(columns[0] ?? '');
  const [separator, setSeparator] = useState(' ');
  const [into, setInto] = useState('part1, part2');
  const [keepOriginal, setKeepOriginal] = useState(true);
  const [valueParam, setValueParam] = useState('');

  if (!dataset) {
    return (
      <>
        <h1>{t('clean.title')}</h1>
        <p>{t('welcome.step1')}</p>
      </>
    );
  }

  function buildOp(): CleaningOp | null {
    switch (opType) {
      case 'trim':
      case 'normalizeSpaces':
        return { type: opType, ...(selColumns.length ? { columns: selColumns } : {}) };
      case 'changeCase':
        return { type: 'changeCase', mode, ...(selColumns.length ? { columns: selColumns } : {}) };
      case 'removeDuplicates':
        return { type: 'removeDuplicates', ...(selColumns.length ? { columns: selColumns } : {}) };
      case 'removeEmptyRows':
      case 'removeEmptyColumns':
        return { type: opType };
      case 'findReplace':
        return {
          type: 'findReplace',
          find,
          replace,
          caseSensitive,
          wholeCell,
          ...(selColumns.length ? { columns: selColumns } : {}),
        };
      case 'fillMissing':
        return selColumns.length ? { type: 'fillMissing', value: fillValue, columns: selColumns } : null;
      case 'replaceMissingInColumn':
        return selColumns[0] ? { type: 'replaceMissingInColumn', column: selColumns[0], value: fillValue } : null;
      case 'dropMissingRows':
        return { type: 'dropMissingRows', ...(selColumns.length ? { columns: selColumns } : {}) };
      case 'fillMissingNumeric':
        return selColumns.length
          ? { type: 'fillMissingNumeric', strategy, ...(strategy === 'value' ? { value: fillValue } : {}), columns: selColumns }
          : null;
      case 'standardizeDates':
        return selColumns.length ? { type: 'standardizeDates', columns: selColumns, outputFormat: dateFormat } : null;
      case 'validateEmail':
        return selColumns.length ? { type: 'validateEmail', columns: selColumns, action } : null;
      case 'validateNumbers':
        return selColumns.length ? { type: 'validateNumbers', columns: selColumns, action } : null;
      case 'convertColumn':
        return selColumns.length
          ? {
              type: 'convertColumn',
              columns: selColumns,
              targetType,
              ...(targetType === 'number' ? { numberFormat: 'trim-commas' as const } : {}),
              ...(targetType === 'date' ? { dateFormat } : {}),
            }
          : null;
      case 'renameColumn':
        return fromName && toName ? { type: 'renameColumn', from: fromName, to: toName } : null;
      case 'reorderColumns': {
        const list = order.split(',').map((s) => s.trim()).filter(Boolean);
        return list.length ? { type: 'reorderColumns', order: list } : null;
      }
      case 'splitColumn': {
        const names = into.split(',').map((s) => s.trim()).filter(Boolean);
        return splitCol && names.length >= 2 ? { type: 'splitColumn', column: splitCol, separator, into: names } : null;
      }
      case 'mergeColumns': {
        return selColumns.length >= 2
          ? { type: 'mergeColumns', columns: selColumns, separator, into: toName || 'merged', keepOriginal }
          : null;
      }
      case 'removeColumns':
        return selColumns.length ? { type: 'removeColumns', columns: selColumns } : null;
      case 'selectColumns':
        return selColumns.length ? { type: 'selectColumns', columns: selColumns } : null;
      case 'removeRowsByValue':
        return selColumns[0] ? { type: 'removeRowsByValue', column: selColumns[0], value: valueParam, caseSensitive } : null;
      default:
        return null;
    }
  }

  const needsColumns = !['removeEmptyRows', 'removeEmptyColumns', 'renameColumn', 'reorderColumns', 'splitColumn', 'mergeColumns'].includes(opType);
  const multiColumns = ['mergeColumns'].includes(opType);

  function doPreview() {
    const op = buildOp();
    if (!op) return;
    setPreview(previewOp(dataset!, op));
  }

  async function apply() {
    const op = buildOp();
    if (!op) return;
    await runOp(op);
    setPreview(null);
    toast('toast.cleaned');
  }

  return (
    <>
      <h1>{t('clean.title')}</h1>
      <div className="tool-grid">
        <div className="panel">
          <h2>{t('clean.chooseOp')}</h2>
          <Field label={t('ops.title')} htmlFor="op-select">
            <select id="op-select" value={opType} onChange={(e) => setOpType(e.target.value as OpType)}>
              {ALL_OPS.map((op) => (
                <option key={op} value={op}>
                  {t(`ops.${op}`)}
                </option>
              ))}
            </select>
          </Field>

          {needsColumns ? (
            <Field
              label={multiColumns ? t('clean.columns') : t('clean.columns')}
              htmlFor="col-select"
              hint={multiColumns ? undefined : t('clean.allColumns')}
            >
              <select
                id="col-select"
                multiple={multiColumns}
                size={multiColumns ? 6 : 1}
                value={multiColumns ? selColumns : (selColumns[0] ?? '')}
                onChange={(e) => {
                  if (multiColumns) {
                    setSelColumns(Array.from(e.target.selectedOptions).map((o) => o.value));
                  } else {
                    setSelColumns([e.target.value]);
                  }
                }}
                style={multiColumns ? {} : { width: '100%' }}
              >
                {!multiColumns ? <option value="">{t('clean.allColumns')}</option> : null}
                {columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}

          {opType === 'changeCase' ? (
            <Field label={t('clean.mode')} htmlFor="mode-select">
              <select id="mode-select" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
                <option value="upper">{t('clean.mode.upper')}</option>
                <option value="lower">{t('clean.mode.lower')}</option>
                <option value="title">{t('clean.mode.title')}</option>
                <option value="sentence">{t('clean.mode.sentence')}</option>
              </select>
            </Field>
          ) : null}

          {opType === 'findReplace' ? (
            <>
              <Field label={t('clean.find')} htmlFor="find-input">
                <input id="find-input" type="text" value={find} onChange={(e) => setFind(e.target.value)} />
              </Field>
              <Field label={t('clean.replace')} htmlFor="replace-input">
                <input id="replace-input" type="text" value={replace} onChange={(e) => setReplace(e.target.value)} />
              </Field>
              <div className="check-row">
                <input id="cs" type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} />
                <label htmlFor="cs">{t('clean.caseSensitive')}</label>
              </div>
              <div className="check-row">
                <input id="wc" type="checkbox" checked={wholeCell} onChange={(e) => setWholeCell(e.target.checked)} />
                <label htmlFor="wc">{t('clean.wholeCell')}</label>
              </div>
            </>
          ) : null}

          {['fillMissing', 'replaceMissingInColumn', 'fillMissingNumeric'].includes(opType) ? (
            opType === 'fillMissingNumeric' ? (
              <>
                <Field label={t('clean.strategy')} htmlFor="strategy-select">
                  <select id="strategy-select" value={strategy} onChange={(e) => setStrategy(e.target.value as typeof strategy)}>
                    <option value="mean">{t('clean.strategy.mean')}</option>
                    <option value="median">{t('clean.strategy.median')}</option>
                    <option value="zero">{t('clean.strategy.zero')}</option>
                    <option value="value">{t('clean.strategy.value')}</option>
                  </select>
                </Field>
                {strategy === 'value' ? (
                  <Field label={t('clean.fillValue')} htmlFor="fill-input">
                    <input id="fill-input" type="text" value={fillValue} onChange={(e) => setFillValue(e.target.value)} />
                  </Field>
                ) : null}
              </>
            ) : (
              <Field label={t('clean.fillValue')} htmlFor="fill-input">
                <input id="fill-input" type="text" value={fillValue} onChange={(e) => setFillValue(e.target.value)} />
              </Field>
            )
          ) : null}

          {['validateEmail', 'validateNumbers'].includes(opType) ? (
            <Field label={t('clean.action')} htmlFor="action-select">
              <select id="action-select" value={action} onChange={(e) => setAction(e.target.value as typeof action)}>
                <option value="reportOnly">{t('clean.action.reportOnly')}</option>
                <option value="clearInvalid">{t('clean.action.clearInvalid')}</option>
                <option value="dropInvalidRows">{t('clean.action.dropInvalidRows')}</option>
              </select>
            </Field>
          ) : null}

          {opType === 'standardizeDates' ? (
            <>
              <Field label={t('clean.dateOutput')} htmlFor="datefmt-select">
                <select id="datefmt-select" value={dateFormat} onChange={(e) => setDateFormat(e.target.value as typeof dateFormat)}>
                  <option value="iso">ISO (YYYY-MM-DD)</option>
                  <option value="dmy">DD/MM/YYYY</option>
                  <option value="mdy">MM/DD/YYYY</option>
                </select>
              </Field>
              <p className="hint">{t('clean.dateRule')}</p>
            </>
          ) : null}

          {opType === 'convertColumn' ? (
            <Field label={t('clean.targetType')} htmlFor="target-select">
              <select id="target-select" value={targetType} onChange={(e) => setTargetType(e.target.value as typeof targetType)}>
                <option value="number">number</option>
                <option value="text">text</option>
                <option value="date">date</option>
              </select>
            </Field>
          ) : null}

          {opType === 'renameColumn' ? (
            <>
              <Field label={t('common.column')} htmlFor="from-select">
                <select id="from-select" value={fromName} onChange={(e) => setFromName(e.target.value)}>
                  {columns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('clean.newName')} htmlFor="to-input">
                <input id="to-input" type="text" value={toName} onChange={(e) => setToName(e.target.value)} />
              </Field>
            </>
          ) : null}

          {opType === 'reorderColumns' ? (
            <Field label={t('clean.columnOrder')} htmlFor="order-input" hint={columns.join(', ')}>
              <input id="order-input" type="text" value={order} onChange={(e) => setOrder(e.target.value)} />
            </Field>
          ) : null}

          {opType === 'splitColumn' ? (
            <>
              <Field label={t('clean.sourceColumn')} htmlFor="split-col">
                <select id="split-col" value={splitCol} onChange={(e) => setSplitCol(e.target.value)}>
                  {columns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('clean.separator')} htmlFor="sep-input">
                <input id="sep-input" type="text" value={separator} onChange={(e) => setSeparator(e.target.value)} />
              </Field>
              <Field label={t('clean.into')} htmlFor="into-input">
                <input id="into-input" type="text" value={into} onChange={(e) => setInto(e.target.value)} />
              </Field>
            </>
          ) : null}

          {opType === 'mergeColumns' ? (
            <>
              <Field label={t('clean.separator')} htmlFor="sep-input">
                <input id="sep-input" type="text" value={separator} onChange={(e) => setSeparator(e.target.value)} />
              </Field>
              <Field label={t('clean.into')} htmlFor="into-input">
                <input id="into-input" type="text" value={toName} onChange={(e) => setToName(e.target.value)} placeholder="merged" />
              </Field>
              <div className="check-row">
                <input id="keep-orig" type="checkbox" checked={keepOriginal} onChange={(e) => setKeepOriginal(e.target.checked)} />
                <label htmlFor="keep-orig">{t('clean.keepOriginal')}</label>
              </div>
            </>
          ) : null}

          {opType === 'removeRowsByValue' ? (
            <>
              <Field label={t('common.column')} htmlFor="rrv-col">
                <select id="rrv-col" value={selColumns[0] ?? ''} onChange={(e) => setSelColumns([e.target.value])}>
                  {columns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('clean.value')} htmlFor="rrv-value">
                <input id="rrv-value" type="text" value={valueParam} onChange={(e) => setValueParam(e.target.value)} />
              </Field>
              <div className="check-row">
                <input id="rrv-cs" type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} />
                <label htmlFor="rrv-cs">{t('clean.caseSensitive')}</label>
              </div>
            </>
          ) : null}

          <Button variant="primary" icon={<IconTool />} onClick={doPreview}>
            {t('clean.previewTitle')}
          </Button>
        </div>

        <div className="panel">
          <h2>{t('clean.previewTitle')}</h2>
          {preview === null ? <p>{t('clean.chooseOp')}</p> : null}
        </div>
      </div>

      {preview ? (
        <Dialog
          title={t('clean.previewTitle')}
          onClose={() => setPreview(null)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setPreview(null)}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="primary"
                onClick={() => void apply()}
                disabled={preview.affectedRows === 0 && preview.affectedColumns.length === 0}
              >
                {t('common.apply')}
              </Button>
            </>
          }
        >
          <p>
            {t('clean.affectedRows', { count: preview.affectedRows })},{' '}
            {t('clean.unchangedRows', { count: preview.unchangedRows })}
          </p>
          {preview.affectedColumns.length ? (
            <p>{t('clean.affectedColumns', { columns: preview.affectedColumns.join(', ') })}</p>
          ) : null}
          {preview.possibleDataLoss.length ? (
            <p style={{ color: 'var(--color-warning)' }}>
              <strong>{t('clean.possibleDataLoss')}:</strong>{' '}
              {preview.possibleDataLoss
                .map((k) => {
                  const [key, count] = k.split(':');
                  return t(key ?? k, { count: Number(count ?? 0) });
                })
                .join(', ')}
            </p>
          ) : null}
          {preview.warnings.length ? (
            <p className="hint">
              {t('clean.warnings')}: {preview.warnings.map((w) => t(w)).join(', ')}
            </p>
          ) : null}
          {preview.samples.length ? (
            <table className="diff-table">
              <thead>
                <tr>
                  <th scope="col">{t('preview.rowNumber')}</th>
                  <th scope="col">{t('common.column')}</th>
                  <th scope="col">{t('clean.before')}</th>
                  <th scope="col">{t('clean.after')}</th>
                </tr>
              </thead>
              <tbody>
                {preview.samples.slice(0, 20).map((s, i) => (
                  <tr key={i}>
                    <td>{s.row + 1}</td>
                    <td>{s.column}</td>
                    <td className="before">{s.before}</td>
                    <td className="after">{s.after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : preview.affectedRows > 0 ? (
            <p>{t('clean.possibleDataLoss')}</p>
          ) : (
            <p>{t('clean.noEffect')}</p>
          )}
        </Dialog>
      ) : null}
    </>
  );
}
