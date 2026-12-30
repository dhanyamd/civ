import type { MaterialFamily } from '@/types/studio';

/**
 * Module A4 — transport from the factory gate to the site.
 *
 * A4 is a *scenario*, not a measured property of a material. EN 15978 treats
 * it that way and so does this: the arithmetic is exact, but it rests on a
 * distance and a mode that belong to a particular project, which is why both
 * are shown on screen and can be changed rather than buried in a constant.
 *
 *     A4 = mass in tonnes × distance in km × factor
 *
 * The honest framing matters here. A1–A3 comes from a published declaration;
 * A4 comes from an assumption the user supplies. Adding them into one number
 * without saying which is which would make the evidenced part look like the
 * guessed part, so the UI keeps them separate.
 */

export type TransportMode = 'road-heavy' | 'road-medium' | 'rail' | 'coastal' | 'waterway';

export interface TransportModeSpec {
  label: string;
  /** kgCO2e per tonne-kilometre */
  factorKgPerTonneKm: number;
  source: string;
}

/**
 * India-specific freight factors.
 *
 * Rail is roughly a seventh of road per tonne-km, which is why the mode
 * question usually matters more than the distance question: 300 km by rail
 * costs less carbon than 50 km by truck.
 */
export const TRANSPORT_MODES: Record<TransportMode, TransportModeSpec> = {
  'road-heavy': {
    label: 'Road — heavy truck (>16 t)',
    factorKgPerTonneKm: 0.071,
    source: 'WRI India, India-Specific Road Transport Emission Factors (0.062–0.080 range, midpoint)',
  },
  'road-medium': {
    label: 'Road — medium truck (7.5–16 t)',
    factorKgPerTonneKm: 0.108,
    source: 'WRI India, India-Specific Road Transport Emission Factors (0.095–0.120 range, midpoint)',
  },
  rail: {
    label: 'Rail',
    factorKgPerTonneKm: 0.0095,
    source: 'India GHG Program, Rail Transport Emissions (0.009504 kgCO2/tonne-km)',
  },
  coastal: {
    label: 'Coastal shipping',
    factorKgPerTonneKm: 0.022,
    source: 'Coastal shipping, 15–30 gCO2/tonne-km (midpoint) — CEEW / Smart Freight Centre India',
  },
  waterway: {
    label: 'Inland waterway (barge)',
    factorKgPerTonneKm: 0.031,
    source: 'Barge on inland waterways, 31 gCO2/tonne-km — CE Delft STREAM Freight Transport',
  },
};

/**
 * Air freight is deliberately absent. Construction materials are not flown, and
 * offering the mode would invite a number nobody should be producing. Light
 * commercial vehicles are absent for a different reason: the last-mile tempo is
 * a real part of Indian logistics, but no India-specific published factor was
 * found for it, and guessing one would undo the point of sourcing the rest.
 */

export const DEFAULT_MODE: TransportMode = 'road-heavy';

/**
 * Starting distances by family, in km.
 *
 * These are scenario defaults, not measurements: heavy low-value materials are
 * quarried or cast near the site because hauling them is uneconomic, while
 * steel and glass come from a smaller number of distant plants. They are a
 * starting point to be replaced with the project's real supply chain, and the
 * UI says so.
 */
export const DEFAULT_DISTANCE_KM: Record<MaterialFamily, number> = {
  earth: 20,
  stone: 50,
  masonry: 60,
  concrete: 60,
  timber: 300,
  bamboo: 300,
  insulation: 300,
  finish: 300,
  membrane: 400,
  glass: 500,
  steel: 500,
  metal: 600,
};

/**
 * Empty return running, as ISO 14083 accounts for it.
 *
 * A tipper that delivers aggregate drives back empty, and those kilometres burn
 * fuel for no payload. Surveys put the uplift at 20–40% for road freight, so
 * 30% is the midpoint. Rail, coastal and barge movements are scheduled and
 * backhauled far more efficiently, so the uplift is applied to road only rather
 * than pretending one figure fits every mode.
 */
export const EMPTY_RETURN_UPLIFT = 0.3;

export function emptyReturnApplies(mode: TransportMode): boolean {
  return mode === 'road-heavy' || mode === 'road-medium';
}

/** kgCO2e for moving this mass this far by this mode. */
export function transportCarbonKg(
  massKg: number,
  distanceKm: number,
  mode: TransportMode,
  emptyReturn = false,
): number {
  if (!(massKg > 0) || !(distanceKm > 0)) return 0;
  const uplift = emptyReturn && emptyReturnApplies(mode) ? 1 + EMPTY_RETURN_UPLIFT : 1;
  return (massKg / 1000) * distanceKm * TRANSPORT_MODES[mode].factorKgPerTonneKm * uplift;
}

/** Per-family haul distances the user has set for this project. */
export type DistanceOverrides = Partial<Record<MaterialFamily, number>>;

/**
 * The distance to use for a material.
 *
 * A figure set for the family wins, then a single project-wide figure, then
 * the published default — most specific first, so entering one number for
 * everything still works while a real supply chain can be described properly.
 */
export function distanceFor(
  family: MaterialFamily,
  override: number | null,
  byFamily?: DistanceOverrides,
): number {
  const own = byFamily?.[family];
  if (own != null && own >= 0) return own;
  return override != null && override >= 0 ? override : DEFAULT_DISTANCE_KM[family];
}

export const TRANSPORT_NOTE =
  'A4 is a transport scenario, not a measured figure. Distances default to typical Indian sourcing and should be replaced with the project’s own.';
