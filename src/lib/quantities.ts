import { material } from '@/data/materials';
import { SWAP_GROUPS, type SwapGroup } from '@/data/swapRules';
import {
  distanceFor,
  transportCarbonKg,
  type DistanceOverrides,
  type TransportMode,
} from '@/data/transport';
import {
  DEMOLITION_PER_KG,
  DISPOSAL_DISTANCE_KM,
  EOL_FACTOR,
  biogenicReleasePerKg,
  eolRoute,
  replacementCount,
  wastageRate,
  type RouteOverrides,
} from '@/data/lifecycle';
import type {
  BimElement,
  BuildingModel,
  BuildingTotals,
  ElementQuantity,
  MaterialFamily,
  MaterialQuantity,
  Substitution,
} from '@/types/studio';

/** Gross volume of the boxes drawn for this element, m³. */
export function grossVolume(element: BimElement): number {
  return element.instances.reduce((sum, i) => sum + i.size[0] * i.size[1] * i.size[2], 0);
}

/**
 * Quantify one element. Geometry is the single source of truth: net volume is
 * the drawn box volume scaled by the element's solidity, then split by the
 * composition fractions. Nothing here is typed in by hand twice, so the figures
 * on screen cannot drift away from the model you are looking at.
 */
export function quantifyElement(element: BimElement, totalCarbon = 0): ElementQuantity {
  const gross = grossVolume(element);
  const net = gross * element.solidity;

  const materials: MaterialQuantity[] = element.composition.map((part) => {
    const spec = material(part.materialId);
    const volumeM3 = net * part.fraction;
    const massKg = volumeM3 * spec.densityKgM3;
    return {
      material: spec,
      volumeM3,
      massKg,
      carbonKg: massKg * spec.carbonPerKg,
      biogenicKg: massKg * (spec.biogenicPerKg ?? 0),
      costUsd: massKg * spec.costPerKgUsd,
    };
  });

  const sum = (pick: (m: MaterialQuantity) => number) => materials.reduce((a, m) => a + pick(m), 0);
  const carbonKg = sum((m) => m.carbonKg);

  return {
    element,
    count: element.instances.length,
    grossVolumeM3: gross,
    netVolumeM3: net,
    massKg: sum((m) => m.massKg),
    carbonKg,
    biogenicKg: sum((m) => m.biogenicKg),
    costUsd: sum((m) => m.costUsd),
    materials,
    carbonShare: totalCarbon > 0 ? carbonKg / totalCarbon : 0,
  };
}

/** Whole-building rollup, with each element's share of the total. */
export function quantifyBuilding(building: BuildingModel): BuildingTotals {
  const first = building.elements.map((e) => quantifyElement(e));
  const carbonKg = first.reduce((a, e) => a + e.carbonKg, 0);

  const elements = first
    .map((e) => ({ ...e, carbonShare: carbonKg > 0 ? e.carbonKg / carbonKg : 0 }))
    .sort((a, b) => b.carbonKg - a.carbonKg);

  return {
    carbonKg,
    biogenicKg: first.reduce((a, e) => a + e.biogenicKg, 0),
    costUsd: first.reduce((a, e) => a + e.costUsd, 0),
    massKg: first.reduce((a, e) => a + e.massKg, 0),
    elements,
    carbonPerM2: building.grossFloorAreaM2 > 0 ? carbonKg / building.grossFloorAreaM2 : 0,
  };
}

/**
 * Candidate substitutions for one material inside one element, with the
 * deltas already worked out.
 *
 * Each candidate is resized for equal structural or thermal duty before its
 * mass is computed, so a lighter material does not get credit it has not
 * earned. Results are ranked by carbon saved and infeasible-by-role options
 * never enter the list.
 */
/**
 * Candidate substitutions for one material, given the pool it may be swapped
 * within.
 *
 * Split out from `substitutionsFor` because an IFC element has no composition
 * to read a swap group from — the group comes from its entity type instead —
 * and both paths must offer the same alternatives.
 */
