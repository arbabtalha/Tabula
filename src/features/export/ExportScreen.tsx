import { useState } from 'react';
import { useStore } from '../../app/store';
import { useI18n } from '../../i18n/provider';
import { Button, Field } from '../../components/ui';
import { IconDownload } from '../../components/Icon';
import { buildFileName, downloadText, toCsv } from '../../lib/export';
import type { ExportOptions } from '../../types';

export function ExportScreen() {
  const { state, toast } = useStore();
  const { t } = useI18n();
  const dataset = state.dataset;

  const [fileName, setFileName] = useState(dataset ? buildFileName(dataset.meta.fileName.replace(/\.csv$/i, '-cleaned')) : 'tabula-export.csv');
  const [delimiter, setDelimiter] = useState(',');
  const [quoting, setQuoting] = useState<'minimal' | 'all'>('minimal');
  const [includeHeader, setIncludeHeader] = useState(true);
  const [lineEnding, setLineEnding] = useState<'\r\n' | '\n'>('\r\n');
  const [bom, setBom] = useState(true);
  const [safeFormulas, setSafeFormulas] = useState(state.settings.safeFormulasDefault);
  const [selected, setSelected] = useState<string[]>(dataset?.columns.map((c) => c.name) ?? []);

  if (!dataset) {
    return (
      <>
        <h1>{t('export.title')}</h1>
        <p>{t('welcome.step1')}</p>
      </>
    );
  }

  const options: ExportOptions = {
    delimiter,
    quoting,
    includeHeader,
    lineEnding,
    bom,
    columns: selected.length ? selected : undefined,
    fileName,
    safeFormulas,
  };

  function toggleColumn(name: string) {
    setSelected((prev) => (prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]));
  }

  function doExport() {
    try {
      const csv = toCsv(dataset!, options);
      downloadText(buildFileName(fileName), csv);
      toast('toast.exported');
    } catch {
      toast('error.downloadFailed', 'error');
    }
  }

  return (
    <>
      <h1>{t('export.title')}</h1>
      <div className="tool-grid">
        <div className="panel">
          <Field label={t('export.fileName')} htmlFor="file-name">
            <input id="file-name" type="text" value={fileName} onChange={(e) => setFileName(e.target.value)} />
          </Field>
          <Field label={t('export.delimiter')} htmlFor="delim">
            <select id="delim" value={delimiter} onChange={(e) => setDelimiter(e.target.value)}>
              <option value=",">,</option>
              <option value=";">;</option>
              <option value={'\t'}>Tab</option>
              <option value="|">|</option>
            </select>
          </Field>
          <Field label={t('export.quoting')} htmlFor="quoting">
            <select id="quoting" value={quoting} onChange={(e) => setQuoting(e.target.value as 'minimal' | 'all')}>
              <option value="minimal">{t('export.quoting.minimal')}</option>
              <option value="all">{t('export.quoting.all')}</option>
            </select>
          </Field>
          <Field label={t('export.lineEnding')} htmlFor="eol">
            <select id="eol" value={lineEnding} onChange={(e) => setLineEnding(e.target.value as '\r\n' | '\n')}>
              <option value={'\r\n'}>CRLF (Windows)</option>
              <option value={'\n'}>LF (Unix)</option>
            </select>
          </Field>
          <div className="check-row">
            <input id="hdr" type="checkbox" checked={includeHeader} onChange={(e) => setIncludeHeader(e.target.checked)} />
            <label htmlFor="hdr">{t('export.includeHeader')}</label>
          </div>
          <div className="check-row">
            <input id="bom" type="checkbox" checked={bom} onChange={(e) => setBom(e.target.checked)} />
            <label htmlFor="bom">{t('export.bom')}</label>
          </div>
          <div className="check-row">
            <input id="safe" type="checkbox" checked={safeFormulas} onChange={(e) => setSafeFormulas(e.target.checked)} />
            <label htmlFor="safe">
              {t('export.safeFormulas')}
              <br />
              <span className="hint">{t('export.safeFormulasHelp')}</span>
            </label>
          </div>
          <Button variant="primary" icon={<IconDownload />} onClick={doExport}>
            {t('export.download')}
          </Button>
        </div>

        <div className="panel">
          <h2>{t('export.columns')}</h2>
          <div className="check-row">
            <input
              id="all-cols"
              type="checkbox"
              checked={selected.length === dataset.columns.length}
              onChange={(e) => setSelected(e.target.checked ? dataset.columns.map((c) => c.name) : [])}
            />
            <label htmlFor="all-cols">{t('common.selectAll')}</label>
          </div>
          <div style={{ maxHeight: 320, overflow: 'auto' }}>
            {dataset.columns.map((c) => (
              <div className="check-row" key={c.name}>
                <input
                  id={`col-${c.name}`}
                  type="checkbox"
                  checked={selected.includes(c.name)}
                  onChange={() => toggleColumn(c.name)}
                />
                <label htmlFor={`col-${c.name}`}>{c.name}</label>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
