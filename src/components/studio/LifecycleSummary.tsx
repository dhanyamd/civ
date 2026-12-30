import { useMemo, useState } from 'react';
import { Recycle } from 'lucide-react';
import { lifecycleTotals, transportTotals, type CostedItem } from '@/lib/quantities';
import { TRANSPORT_MODES, DEFAULT_MODE, EMPTY_RETURN_UPLIFT, emptyReturnApplies, type TransportMode } from '@/data/transport';
import { REFERENCE_STUDY_PERIOD_YEARS } from '@/data/lifecycle';
import { carbon } from '@/lib/format';


interface Props {
  elements: CostedItem[];
  /** A1–A3 for the whole building */
  productCarbonKg: number;
  /** biogenic carbon stored at A1–A3, negative */
  biogenicKg: number;
  /** caveat shown when the quantities came out of an IFC file */
  sourceNote?: string;
  /** material names in the file that no mapping rule covers */
  unmatchedNames?: string[];
}

/**
 * Whole-life carbon, module by module.
 *
 * The modules are kept apart rather than summed into one headline because they
 * are not equally knowable: A1–A3 is measured and published, A4 depends on a
 * supply chain, and B4/C1–C4 depend on how long components are kept and what
 * is done with them. A single number would hide that gradient entirely.
 */
