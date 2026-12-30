import type { MaterialFamily, MaterialSpec } from '@/types/studio';

/**
 * Modules B4 and C1–C4 — replacement, and the end of the building's life.
 *
 * These are the softest numbers in this app and are presented as such. A1–A3
 * is a measured property of a material; B and C depend on how long a component
 * is kept and what is done with it afterwards, neither of which is a property
 * of the material at all. EN 15978 calls these scenarios, and every input here
 * is adjustable rather than fixed.
 *
 * Coverage is total by construction: every material resolves through a family
 * default, with an override only where a specific product clearly differs. No
 * material can fall through without a service life or a disposal route.
 *
 * The biogenic reckoning
 * ---------------------
 * This is the part worth reading twice. A CLT panel is credited with −1.64
 * kgCO2e/kg of stored biogenic carbon at A1–A3. That carbon does not stay
 * stored: when the panel is landfilled or burnt it goes back to atmosphere, and
 * EN 15804 accounts for it leaving the system at end of life. Reporting the
 * credit without the release would make timber look permanently negative, which
 * it is not. So C reports the release explicitly, and only reuse defers it.
 */

/** RICS default reference study period for a building, in years. */
export const REFERENCE_STUDY_PERIOD_YEARS = 60;

/* ---------------------------------------------------------------------------
 * Service life
 * ------------------------------------------------------------------------ */

/**
 * Typical service lives by family, in years.
 *
 * Structure is specified to outlast the study period, so it is never replaced
 * and B4 is zero for it. What actually gets replaced is the envelope and the
 * finishes — which is why B4 lands almost entirely on membranes, sealed
 * glazing units and linings rather than on the frame.
 */
const SERVICE_LIFE_BY_FAMILY: Record<MaterialFamily, number> = {
  steel: 60,
  concrete: 60,
  masonry: 60,
  earth: 60,
  stone: 80,
  timber: 60,
  bamboo: 50,
  glass: 35,
  metal: 50,
  insulation: 60,
  membrane: 30,
  finish: 40,
};

/** Products whose service life departs from their family's. */
const SERVICE_LIFE_OVERRIDE: Record<string, number> = {
  // Envelope components exposed to weather, not the structure behind them
  'timber-rainscreen': 40,
  'zinc-standing-seam': 60,
  'clay-tile': 60,
  'slate-natural': 80,
  'fibre-cement': 50,
  'green-roof-substrate': 30,
  // A sealed unit fails at its edge seal long before the glass does
  'glass-igu': 35,
  'glass-igu-recycled': 35,
  // Linings and renders are renewed with the fit-out
  plasterboard: 40,
  'lime-plaster': 50,
  'screed-sand-cement': 60,
  // Profiled sheet is an envelope product, not structure: it weathers and is
  // recoated or replaced long before the frame behind it is touched.
  'steel-sheet-galv': 40,
  // Reclaimed stock is already proven durable
  'steel-reused': 60,
  'timber-reclaimed': 60,
};

export function serviceLifeYears(spec: MaterialSpec): number {
  return SERVICE_LIFE_OVERRIDE[spec.id] ?? SERVICE_LIFE_BY_FAMILY[spec.family];
}

/**
 * How many times a component is replaced within the study period.
 *
 * A component lasting exactly as long as the building is never replaced, so
 * this is a ceiling minus one rather than a simple division.
 */
export function replacementCount(spec: MaterialSpec, studyPeriodYears: number): number {
  const life = serviceLifeYears(spec);
  if (!(life > 0)) return 0;
  return Math.max(0, Math.ceil(studyPeriodYears / life) - 1);
}

/* ---------------------------------------------------------------------------
 * End of life
 * ------------------------------------------------------------------------ */

export type EolRoute = 'recycled' | 'inert-fill' | 'landfill' | 'incinerated' | 'reused';

export const EOL_ROUTE_LABEL: Record<EolRoute, string> = {
  recycled: 'Recycled',
  'inert-fill': 'Crushed for fill',
  landfill: 'Landfill',
  incinerated: 'Incinerated',
  reused: 'Reused',
};

/**
 * C3 + C4 processing and disposal, kgCO2e per kg.
 *
 * Incineration is the outlier and deservedly so: burning a fossil-derived
 * polymer converts its carbon straight to CO2, which is far larger than any
 * sorting or haulage impact. Mineral routes are dominated by crushing energy.
 */
export const EOL_FACTOR: Record<EolRoute, number> = {
  reused: 0.005,
  recycled: 0.013,
  'inert-fill': 0.013,
  landfill: 0.013,
  // Polystyrene is ~92% carbon by mass; complete combustion gives ~3.4 kgCO2/kg
  incinerated: 3.4,
};