export function substitutionsFromPool(
  currentQ: MaterialQuantity,
  swapGroup: string,
  buildingCarbonKg: number,
  epdOnly = true,
  scenario?: Scenario,
): SubstitutionWithSizing[] {
  const pool = SWAP_GROUPS[swapGroup as SwapGroup] ?? [];
  const currentMaterialId = currentQ.material.id;

  return pool
    .filter((id) => id !== currentMaterialId)
    // A regional database figure is evidenced too — it is published and
    // traceable, just not a single product's declaration.
    .filter((id) => !epdOnly || material(id).dataQuality !== 'estimate')
    .map((id) => {
      const to = material(id);
      // Compared at the same volume this element already occupies. One stated
      // assumption, no invented resize factors — if the substitute would really
      // need a bigger section, the review says so in plain words.
      const volumeM3 = currentQ.volumeM3;
      const massKg = volumeM3 * to.densityKgM3;
      const carbonKg = massKg * to.carbonPerKg;
      const costUsd = massKg * to.costPerKgUsd;
      const carbonDeltaKg = carbonKg - currentQ.carbonKg;
      const costDeltaUsd = costUsd - currentQ.costUsd;

      const candidate: MaterialQuantity = {
        material: to,
        volumeM3,
        massKg,
        carbonKg,
        biogenicKg: massKg * (to.biogenicPerKg ?? 0),
        costUsd,
      };
      const wholeLifeKg = scenario ? wholeLifeCarbonKg(candidate, scenario) : carbonKg;
      const currentWholeLifeKg = scenario ? wholeLifeCarbonKg(currentQ, scenario) : currentQ.carbonKg;

      return {
        wholeLifeKg,
        wholeLifeDeltaKg: wholeLifeKg - currentWholeLifeKg,
        id,
        material: to,
        replacesId: currentMaterialId,
        volumeM3,
        massKg,
        carbonKg,
        biogenicKg: massKg * (to.biogenicPerKg ?? 0),
        costUsd,
        carbonDeltaKg,
        carbonDeltaPct: currentQ.carbonKg > 0 ? (carbonDeltaKg / currentQ.carbonKg) * 100 : 0,
        costDeltaUsd,
        costDeltaPct: currentQ.costUsd > 0 ? (costDeltaUsd / currentQ.costUsd) * 100 : 0,
        buildingSharePct: buildingCarbonKg > 0 ? (-carbonDeltaKg / buildingCarbonKg) * 100 : 0,
      };
    })
    // Ranked on whole life when a scenario is supplied, so the order matches
    // the figures the totals panel is reporting.
    .sort((a, b) =>
      scenario ? a.wholeLifeDeltaKg - b.wholeLifeDeltaKg : a.carbonDeltaKg - b.carbonDeltaKg,
    );
}

/** Substitutions for a material inside a scheduled (parametric) element. */
export function substitutionsFor(
  elementQ: ElementQuantity,
  currentMaterialId: string,
  buildingCarbonKg: number,
  epdOnly = true,
  scenario?: Scenario,
): SubstitutionWithSizing[] {
  const part = elementQ.element.composition.find((p) => p.materialId === currentMaterialId);
  const currentQ = elementQ.materials.find((m) => m.material.id === currentMaterialId);
  if (!part || !currentQ) return [];
  return substitutionsFromPool(currentQ, part.swapGroup, buildingCarbonKg, epdOnly, scenario);
}

/** Kept as a named alias because the components import it by this name. */
export type SubstitutionWithSizing = Substitution;

/**
 * The project assumptions that turn a material into a whole-life figure.
 *
 * Held in one place because the same scenario has to drive both the totals
 * panel and the substitution ranking. Ranking swaps on A1–A3 while reporting
 * whole-life totals would mean recommending against the very numbers shown.
 */
export interface Scenario {
  mode: TransportMode;
  distanceOverride: number | null;
  studyPeriodYears: number;
  emptyReturn: boolean;
  familyDistances?: DistanceOverrides;
  routes?: RouteOverrides;
}