export function LifecycleSummary({
  elements,
  productCarbonKg,
  biogenicKg,
  sourceNote,
  unmatchedNames,
}: Props) {
  const [mode, setMode] = useState<TransportMode>(DEFAULT_MODE);
  const [override, setOverride] = useState('');
  const [years, setYears] = useState(REFERENCE_STUDY_PERIOD_YEARS);
  const [emptyReturn, setEmptyReturn] = useState(false);

  const distanceOverride = override.trim() === '' ? null : Number(override);
  const validDistance =
    distanceOverride == null || (Number.isFinite(distanceOverride) && distanceOverride >= 0);
  const distance = validDistance ? distanceOverride : null;

  const a4 = useMemo(
    () => transportTotals(elements, productCarbonKg, mode, distance, emptyReturn),
    [elements, productCarbonKg, mode, distance, emptyReturn],
  );
  const bc = useMemo(
    () => lifecycleTotals(elements, mode, distance, years, emptyReturn),
    [elements, mode, distance, years, emptyReturn],
  );

  if (!elements.length) return null;

  const total =
    productCarbonKg + a4.carbonKg + bc.constructionWasteKg + bc.replacementKg + bc.endOfLifeKg;
  const rows = [
    { code: 'A1–A3', label: 'Product', value: productCarbonKg, firm: true },
    { code: 'A4', label: 'Transport to site', value: a4.carbonKg, firm: false },
    { code: 'A5', label: 'Construction waste', value: bc.constructionWasteKg, firm: false },
    { code: 'B4', label: `Replacement over ${years} yr`, value: bc.replacementKg, firm: false },
    { code: 'C1', label: 'Demolition', value: bc.demolitionKg, firm: false },
    { code: 'C2', label: 'Transport to disposal', value: bc.disposalTransportKg, firm: false },
    { code: 'C3–C4', label: 'Processing and disposal', value: bc.disposalKg, firm: false },
  ];

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4">
      <div className="flex items-center gap-2">
        <Recycle className="h-4 w-4 text-stone-500" aria-hidden="true" />
        <h3 className="text-sm font-bold text-stone-900">Whole life carbon</h3>
      </div>

      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-bold text-stone-900">{carbon(total)}</span>
        <span className="text-xs text-stone-600">
          A1–A3 is {((productCarbonKg / total) * 100).toFixed(0)}% of it
        </span>
      </div>

      <table className="w-full text-xs">
        <tbody>
          {rows.map((r) => (
            <tr key={r.code} className="border-t border-stone-100">
              <td className="py-1 font-mono text-[11px] text-stone-500">{r.code}</td>
              <td className="py-1 text-stone-800">
                {r.label}
                {!r.firm && <span className="ml-1 text-[10px] text-stone-400">scenario</span>}
              </td>
              <td className="py-1 text-right font-semibold text-stone-900">{carbon(r.value)}</td>
            </tr>
          ))}
          {bc.biogenicReleaseKg > 0 && (
            <tr className="border-t border-stone-100">
              <td className="py-1 font-mono text-[11px] text-stone-500">C3–C4</td>
              <td className="py-1 text-amber-800">Biogenic carbon released</td>
              <td className="py-1 text-right font-semibold text-amber-800">
                {carbon(bc.biogenicReleaseKg)}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {biogenicKg < 0 && (
        <p className="rounded-lg bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-900">
          {carbon(-biogenicKg)} of biogenic carbon is stored at A1–A3, and{' '}
          {carbon(bc.biogenicReleaseKg)} of it returns to atmosphere at end of life. Only material
          that is reused keeps it out. Timber is a carbon <em>loan</em>, not a gift — unless the
          next building takes it on.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Transport mode"
          value={mode}
          onChange={(e) => setMode(e.target.value as TransportMode)}
          className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs font-semibold text-stone-800 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
        >
          {Object.entries(TRANSPORT_MODES).map(([id, m]) => (
            <option key={id} value={id}>
              {m.label}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-1.5 text-xs text-stone-600">
          <input
            type="number"
            min={0}
            value={override}
            onChange={(e) => setOverride(e.target.value)}
            placeholder="by family"
            aria-label="Distance to site in kilometres"
            className={`w-20 rounded-lg border bg-white px-2 py-1.5 text-xs font-semibold text-stone-800 focus:outline-none focus:ring-1 ${
              validDistance
                ? 'border-stone-300 focus:border-emerald-700 focus:ring-emerald-700'
                : 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
            }`}
          />
          km
        </label>

        <label className="flex items-center gap-1.5 text-xs text-stone-600">
          <input
            type="number"
            min={1}
            max={200}
            value={years}
            onChange={(e) => setYears(Math.max(1, Math.min(200, Number(e.target.value) || 1)))}
            aria-label="Reference study period in years"
            className="w-16 rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs font-semibold text-stone-800 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
          />
          yr study period
        </label>

        <label
          className={`flex items-center gap-1.5 text-xs ${
            emptyReturnApplies(mode) ? 'text-stone-600' : 'text-stone-400'
          }`}
          title={
            emptyReturnApplies(mode)
              ? `Adds ${EMPTY_RETURN_UPLIFT * 100}% for the return leg run empty, as ISO 14083 accounts for it`
              : 'Rail, coastal and barge movements are backhauled efficiently, so no uplift is applied'
          }
        >
          <input
            type="checkbox"
            checked={emptyReturn}
            disabled={!emptyReturnApplies(mode)}
            onChange={(e) => setEmptyReturn(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-stone-300 text-emerald-700 focus:ring-emerald-700"
          />
          empty return
        </label>
      </div>

      {sourceNote && (
        <p className="text-[11px] leading-relaxed text-stone-600">{sourceNote}</p>
      )}

      {/* Naming the unmatched materials is the whole point of reporting them:
          a count tells you coverage is short, the names tell you what to fix. */}
      {unmatchedNames && unmatchedNames.length > 0 && (
        <details className="rounded-lg border border-amber-200 bg-amber-50 p-2.5">
          <summary className="cursor-pointer text-[11px] font-semibold text-amber-900">
            {unmatchedNames.length} material names carry no figure — show them
          </summary>
          <ul className="mt-2 flex flex-col gap-1">
            {unmatchedNames.map((n) => (
              <li key={n} className="font-mono text-[10px] leading-snug text-amber-900">
                {n}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[10px] leading-relaxed text-amber-800">
            Each of these drops every element built from it. Adding a rule for the name in
            src/lib/ifcMaterialMap.ts brings those elements back into the figures.
          </p>
        </details>
      )}

      <p className="text-[11px] leading-relaxed text-stone-500">
        A1–A3 is measured and published. Everything below it is a scenario under EN 15978 —
        replacement counts come from typical service lives ({bc.replacedItems} item
        {bc.replacedItems === 1 ? '' : 's'} replaced at least once in {years} years), and disposal
        routes are assumed by material. A5 is site wastage at the RICS default rates — 1% for a
        factory-cut steel frame, 10% for plasterboard cut around openings — and excludes site
        plant and temporary works, which scale with construction value rather than with materials.
        Structure normally outlasts the study period, so B4 falls on the envelope and the linings
        rather than the frame.
      </p>
    </section>
  );
}