const EOL_BY_FAMILY: Record<MaterialFamily, EolRoute> = {
  steel: 'recycled',
  metal: 'recycled',
  glass: 'recycled',
  concrete: 'inert-fill',
  masonry: 'inert-fill',
  stone: 'inert-fill',
  earth: 'landfill',
  timber: 'landfill',
  bamboo: 'landfill',
  insulation: 'landfill',
  finish: 'landfill',
  membrane: 'incinerated',
};

const EOL_OVERRIDE: Record<string, EolRoute> = {
  // Designed for disassembly, or already proven to survive one life
  'steel-reused': 'reused',
  'timber-reclaimed': 'reused',
  // Fossil-derived polymers are burnt rather than buried in most schemes
  eps: 'incinerated',
  // Earth-based products return to ground with no processing burden
  'rammed-earth': 'inert-fill',
  ceb: 'inert-fill',
  'green-roof-substrate': 'inert-fill',
};

/** A route the user has chosen for a whole family, overriding the defaults. */
export type RouteOverrides = Partial<Record<MaterialFamily, EolRoute>>;

/**
 * The disposal route for a material.
 *
 * A project committed to deconstruction can say so, and that choice outranks
 * both the per-product default and the family one — it is a decision about
 * this building, not a property of the material.
 */
export function eolRoute(spec: MaterialSpec, overrides?: RouteOverrides): EolRoute {
  return overrides?.[spec.family] ?? EOL_OVERRIDE[spec.id] ?? EOL_BY_FAMILY[spec.family];
}

/** C1 deconstruction and demolition, kgCO2e per kg of material removed. */
export const DEMOLITION_PER_KG = 0.0034;

/** Default haul to a processing or disposal site, km (module C2). */
export const DISPOSAL_DISTANCE_KM = 30;

/**
 * Biogenic carbon returned to atmosphere at end of life, kgCO2e per kg.
 *
 * `biogenicPerKg` is stored negative as a credit. Everything except reuse
 * hands that carbon back, so the release is its magnitude. Reuse defers it to
 * the next building rather than cancelling it.
 */
export function biogenicReleasePerKg(spec: MaterialSpec, overrides?: RouteOverrides): number {
  const stored = spec.biogenicPerKg ?? 0;
  if (stored >= 0) return 0;
  return eolRoute(spec, overrides) === 'reused' ? 0 : -stored;
}

/* ---------------------------------------------------------------------------
 * Module A5 — the construction site
 * ------------------------------------------------------------------------ */

/**
 * Material wastage on site, as a fraction of the quantity installed.
 *
 * Ordering is never exact. Offcuts, breakages, over-supply and damaged stock
 * all mean more material is bought than ends up in the building, and the
 * carbon of that surplus is real. RICS publishes default rates and they vary
 * by an order of magnitude: a steel frame is cut to length in a factory and
 * wastes 1%, while plasterboard is cut on site and wastes 10%.
 *
 * Rates follow the RICS Whole Life Carbon Assessment defaults, which draw on
 * WRAP's Net Waste Tool. They are scenario figures like everything in B and C,
 * not a property of the material.
 */
const WASTAGE_BY_FAMILY: Record<MaterialFamily, number> = {
  steel: 0.01,
  concrete: 0.05,
  masonry: 0.08,
  earth: 0.05,
  stone: 0.08,
  timber: 0.05,
  bamboo: 0.05,
  glass: 0.03,
  metal: 0.03,
  insulation: 0.08,
  membrane: 0.05,
  finish: 0.1,
};

/** Products RICS rates separately from their family. */
const WASTAGE_OVERRIDE: Record<string, number> = {
  // Cut and bent to a schedule, but still wasted at 5% per RICS
  'rebar-virgin': 0.05,
  'rebar-eaf': 0.05,
  'basalt-rebar': 0.05,
  // Cast in a factory to exact dimensions
  'precast-concrete-panel': 0.01,
  'grc-panel': 0.01,
  // Sprayed concrete rebounds off the face
  shotcrete: 0.1,
  // Boards cut on site around every opening
  plasterboard: 0.1,
  'gypsum-panel': 0.1,
  'phosphogypsum-panel': 0.1,
};

export function wastageRate(spec: MaterialSpec): number {
  return WASTAGE_OVERRIDE[spec.id] ?? WASTAGE_BY_FAMILY[spec.family];
}

/**
 * A5a — site activities such as plant, temporary works and site energy — is
 * not included. It scales with construction value or floor area rather than
 * with the materials, and an IFC file supplies neither, so reporting a figure
 * for it would mean inventing the input it depends on.
 */
export const A5_EXCLUDES_SITE_ACTIVITIES = true;