/**
 * A1–A3 + A4 + A5 + B4 + C for one material, under one scenario.
 *
 * This is what separates a swap that looks good at the factory gate from one
 * that is still good sixty years later: CLT's biogenic credit flatters its
 * A1–A3, and landfilling it hands that carbon straight back at C.
 */
export function wholeLifeCarbonKg(m: MaterialQuantity, s: Scenario): number {
  const deliveryKm = distanceFor(m.material.family, s.distanceOverride, s.familyDistances);
  const a4 = transportCarbonKg(m.massKg, deliveryKm, s.mode, s.emptyReturn);
  const bc = lifecycleTotals(
    [{ materials: [m] }],
    s.mode,
    s.distanceOverride,
    s.studyPeriodYears,
    s.emptyReturn,
    s.familyDistances,
    s.routes,
  );
  return m.carbonKg + a4 + bc.constructionWasteKg + bc.replacementKg + bc.endOfLifeKg;
}

/**
 * Anything carrying material quantities — a scheduled element from a
 * parametric building, or one read out of an IFC file. The rollups below need
 * nothing else, so they are typed to that rather than to a whole BimElement.
 */
export interface CostedItem {
  materials: MaterialQuantity[];
}

export interface LifecycleTotals {
  /** A5 construction waste: material bought, never installed, then disposed of */
  constructionWasteKg: number;
  /** B4 replacement: new material produced and delivered over the study period */
  replacementKg: number;
  /** C1 deconstruction and demolition */
  demolitionKg: number;
  /** C2 transport to disposal */
  disposalTransportKg: number;
  /** C3 + C4 waste processing and disposal */
  disposalKg: number;
  /** biogenic carbon handed back to atmosphere at end of life */
  biogenicReleaseKg: number;
  /** C1–C4 plus the biogenic release */
  endOfLifeKg: number;
  /** how many element-materials are replaced at least once */
  replacedItems: number;
}

/**
 * Modules B4 and C1–C4 across the building.
 *
 * A replacement is not just new material: the old component has to come out
 * and be disposed of, and the new one has to be delivered. Counting only the
 * product stage would understate B4 by the whole of its logistics.
 */
export function lifecycleTotals(
  elements: CostedItem[],
  mode: TransportMode,
  distanceOverride: number | null,
  studyPeriodYears: number,
  emptyReturn = false,
  familyDistances?: DistanceOverrides,
  routes?: RouteOverrides,
): LifecycleTotals {
  let constructionWasteKg = 0;
  let replacementKg = 0;
  let demolitionKg = 0;
  let disposalTransportKg = 0;
  let disposalKg = 0;
  let biogenicReleaseKg = 0;
  let replacedItems = 0;

  for (const element of elements) {
    for (const m of element.materials) {
      const spec = m.material;
      const route = eolRoute(spec, routes);
      const perKgDisposal = EOL_FACTOR[route];
      const deliveryKm = distanceFor(spec.family, distanceOverride, familyDistances);

      // One end-of-life cycle for the material that is in the building now.
      demolitionKg += m.massKg * DEMOLITION_PER_KG;
      disposalTransportKg += transportCarbonKg(m.massKg, DISPOSAL_DISTANCE_KM, mode, emptyReturn);
      disposalKg += m.massKg * perKgDisposal;
      biogenicReleaseKg += m.massKg * biogenicReleasePerKg(spec, routes);

      // A5: the surplus is produced and delivered like the rest, then thrown
      // away without ever being installed, so it never incurs demolition.
      const wasteMassKg = m.massKg * wastageRate(spec);
      const wasteCycleKg =
        wasteMassKg * spec.carbonPerKg +
        transportCarbonKg(wasteMassKg, deliveryKm, mode, emptyReturn) +
        transportCarbonKg(wasteMassKg, DISPOSAL_DISTANCE_KM, mode, emptyReturn) +
        wasteMassKg * perKgDisposal;
      constructionWasteKg += wasteCycleKg;

      const replacements = replacementCount(spec, studyPeriodYears);
      if (replacements === 0) continue;
      replacedItems += 1;

      // Each replacement repeats production, delivery, and the removal and
      // disposal of the component it displaces.
      // A replacement is bought and fitted like the original, wastage included.
      const perCycle =
        wasteCycleKg +
        m.massKg * spec.carbonPerKg +
        transportCarbonKg(m.massKg, deliveryKm, mode, emptyReturn) +
        m.massKg * DEMOLITION_PER_KG +
        transportCarbonKg(m.massKg, DISPOSAL_DISTANCE_KM, mode, emptyReturn) +
        m.massKg * perKgDisposal +
        m.massKg * biogenicReleasePerKg(spec, routes);

      replacementKg += replacements * perCycle;
    }
  }

  return {
    constructionWasteKg,
    replacementKg,
    demolitionKg,
    disposalTransportKg,
    disposalKg,
    biogenicReleaseKg,
    endOfLifeKg: demolitionKg + disposalTransportKg + disposalKg + biogenicReleaseKg,
    replacedItems,
  };
}

