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
import { MATERIALS } from '@/data/materials';
import { CASES } from './material-map-cases.mjs';

let pass = 0;
const failures: string[] = [];

for (const [name, want] of CASES as [string, string][]) {
  const m = matchIfcMaterial(name);
  const got = m.spec?.id ?? (m.matched ? 'NONE' : 'UNMATCHED');
  if (got === want) pass++;
  else failures.push(`  ${name.padEnd(36)} -> ${got.padEnd(30)} expected ${want}`);
}

console.log(`material mapping: ${pass}/${CASES.length} cases pass`);
if (failures.length) {
  console.log('\nCASE FAILURES:');
  for (const f of failures) console.log(f);
}

/**
 * Second pass: every material's own name must resolve back to itself.
 *
 * This is what catches a new rule quietly capturing an older material — the
 * failure that reported AAC as dense block, and every low-carbon variant as
 * its conventional twin.
 */
const selfFailures: string[] = [];
let selfOk = 0;
for (const m of MATERIALS) {
  for (const label of [m.name, m.short]) {
    const r = matchIfcMaterial(label);
    const got = r.spec?.id ?? (r.matched ? 'NONE' : 'UNMATCHED');
    if (got === m.id) selfOk++;
    else selfFailures.push(`  ${m.id.padEnd(30)} "${label}" -> ${got}`);
  }
}
console.log(`self-consistency: ${selfOk}/${MATERIALS.length * 2} labels resolve to themselves`);
if (selfFailures.length) {
  console.log('\nSELF-CONSISTENCY FAILURES:');
  for (const f of selfFailures) console.log(f);
}

if (failures.length || selfFailures.length) process.exit(1);
