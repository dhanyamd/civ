import { useMemo, useState } from 'react';
import { BadgeCheck, CircleDashed } from 'lucide-react';
import { substitutionsFor } from '@/lib/quantities';
import { carbonDelta, moneyDelta, type CurrencyCode } from '@/lib/format';
import type { ElementQuantity } from '@/types/studio';

interface Props {
  elementQ: ElementQuantity;
  currentMaterialId: string;
  buildingCarbonKg: number;
  currency: CurrencyCode;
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
  elementQ,
  currentMaterialId,
  buildingCarbonKg,
  currency,
}: Props) {
  const [epdOnly, setEpdOnly] = useState(true);

  const evidenced = useMemo(
    () => substitutionsFor(elementQ, currentMaterialId, buildingCarbonKg, true),
    [elementQ, currentMaterialId, buildingCarbonKg],
  );
  const everything = useMemo(
    () => substitutionsFor(elementQ, currentMaterialId, buildingCarbonKg, false),
    [elementQ, currentMaterialId, buildingCarbonKg],
  );

  const shown = epdOnly ? evidenced : everything;
  const withheld = everything.length - evidenced.length;

  if (everything.length === 0) return null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-bold text-stone-900">From the carbon dataset</h3>
        <span className="text-xs text-stone-500">
          {shown.length} option{shown.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {shown.map((option) => (
          <div
            key={option.id}
            className="flex items-start justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3"
          >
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
                  option.carbonDeltaKg < 0 ? 'text-emerald-700' : 'text-stone-700'
                }`}
              >
                {carbonDelta(option.carbonDeltaKg)}
              </span>
              <span className="text-xs text-stone-500">
                {moneyDelta(option.costDeltaUsd, currency)}
              </span>
            </div>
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
        Compared at the same volume this element already occupies. Figures come from the dataset,
        not from the model.
      </p>
    </section>
  );
}
