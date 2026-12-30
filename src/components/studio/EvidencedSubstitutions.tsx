import { useMemo, useState } from 'react';
import { BadgeCheck, CircleDashed } from 'lucide-react';
import { substitutionsFromPool, type Scenario } from '@/lib/quantities';
import { carbonDelta, moneyDelta, type CurrencyCode } from '@/lib/format';
import { eolRoute, replacementCount, serviceLifeYears } from '@/data/lifecycle';
import type { Substitution } from '@/types/studio';
import type { MaterialQuantity } from '@/types/studio';

interface Props {
  currentQ: MaterialQuantity;
  /** which pool this material may be swapped within */
  swapGroup: string;
  buildingCarbonKg: number;
  currency: CurrencyCode;
  scenario: Scenario;
}

/**
 * Why an option's whole-life figure disagrees with its factory-gate one.
 *
 * This is the question the numbers provoke and cannot answer by themselves:
 * CLT can show a three-tonne saving at A1–A3 and still be worse over sixty
 * years, because the carbon stored in the timber is handed back when it is
 * landfilled. Printing both figures without saying why invites the reader to
 * assume one of them is wrong.
 */
function disagreementNote(option: Substitution, scenario: Scenario, years: number): string | null {
  const betterAtGate = option.carbonDeltaKg < 0;
  const worseOverLife = option.wholeLifeDeltaKg > 0;
  const worseAtGate = option.carbonDeltaKg > 0;
  const betterOverLife = option.wholeLifeDeltaKg < 0;
  if (!(betterAtGate && worseOverLife) && !(worseAtGate && betterOverLife)) return null;

  const spec = option.material;
  const stores = (spec.biogenicPerKg ?? 0) < 0;
  const route = eolRoute(spec, scenario.routes);
  const replacements = replacementCount(spec, years);

  if (betterAtGate && worseOverLife) {
    if (stores && route !== 'reused') {
      return `Lower to make, higher over its life: the carbon stored in it returns to atmosphere when it goes to ${route === 'incinerated' ? 'incineration' : 'landfill'}. Set this family to Reused and it changes.`;
    }
    if (replacements > 0) {
      return `Lower to make, higher over its life: it lasts about ${serviceLifeYears(spec)} years, so it is replaced ${replacements === 1 ? 'once' : `${replacements} times`} in ${years}.`;
    }
    return 'Lower to make, higher over its life, once delivery and disposal are counted.';
  }
  return 'Higher to make, lower over its life: it lasts longer or disposes of more cleanly than what is there now.';
}

/**
 * Substitutions taken from the carbon dataset rather than from the model.
 *
 * Every figure here is this element's own volume multiplied by a published
 * factor, so it is auditable and identical between runs. That makes it the
 * complement to the model's suggestions below: those range wider but cite
 * nothing, these are narrower but can be traced to an EPD.
 *
 * The EPD-only filter is exposed rather than applied silently — a short list
 * should explain itself, otherwise it reads as the tool having no answer.
 */
export function EvidencedSubstitutions({
  currentQ,
  swapGroup,
  buildingCarbonKg,
  currency,
  scenario,
}: Props) {
  const [epdOnly, setEpdOnly] = useState(true);

  const evidenced = useMemo(
    () => substitutionsFromPool(currentQ, swapGroup, buildingCarbonKg, true, scenario),
    [currentQ, swapGroup, buildingCarbonKg, scenario],
  );
  const everything = useMemo(
    () => substitutionsFromPool(currentQ, swapGroup, buildingCarbonKg, false, scenario),
    [currentQ, swapGroup, buildingCarbonKg, scenario],
  );

  const shown = epdOnly ? evidenced : everything;
  const withheld = everything.length - evidenced.length;

  if (everything.length === 0) return null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-bold text-stone-900">Alternatives from the dataset</h3>
          <span className="text-xs text-stone-500">
            {shown.length} option{shown.length === 1 ? '' : 's'}
          </span>
        </div>
        {/* The question "what am I looking at" arrives at the heading, not at
            the footnote, so it is answered here as well. */}
        <p className="text-xs leading-relaxed text-stone-600">
          Materials that could replace{' '}
          <span className="font-semibold text-stone-800">
            {currentQ.material.short.toLowerCase()}
          </span>{' '}
          in this element, at the same volume. Ranked by the change in carbon over the whole life
          of the building, best first.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        {shown.map((option) => (
          <div
            key={option.id}
            className="flex flex-col gap-2 rounded-xl border border-stone-200 bg-white p-3"
          >
            <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-stone-900">{option.material.short}</span>
              <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                {option.material.dataQuality === 'epd' && (
                  <>
                    <BadgeCheck className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                    Verified EPD
                  </>
                )}
                {option.material.dataQuality === 'database' && (
                  <>
                    <BadgeCheck className="h-3 w-3 text-sky-700" aria-hidden="true" />
                    India LCA database
                  </>
                )}
                {option.material.dataQuality === 'estimate' && (
                  <>
                    <CircleDashed className="h-3 w-3 text-amber-600" aria-hidden="true" />
                    Estimate
                  </>
                )}
              </span>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
              <span
                className={`text-sm font-bold ${
                  option.wholeLifeDeltaKg < 0 ? 'text-emerald-700' : 'text-stone-700'
                }`}
              >
                {carbonDelta(option.wholeLifeDeltaKg)}
              </span>
              <span className="text-[10px] text-stone-500">
                A1–A3 {carbonDelta(option.carbonDeltaKg)}
              </span>
              <span className="text-xs text-stone-500">
                {moneyDelta(option.costDeltaUsd, currency)}
              </span>
            </div>
            </div>
            {(() => {
              const note = disagreementNote(option, scenario, scenario.studyPeriodYears);
              return note ? (
                <p className="rounded-md bg-amber-50 px-2 py-1.5 text-[11px] leading-relaxed text-amber-900">
                  {note}
                </p>
              ) : null;
            })()}
          </div>
        ))}
      </div>

      {withheld > 0 && (
        <button
          type="button"
          onClick={() => setEpdOnly((v) => !v)}
          className="self-start text-xs font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
        >
          {epdOnly
            ? `Show ${withheld} more without a published EPD`
            : 'Show only materials with a published EPD'}
        </button>
      )}

      <p className="text-xs leading-relaxed text-stone-500">
        The large figure is the change in <strong>whole-life</strong> carbon: making the material,
        delivering it, wasting some on site, replacing it when it wears out, and disposing of it.
        The small figure is <strong>A1–A3</strong> — making it only. Negative means a saving against
        what is in the element now, at the same volume. Where the two disagree, the row says why.
      </p>
    </section>
  );
}