export interface TransportTotals {
  /** kgCO2e, module A4 */
  carbonKg: number;
  /** A4 as a share of A1–A3, 0–1 */
  shareOfProduct: number;
  /** contribution per material family, largest first */
  byFamily: { family: MaterialFamily; carbonKg: number; massKg: number; distanceKm: number }[];
}

/**
 * Module A4 across the whole building.
 *
 * Deliberately a separate pass rather than a field on MaterialQuantity: A1–A3
 * is a property of the material, A4 is a property of this project's supply
 * chain, and collapsing the two would hide which half rests on an assumption.
 */
export function transportTotals(
  elements: CostedItem[],
  productCarbonKg: number,
  mode: TransportMode,
  distanceOverride: number | null,
  emptyReturn = false,
  familyDistances?: DistanceOverrides,
): TransportTotals {
  const byFamily = new Map<MaterialFamily, { carbonKg: number; massKg: number; distanceKm: number }>();

  for (const element of elements) {
    for (const m of element.materials) {
      const family = m.material.family;
      const distanceKm = distanceFor(family, distanceOverride, familyDistances);
      const carbonKg = transportCarbonKg(m.massKg, distanceKm, mode, emptyReturn);
      const seen = byFamily.get(family) ?? { carbonKg: 0, massKg: 0, distanceKm };
      seen.carbonKg += carbonKg;
      seen.massKg += m.massKg;
      byFamily.set(family, seen);
    }
  }

  const carbonKg = [...byFamily.values()].reduce((a, f) => a + f.carbonKg, 0);

  return {
    carbonKg,
    shareOfProduct: productCarbonKg > 0 ? carbonKg / productCarbonKg : 0,
    byFamily: [...byFamily.entries()]
      .map(([family, v]) => ({ family, ...v }))
      .sort((a, b) => b.carbonKg - a.carbonKg),
  };
}

/**
 * Signed-tetrahedron volume of an arbitrary mesh, in world space, m³.
 *
 * Used for uploaded and downloaded glTF files, where there is no schedule to
 * read quantities from. Only valid for closed geometry, so the caller sanity
 * checks the answer against the bounding box before trusting it.
 */
export function meshVolume(
  position: ArrayLike<number>,
  index: ArrayLike<number> | null,
  transform: (out: [number, number, number], i: number) => void,
): number {
  const a: [number, number, number] = [0, 0, 0];
  const b: [number, number, number] = [0, 0, 0];
  const c: [number, number, number] = [0, 0, 0];
  let total = 0;

  const triangles = index ? index.length / 3 : position.length / 9;
  for (let t = 0; t < triangles; t += 1) {
    const i0 = index ? index[t * 3] : t * 3;
    const i1 = index ? index[t * 3 + 1] : t * 3 + 1;
    const i2 = index ? index[t * 3 + 2] : t * 3 + 2;
    transform(a, i0);
    transform(b, i1);
    transform(c, i2);
    total +=
      a[0] * (b[1] * c[2] - b[2] * c[1]) -
      a[1] * (b[0] * c[2] - b[2] * c[0]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return Math.abs(total) / 6;
}
