import { useEffect, useMemo, useState } from 'react';
import { Recycle } from 'lucide-react';
import { lifecycleTotals, transportTotals, type CostedItem, type Scenario } from '@/lib/quantities';
import {
  TRANSPORT_MODES,
  DEFAULT_DISTANCE_KM,
  EMPTY_RETURN_UPLIFT,
  emptyReturnApplies,
  type DistanceOverrides,
  type TransportMode,
} from '@/data/transport';
import { FAMILY_LABEL, type MaterialFamily } from '@/types/studio';
import {
  EOL_ROUTE_LABEL,
  eolRoute,
  type EolRoute,
  type RouteOverrides,
} from '@/data/lifecycle';
import { carbon } from '@/lib/format';


interface Props {
  elements: CostedItem[];
  /** A1–A3 for the whole building */
  productCarbonKg: number;
  /** biogenic carbon stored at A1–A3, negative */
  biogenicKg: number;
  scenario: Scenario;
  onScenarioChange: (next: Scenario) => void;
  /** caveat shown when the quantities came out of an IFC file */
  sourceNote?: string;
  /** material names in the file that no mapping rule covers */
  unmatchedNames?: string[];
  /** names that say nothing about construction — placeholders and colours */
  unspecifiedNames?: string[];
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
  scenario,
  onScenarioChange,
  sourceNote,
  unmatchedNames,
  unspecifiedNames,
}: Props) {
  const [override, setOverride] = useState('');
  const { mode, studyPeriodYears: years, emptyReturn, familyDistances = {}, routes = {} } = scenario;
  const patch = (next: Partial<Scenario>) => onScenarioChange({ ...scenario, ...next });
  const setMode = (m: TransportMode) => patch({ mode: m });
  const setYears = (y: number) => patch({ studyPeriodYears: y });
  const setEmptyReturn = (v: boolean) => patch({ emptyReturn: v });
  const setFamilyDistances = (fn: (d: DistanceOverrides) => DistanceOverrides) =>
    patch({ familyDistances: fn(familyDistances) });
  const setRoutes = (fn: (r: RouteOverrides) => RouteOverrides) => patch({ routes: fn(routes) });

  // Only the families this model actually contains, so the editor stays the
  // size of the building rather than the size of the dataset.
  const present = useMemo(() => {
    const seen = new Map<MaterialFamily, EolRoute>();
    for (const el of elements)
      for (const m of el.materials) if (!seen.has(m.material.family)) seen.set(m.material.family, eolRoute(m.material));
    return [...seen.entries()].sort((a, b) => FAMILY_LABEL[a[0]].localeCompare(FAMILY_LABEL[b[0]]));
  }, [elements]);

  const distanceOverride = override.trim() === '' ? null : Number(override);
  const validDistance =
    distanceOverride == null || (Number.isFinite(distanceOverride) && distanceOverride >= 0);
  const distance = validDistance ? distanceOverride : null;
  useEffect(() => {
    if (distance !== scenario.distanceOverride) patch({ distanceOverride: distance });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [distance]);

  const a4 = useMemo(
    () => transportTotals(elements, productCarbonKg, mode, distance, emptyReturn, familyDistances),
    [elements, productCarbonKg, mode, distance, emptyReturn, familyDistances],
  );
  const bc = useMemo(
    () => lifecycleTotals(elements, mode, distance, years, emptyReturn, familyDistances, routes),
    [elements, mode, distance, years, emptyReturn, familyDistances, routes],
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

      {present.length > 0 && (
        <details className="rounded-lg border border-stone-200 bg-stone-50 p-2.5">
          <summary className="cursor-pointer text-[11px] font-semibold text-stone-700">
            Supply chain by material — {present.length} families in this model
          </summary>
          <table className="mt-2 w-full text-[11px]">
            <thead>
              <tr className="text-left text-stone-500">
                <th className="font-semibold">Family</th>
                <th className="font-semibold">Haul km</th>
                <th className="font-semibold">End of life</th>
              </tr>
            </thead>
            <tbody>
              {present.map(([family, defaultRoute]) => (
                <tr key={family} className="border-t border-stone-200">
                  <td className="py-1 text-stone-800">{FAMILY_LABEL[family]}</td>
                  <td className="py-1">
                    <input
                      type="number"
                      min={0}
                      value={familyDistances[family] ?? ''}
                      placeholder={String(distanceOverride ?? DEFAULT_DISTANCE_KM[family])}
                      aria-label={`Haul distance for ${FAMILY_LABEL[family]}`}
                      onChange={(e) => {
                        const v = e.target.value.trim();
                        setFamilyDistances((d) => {
                          const next = { ...d };
                          if (v === '') delete next[family];
                          else next[family] = Number(v);
                          return next;
                        });
                      }}
                      className="w-16 rounded border border-stone-300 bg-white px-1.5 py-0.5 text-[11px] text-stone-800 focus:border-emerald-700 focus:outline-none"
                    />
                  </td>
                  <td className="py-1">
                    <select
                      value={routes[family] ?? defaultRoute}
                      aria-label={`End-of-life route for ${FAMILY_LABEL[family]}`}
                      onChange={(e) =>
                        setRoutes((r) => ({ ...r, [family]: e.target.value as EolRoute }))
                      }
                      className="rounded border border-stone-300 bg-white px-1 py-0.5 text-[11px] text-stone-800 focus:border-emerald-700 focus:outline-none"
                    >
                      {(Object.keys(EOL_ROUTE_LABEL) as EolRoute[]).map((r) => (
                        <option key={r} value={r}>
                          {EOL_ROUTE_LABEL[r]}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[10px] leading-relaxed text-stone-500">
            Blank uses the default shown. Setting a family to Reused keeps its stored biogenic
            carbon out of the end-of-life figure — that is the deconstruction decision, stated.
          </p>
        </details>
      )}

      {sourceNote && (
        <p className="text-[11px] leading-relaxed text-stone-600">{sourceNote}</p>
      )}

      {/* The modeller can act on a list of names; they cannot act on a count. */}
      {unspecifiedNames && unspecifiedNames.length > 0 && (
        <details className="rounded-lg border border-amber-200 bg-amber-50 p-2.5">
          <summary className="cursor-pointer text-[11px] font-semibold text-amber-900">
            {unspecifiedNames.length} names say nothing about what the element is made of — show
            them
          </summary>
          <ul className="mt-2 flex flex-col gap-1">
            {unspecifiedNames.map((n) => (
              <li key={n} className="font-mono text-[10px] leading-snug text-amber-900">
                {n}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[10px] leading-relaxed text-amber-800">
            These are placeholders and colours left in the authoring model. No carbon tool can
            assess them — the fix is to assign real materials in Revit and export again.
          </p>
        </details>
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
        &ldquo;Empty return&rdquo; adds the {EMPTY_RETURN_UPLIFT * 100}% for a lorry driving back
        with nothing in it, which ISO 14083 counts and which does not apply to rail or shipping.
        Structure normally outlasts the study period, so B4 falls on the envelope and the linings
        rather than the frame.
      </p>
    </section>
  );
}
