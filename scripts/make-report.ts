/* Generate example quality reports (JSON + HTML) from the bundled sample data. */
import { writeFileSync } from 'node:fs';
import { parseCsvText } from '../src/lib/csv';
import { analyzeQuality } from '../src/lib/quality';
import { buildHtmlReport, buildJsonReport } from '../src/lib/report';
import { HistoryManager } from '../src/lib/history';
import { SAMPLE_CSV } from '../src/lib/sample';

const parsed = parseCsvText(SAMPLE_CSV, { hasHeader: true }, { fileName: 'sample-data.csv', fileSize: SAMPLE_CSV.length });
const history = new HistoryManager(parsed.dataset);
history.apply({ type: 'trim' });
history.apply({ type: 'removeDuplicates' });
history.apply({ type: 'removeEmptyRows' });
const cleaned = history.current();
const quality = analyzeQuality(cleaned);

const input = {
  dataset: cleaned,
  original: {
    rowCount: history.original().rowCount,
    columnCount: history.original().columns.length,
    fileName: 'sample-data.csv',
    fileSize: SAMPLE_CSV.length,
  },
  quality,
  history: history.entries(),
  importWarnings: parsed.warnings.map((w) => w.code),
};

writeFileSync('test-evidence/example-quality-report.json', JSON.stringify(buildJsonReport(input), null, 2));
writeFileSync('test-evidence/example-quality-report.html', buildHtmlReport(input));
console.log('reports written: test-evidence/example-quality-report.{json,html}');
