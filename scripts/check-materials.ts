/**
 * Regression suite for the IFC material mapping.
 *
 * The rules are ordered and the first match wins, so a new rule can silently
 * capture names an older one used to handle. That failure is invisible until
 * someone inspects a model, which is exactly how "Aerated Concrete Block" spent
 * time being reported as a dense block at a third of its real carbon.
 *
 * Run with: npm run check:materials
 */
import { matchIfcMaterial } from '@/lib/ifcMaterialMap';
import { CASES } from './material-map-cases.mjs';

let pass = 0;
const failures: string[] = [];

for (const [name, want] of CASES as [string, string][]) {
  const m = matchIfcMaterial(name);
  const got = m.spec?.id ?? (m.matched ? 'NONE' : 'UNMATCHED');
  if (got === want) pass++;
  else failures.push(`  ${name.padEnd(36)} -> ${got.padEnd(30)} expected ${want}`);
}

console.log(`material mapping: ${pass}/${CASES.length} pass`);
if (failures.length) {
  console.log('\nFAILURES:');
  for (const f of failures) console.log(f);
  process.exit(1);
}
