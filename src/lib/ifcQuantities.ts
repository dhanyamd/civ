import * as THREE from 'three';
import { matchIfcMaterial } from '@/lib/ifcMaterialMap';
import { approximateVolume } from '@/lib/meshGeometry';
import type { LoadedIfc } from '@/lib/ifcLoader';
import type { MaterialQuantity } from '@/types/studio';

/**
 * Whole-model quantities for a real IFC file, so the lifecycle panels work on
 * an uploaded building and not only on the parametric ones.
 *
 * Both halves come out of the file itself: the material is the string the
 * engineer wrote, and the volume is measured from the geometry. Nothing is
 * modelled or assumed — except the one thing IFC does not record, below.
 *
 * The composition problem
 * -----------------------
 * A parametric element declares what fraction of it each material is. IFC does
 * not: `IfcRelAssociatesMaterial` names the materials of an element without
 * saying how much of each. So where an element maps to more than one material,
 * its volume is divided equally between them. That is a stated assumption, and
 * the only one here — it is reported in the UI rather than buried, and it does
 * not arise at all for the single-material elements that make up most of a
 * typical file.
 */

export interface IfcRollupItem {
  materials: MaterialQuantity[];
}

export interface IfcRollup {
  items: IfcRollupItem[];
  /** A1–A3 across everything that could be costed */
  productCarbonKg: number;
  biogenicKg: number;
  costUsd: number;
  massKg: number;
  /** elements that produced a usable volume and at least one mapped material */
  elementsCosted: number;
  /** elements present in the file */
  elementsTotal: number;
  /** elements whose geometry would not yield an honest volume */
  elementsWithoutVolume: number;
  /** elements sharing volume between several materials */
  elementsSplit: number;
  /**
   * Elements whose every material name is a placeholder, a colour or a site
   * material — the model never said what they are built from. Distinct from a
   * missing rule: no rule can resolve "Default New Material(10)".
   */
  elementsUnspecified: number;
  /** material names the dataset has no rule for */
  unmatchedNames: string[];
  /** names that say nothing about construction — placeholders and colours */
  unspecifiedNames: string[];
}

export function rollupIfc(loaded: LoadedIfc): IfcRollup {
  // Volume per express id. One element can own several meshes, so accumulate.
  const volumeById = new Map<number, number>();
  loaded.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const id = obj.userData.ifcId as number | undefined;
    if (id == null) return;
    const v = approximateVolume(obj);
    if (v == null) return;
    volumeById.set(id, (volumeById.get(id) ?? 0) + v);
  });

  const items: IfcRollupItem[] = [];
  const unmatched = new Set<string>();
  const unspecified = new Set<string>();
  let productCarbonKg = 0;
  let biogenicKg = 0;
  let costUsd = 0;
  let massKg = 0;
  let elementsWithoutVolume = 0;
  let elementsSplit = 0;
  let elementsUnspecified = 0;

  for (const [id, element] of loaded.elements) {
    const volume = volumeById.get(id);
    const matches = element.materials.map((n) => matchIfcMaterial(n));
    for (const m of matches) {
      if (!m.matched) unmatched.add(m.ifcName);
      else if (m.unspecified) unspecified.add(m.ifcName);
    }

    if (!volume || volume <= 0) {
      elementsWithoutVolume += 1;
      continue;
    }

    const specs = matches.flatMap((m) => (m.spec ? [m.spec] : []));
    if (!specs.length) {
      // Recognised as a non-material rather than simply unknown.
      if (matches.length && matches.every((m) => m.matched)) elementsUnspecified += 1;
      continue;
    }
    if (specs.length > 1) elementsSplit += 1;

    const share = volume / specs.length;
    const materials = specs.map<MaterialQuantity>((spec) => {
      const mass = share * spec.densityKgM3;
      return {
        material: spec,
        volumeM3: share,
        massKg: mass,
        carbonKg: mass * spec.carbonPerKg,
        biogenicKg: mass * (spec.biogenicPerKg ?? 0),
        costUsd: mass * spec.costPerKgUsd,
      };
    });

    for (const m of materials) {
      productCarbonKg += m.carbonKg;
      biogenicKg += m.biogenicKg;
      costUsd += m.costUsd;
      massKg += m.massKg;
    }
    items.push({ materials });
  }

  return {
    items,
    productCarbonKg,
    biogenicKg,
    costUsd,
    massKg,
    elementsCosted: items.length,
    elementsTotal: loaded.elements.size,
    elementsWithoutVolume,
    elementsSplit,
    elementsUnspecified,
    unmatchedNames: [...unmatched].sort(),
    unspecifiedNames: [...unspecified].sort(),
  };
}
