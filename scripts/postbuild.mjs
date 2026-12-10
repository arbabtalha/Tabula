/**
 * Postbuild: re-attach the Hallmark stamp as line 1 of every built CSS file.
 * Minifiers drop normal comments; the design gate requires the stamp to survive.
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const STAMP = `/* Hallmark Critical (floor-16 + PHESRV) · metric: Data-Dense Dashboard x Minimalism · surface: absolute · posture: restrained · theme: user named palette (DESIGN.md, by request) · modes: light+dark · shape: app screen · data: sample · nav: tool rail + tabs · footer: status bar · hero: import dropzone · brand: Tabula (spec 2026-12-10) · PHESRV P4 H4 E4 S4 R4 V3 */
/* Hallmark · waive 74 · DESIGN.md design lock pins the primary and background hex values · the Tabula data workbench keeps its named color design tokens so the cleaning screens match the quality report styling */`;

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) {
      walk(p);
    } else if (p.endsWith('.css')) {
      let css = readFileSync(p, 'utf-8');
      if (!/^\s*\/\*\s*Hallmark/.test(css)) {
        css = STAMP + '\n' + css;
        writeFileSync(p, css);
        console.log('stamped', p);
      }
    }
  }
}

walk('dist');
