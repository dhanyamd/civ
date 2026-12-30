/**
 * Indian supply-and-fix rates, ₹ per kg.
 *
 * Why this is not a currency conversion
 * -------------------------------------
 * Converting a European rate into rupees keeps European wages inside it. The
 * error is not uniform, and it is not small: globally-traded commodities price
 * similarly everywhere, while labour-heavy, locally-made materials do not.
 *
 *     brickwork        €-derived ₹26/kg   vs   DSR ₹3.11/kg    8× too high
 *     AAC block        €-derived ₹18/kg   vs   ₹5.17/kg        3.4× too high
 *     rebar            €-derived ₹97/kg   vs   DSR ₹133.70/kg  38% too low
 *     aluminium        €-derived ₹370/kg  vs   ₹354/kg         about right
 *
 * So brick and block comparisons were being distorted in one direction and
 * reinforcement in the other, which is enough to reverse a cost conclusion.
 *
 * Where the rates come from
 * -------------------------
 * CPWD Delhi Schedule of Rates 2023 (the current civil edition) wherever it
 * rates the item, because that is the document Indian public works actually
 * price against. DSR quotes items of work per m³ or per quintal, so a per-kg
 * figure is derived by dividing by the material's density; every derivation is
 * recorded in `basis` so the arithmetic can be checked rather than trusted.
 *
 * What these rates are NOT
 * ------------------------
 * Delhi rates at a 2023 base. Indian states each publish their own Schedule of
 * Rates and they differ materially; CPWD also issues a cost index to move a
 * base-year rate to a location and date. A real estimate uses the project's own
 * SOR, and the UI says so rather than implying a national price.
 */

export interface IndiaCostRecord {
  materialId: string;
  /** supply-and-fix, rupees per kilogram */
  inrPerKg: number;
  /** the published rate and how a per-kg figure was reached */
  basis: string;
  source: string;
  /** set when the rate stands in for a product DSR does not price separately */
  approximate?: string;
}

export const INDIA_COST_SOURCE = 'CPWD Delhi Schedule of Rates 2023 and Indian market rates';

export const INDIA_COST_BASE_YEAR = '2023 (Delhi base)';

export const INDIA_COST_RECORDS: IndiaCostRecord[] = [
  {
    materialId: 'rebar-virgin',
    inrPerKg: 133.7,
    basis: 'DSR 2023 steel reinforcement, ₹133.70/kg — an item rate including cutting, bending, binding wire and placing',
    source: 'CPWD DSR 2023',
  },
  {
    materialId: 'rebar-eaf',
    inrPerKg: 133.7,
    basis: 'as DSR 2023 steel reinforcement',
    source: 'CPWD DSR 2023',
    approximate: 'the schedule does not price reinforcement by steelmaking route',
  },
  {
    materialId: 'steel-section-virgin',
    inrPerKg: 117.35,
    basis: 'DSR 2023 steel work, ₹117.35/kg — fabricated and erected',
    source: 'CPWD DSR 2023',
  },
  {
    materialId: 'steel-section-eaf',
    inrPerKg: 117.35,
    basis: 'as DSR 2023 steel work',
    source: 'CPWD DSR 2023',
    approximate: 'the schedule does not price sections by steelmaking route',
  },
  {
    materialId: 'concrete-c3240-cem1',
    inrPerKg: 3.39,
    basis: 'DSR 2023 cement concrete 1:1.5:3 at ₹8,127.80/m³ ÷ 2400 kg/m³',
    source: 'CPWD DSR 2023',
  },
  {
    materialId: 'concrete-c3240-ggbs30',
    inrPerKg: 3.39,
    basis: 'as the 1:1.5:3 mix above',
    source: 'CPWD DSR 2023',
    approximate: 'the schedule does not rate blended-cement concrete separately',
  },
  {
    materialId: 'brick-common',
    inrPerKg: 3.11,
    basis: 'DSR 2023 brickwork in cement mortar at ₹5,980/m³ ÷ 1920 kg/m³ of masonry',
    source: 'CPWD DSR 2023',
  },
  {
    materialId: 'block-aac',
    inrPerKg: 5.17,
    basis: 'market ₹2,400–4,000/m³ (midpoint ₹3,100) ÷ 600 kg/m³',
    source: 'Indian AAC market rates, 2026',
  },
  {
    materialId: 'aluminium-primary',
    inrPerKg: 354,
    basis: 'aluminium window section ₹345–364/kg across Delhi, Mumbai and Chennai',
    source: 'Indian market rates, 2026',
  },
  {
    materialId: 'glass-igu',
    inrPerKg: 90,
    basis: 'double-glazed unit ₹180–320/sq ft (midpoint ₹250 = ₹2,691/m²) ÷ ~30 kg/m² for two 6 mm panes',
    source: 'Indian market rates, 2026',
  },
  {
    materialId: 'lime-plaster',
    inrPerKg: 9,
    basis: 'cement plaster ₹15–25/sq ft (midpoint ₹20 = ₹215/m²) ÷ 24 kg/m² for 12 mm at 2000 kg/m³',
    source: 'Indian market rates, 2026',
    approximate: 'rated as cement plaster, the common Indian render, not a pure lime plaster',
  },
];

export const INDIA_COST_COVERAGE = INDIA_COST_RECORDS.length;
