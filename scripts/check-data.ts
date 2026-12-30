/**
 * Internal consistency audit of the material dataset.
 *
 * Checks the things a wrong edit would break quietly: implausible densities or
 * factors, materials with no disposal route, swap groups or regional records
 * pointing at ids that no longer exist, and whether switching region and back
 * returns every value unchanged.
 *
 * Run with: npm run check:data
 */
import { MATERIALS, applyRegion, carbonRegion, maybeMaterial } from '@/data/materials';
import { SWAP_GROUPS } from '@/data/swapRules';
import { serviceLifeYears, eolRoute, biogenicReleasePerKg } from '@/data/lifecycle';
import { ICMD_RECORDS } from '@/data/icmd';
import { INDIA_COST_RECORDS } from '@/data/indiaCosts';
import { DEFAULT_DISTANCE_KM } from '@/data/transport';

const problems: string[] = [];
const seen = new Set<string>();

for (const m of MATERIALS) {
  if (seen.has(m.id)) problems.push(`duplicate id: ${m.id}`);
  seen.add(m.id);
  if (!(m.densityKgM3 > 5 && m.densityKgM3 < 9000)) problems.push(`${m.id}: density ${m.densityKgM3} kg/m3 implausible`);
  if (!(m.carbonPerKg > 0 && m.carbonPerKg < 50)) problems.push(`${m.id}: carbon ${m.carbonPerKg} out of range`);
  if (!(m.costPerKgUsd > 0)) problems.push(`${m.id}: cost ${m.costPerKgUsd} not positive`);
  if (!m.roles?.length) problems.push(`${m.id}: no roles`);
  if (!m.source?.trim()) problems.push(`${m.id}: no source`);
  if (!(serviceLifeYears(m) > 0)) problems.push(`${m.id}: no service life`);
  if (!eolRoute(m)) problems.push(`${m.id}: no end-of-life route`);
  if (!DEFAULT_DISTANCE_KM[m.family]) problems.push(`${m.id}: family ${m.family} has no default haul distance`);
  // A small positive GWP-biogenic is normal (packaging, fuels). A large one is not.
  if ((m.biogenicPerKg ?? 0) > 0.5) problems.push(`${m.id}: biogenic +${m.biogenicPerKg} implausibly high for a released figure`);
  if ((m.biogenicPerKg ?? 0) < 0 && biogenicReleasePerKg(m) === 0 && eolRoute(m) !== 'reused')
    problems.push(`${m.id}: stores biogenic carbon but never releases it`);
}

for (const [group, ids] of Object.entries(SWAP_GROUPS))
  for (const id of ids) if (!maybeMaterial(id)) problems.push(`swap group "${group}" references unknown id ${id}`);
for (const r of ICMD_RECORDS)
  if (r.materialId && !maybeMaterial(r.materialId)) problems.push(`ICMD record references unknown id ${r.materialId}`);
for (const r of INDIA_COST_RECORDS)
  if (!maybeMaterial(r.materialId)) problems.push(`India cost record references unknown id ${r.materialId}`);

// Switching region and back must restore every value exactly. Anchored to a
// known region rather than whatever the dataset happens to ship in, so the
// check stays valid if that default ever changes again.
const startingRegion = carbonRegion();
applyRegion('eu');
const inEu = MATERIALS.map((m) => [m.carbonPerKg, m.costPerKgUsd, m.dataQuality] as const);
applyRegion('india');
applyRegion('eu');
MATERIALS.forEach((m, i) => {
  const [c, k, q] = inEu[i];
  if (m.carbonPerKg !== c || m.costPerKgUsd !== k || m.dataQuality !== q)
    problems.push(`${m.id}: region round-trip did not restore its values`);
});
applyRegion(startingRegion);

console.log(`dataset audit: ${MATERIALS.length} materials checked`);
if (problems.length) {
  console.log(`\n${problems.length} PROBLEMS:`);
  for (const p of problems) console.log('  ' + p);
  process.exit(1);
}
console.log('no problems found');
