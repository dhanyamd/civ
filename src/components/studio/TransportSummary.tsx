import { useMemo, useState } from 'react';
import { Truck } from 'lucide-react';
import { transportTotals } from '@/lib/quantities';
import {
  DEFAULT_DISTANCE_KM,
  DEFAULT_MODE,
  TRANSPORT_MODES,
  type TransportMode,
} from '@/data/transport';
import { carbon } from '@/lib/format';
import { FAMILY_LABEL, type ElementQuantity } from '@/types/studio';

interface Props {
  elements: ElementQuantity[];
  /** A1–A3 for the whole building, so A4 can be shown in proportion */
  productCarbonKg: number;
}

/**
 * Module A4 — getting the materials to site.
 *
 * Kept visibly apart from the A1–A3 figure above it. That number comes from a
 * published declaration; this one comes from a distance and a mode the user
 * chooses, and presenting them as one total would lend the assumption the
 * credibility of the measurement.
 */
export function TransportSummary({ elements, productCarbonKg }: Props) {
  const [mode, setMode] = useState<TransportMode>(DEFAULT_MODE);
  const [override, setOverride] = useState<string>('');

  const distanceOverride = override.trim() === '' ? null : Number(override);
  const validOverride =
    distanceOverride == null || (Number.isFinite(distanceOverride) && distanceOverride >= 0);

  const totals = useMemo(
    () => transportTotals(elements, productCarbonKg, mode, validOverride ? distanceOverride : null),
    [elements, productCarbonKg, mode, distanceOverride, validOverride],
  );

  if (!elements.length) return null;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4">
      <div className="flex items-center gap-2">
        <Truck className="h-4 w-4 text-stone-500" aria-hidden="true" />
        <h3 className="text-sm font-bold text-stone-900">Transport to site (A4)</h3>
      </div>

      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-bold text-stone-900">{carbon(totals.carbonKg)}</span>
        <span className="text-xs text-stone-600">
          {(totals.shareOfProduct * 100).toFixed(1)}% on top of A1–A3
        </span>
      </div>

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
            inputMode="numeric"
            value={override}
            onChange={(e) => setOverride(e.target.value)}
            placeholder="by family"
            aria-label="Distance to site in kilometres, applied to every material"
            className={`w-24 rounded-lg border bg-white px-2 py-1.5 text-xs font-semibold text-stone-800 focus:outline-none focus:ring-1 ${
              validOverride
                ? 'border-stone-300 focus:border-emerald-700 focus:ring-emerald-700'
                : 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
            }`}
          />
          km to site
        </label>
      </div>

      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-stone-500">
            <th className="font-semibold">Family</th>
            <th className="font-semibold">Distance</th>
            <th className="text-right font-semibold">A4</th>
          </tr>
        </thead>
        <tbody>
          {totals.byFamily.map((f) => (
            <tr key={f.family} className="border-t border-stone-100">
              <td className="py-1 text-stone-800">{FAMILY_LABEL[f.family] ?? f.family}</td>
              <td className="py-1 text-stone-600">
                {distanceOverride ?? DEFAULT_DISTANCE_KM[f.family]} km
              </td>
              <td className="py-1 text-right font-semibold text-stone-900">
                {carbon(f.carbonKg)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="text-[11px] leading-relaxed text-stone-500">
        {TRANSPORT_MODES[mode].factorKgPerTonneKm} kgCO₂e per tonne-km —{' '}
        {TRANSPORT_MODES[mode].source}. A4 is a scenario, not a measured figure: distances default
        to typical Indian sourcing by material family. Enter one distance to apply it to everything.
      </p>
    </section>
  );
}
