import * as THREE from 'three';
import { IfcAPI, IFCMATERIAL, IFCRELASSOCIATESMATERIAL, IFCRELDEFINESBYTYPE } from 'web-ifc';

/**
 * Loads an IFC building model and pulls out what glTF cannot carry: the real
 * material each element was specified with, as authored by whoever modelled it.
 *
 * Materials can sit almost anywhere in IFC:
 *   - directly on an instance via IfcRelAssociatesMaterial
 *   - on the type (IfcSlabType / IfcColumnType / …) and inherited via
 *     IfcRelDefinesByType / IsTypedBy / ObjectTypeOf
 *   - nested inside layer sets, profile sets, constituent sets, lists
 *
 * We take every path: a bulk scan of the relationships, plus web-ifc's own
 * `properties.getMaterialsProperties` (instance AND type) for each mesh, so a
 * material shows up regardless of where the authoring tool put it.
 */

export interface IfcElement {
  /** IFC express id */
  id: number;
  name: string;
  /** IFC entity type, e.g. IFCWALLSTANDARDCASE */
  ifcType: string;
  /** material names exactly as written in the file */
  materials: string[];
  volumeM3?: number;
}

export interface LoadedIfc {
  root: THREE.Group;
  elements: Map<number, IfcElement>;
  /** every distinct material name in the file */
  materialNames: string[];
  dispose: () => void;
}

/** web-ifc ships its wasm next to the package; Vite serves it from node_modules. */
const WASM_PATH = 'https://unpkg.com/web-ifc@0.0.78/';

let api: IfcAPI | null = null;

async function getApi(): Promise<IfcAPI> {
  if (api) return api;
  const instance = new IfcAPI();
  instance.SetWasmPath(WASM_PATH);
  await instance.Init();
  api = instance;
  return instance;
}

function decodeString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'value' in value) {
    const inner = (value as { value: unknown }).value;
    if (typeof inner === 'string') return inner;
  }
  return '';
}

/** web-ifc sometimes returns a bare number, sometimes `{ expressID }`. */
function expressIdOf(obj: unknown): number | null {
  if (typeof obj === 'number' && Number.isFinite(obj)) return obj;
  if (!obj || typeof obj !== 'object') return null;
  const id = (obj as { expressID?: unknown }).expressID;
  return typeof id === 'number' ? id : null;
}

/** RelatedObjects is an array in the schema, but single-item links show up as one object. */
function asList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value == null) return [];
  return [value];
}

/** Pull every material name out of an IfcMaterial* definition tree. */
function collectNames(relating: unknown, out: Set<string>, depth = 0) {
  if (!relating || depth > 8 || typeof relating !== 'object') return;
  const node = relating as Record<string, unknown>;

  const direct = decodeString(node.Name);
  if (direct) out.add(direct);

  for (const key of [
    'ForLayerSet',
    'ForProfileSet',
    'LayerSet',
    'ProfileSet',
    'MaterialLayers',
    'Materials',
    'MaterialConstituents',
    'MaterialProfiles',
    'Material',
  ]) {
    const child = node[key];
    if (Array.isArray(child)) child.forEach((c) => collectNames(c, out, depth + 1));
    else if (child) collectNames(child, out, depth + 1);
  }
}

function mergeNames(map: Map<number, string[]>, id: number, names: Iterable<string>) {
  const existing = map.get(id) ?? [];
  map.set(id, [...new Set([...existing, ...names])]);
}

/**
 * Fast bulk pass: every IfcRelAssociatesMaterial, then push type-level
 * associations down onto instances via IfcRelDefinesByType.
 */
function readMaterialsBulk(ifc: IfcAPI, modelId: number): Map<number, string[]> {
  const byObject = new Map<number, string[]>();

  const rels = ifc.GetLineIDsWithType(modelId, IFCRELASSOCIATESMATERIAL);
  for (let i = 0; i < rels.size(); i += 1) {
    let rel: Record<string, unknown>;
    try {
      rel = ifc.GetLine(modelId, rels.get(i), true) as Record<string, unknown>;
    } catch {
      continue;
    }

    const names = new Set<string>();
    collectNames(rel.RelatingMaterial, names);
    if (!names.size) continue;

    for (const obj of asList(rel.RelatedObjects)) {
      const id = expressIdOf(obj);
      if (id != null) mergeNames(byObject, id, names);
    }
  }

  const typeRels = ifc.GetLineIDsWithType(modelId, IFCRELDEFINESBYTYPE);
  for (let i = 0; i < typeRels.size(); i += 1) {
    let rel: Record<string, unknown>;
    try {
      rel = ifc.GetLine(modelId, typeRels.get(i), true) as Record<string, unknown>;
    } catch {
      continue;
    }

    const typeId = expressIdOf(rel.RelatingType);
    if (typeId == null) continue;
    const typeMats = byObject.get(typeId);
    if (!typeMats?.length) continue;

    for (const obj of asList(rel.RelatedObjects)) {
      const id = expressIdOf(obj);
      if (id != null) mergeNames(byObject, id, typeMats);
    }
  }

  return byObject;
}

/**
 * Per-element pass via web-ifc's Properties helper.
 *
 * `includeTypeMaterials` replaces rather than merges, so we call it twice —
 * once for the instance, once for its type — and union the names. That covers
 * Revit (materials on instances) and IFC4 / IfcOpenShell (materials on types).
 */
async function materialsViaProperties(
  ifc: IfcAPI,
  modelId: number,
  expressId: number,
): Promise<string[]> {
  const out = new Set<string>();
  for (const includeType of [false, true]) {
    try {
      const defs = await ifc.properties.getMaterialsProperties(modelId, expressId, true, includeType);
      for (const def of defs) collectNames(def, out);
    } catch {
      /* some entities have no material inverse; that is fine */
    }
  }
  return [...out];
}

/** Every named IfcMaterial in the file — used for the model-level count. */
function allMaterialNamesInFile(ifc: IfcAPI, modelId: number): string[] {
  const names = new Set<string>();
  try {
    const ids = ifc.GetLineIDsWithType(modelId, IFCMATERIAL);
    for (let i = 0; i < ids.size(); i += 1) {
      try {
        const line = ifc.GetLine(modelId, ids.get(i), false) as Record<string, unknown>;
        const name = decodeString(line.Name);
        if (name) names.add(name);
      } catch {
        /* skip unreadable rows */
      }
    }
  } catch {
    /* older schemas / empty models */
  }
  return [...names].sort();
}

/** Geometry for one express id, already in world placement. */
function meshesFor(
  ifc: IfcAPI,
  modelId: number,
  placedGeometries: { geometryExpressID: number; flatTransformation: number[]; color: { x: number; y: number; z: number; w: number } }[],
): { geometry: THREE.BufferGeometry; colour: THREE.Color; opacity: number }[] {
  const out: { geometry: THREE.BufferGeometry; colour: THREE.Color; opacity: number }[] = [];

  for (const placed of placedGeometries) {
    const geom = ifc.GetGeometry(modelId, placed.geometryExpressID);
    const verts = ifc.GetVertexArray(geom.GetVertexData(), geom.GetVertexDataSize());
    const indices = ifc.GetIndexArray(geom.GetIndexData(), geom.GetIndexDataSize());

    // web-ifc interleaves position(3) + normal(3).
    const count = verts.length / 6;
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      position[i * 3] = verts[i * 6];
      position[i * 3 + 1] = verts[i * 6 + 1];
      position[i * 3 + 2] = verts[i * 6 + 2];
      normal[i * 3] = verts[i * 6 + 3];
      normal[i * 3 + 1] = verts[i * 6 + 4];
      normal[i * 3 + 2] = verts[i * 6 + 5];
    }

    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute('position', new THREE.BufferAttribute(position, 3));
    buffer.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    buffer.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
    buffer.applyMatrix4(new THREE.Matrix4().fromArray(placed.flatTransformation));

    out.push({
      geometry: buffer,
      colour: new THREE.Color(placed.color.x, placed.color.y, placed.color.z),
      opacity: placed.color.w,
    });
    geom.delete();
  }

  return out;
}

export async function loadIfc(
  data: ArrayBuffer,
  onProgress?: (message: string) => void,
): Promise<LoadedIfc> {
  onProgress?.('Starting IFC engine');
  const ifc = await getApi();

  onProgress?.('Parsing IFC');
  const modelId = ifc.OpenModel(new Uint8Array(data), {
    COORDINATE_TO_ORIGIN: true,
  });

  onProgress?.('Reading material associations');
  const materialsByElement = readMaterialsBulk(ifc, modelId);
  const fileMaterialNames = allMaterialNamesInFile(ifc, modelId);

  onProgress?.('Building geometry');
  const root = new THREE.Group();
  root.name = 'ifc-model';
  const elements = new Map<number, IfcElement>();
  const owned: (THREE.BufferGeometry | THREE.Material)[] = [];
  const streamedIds: number[] = [];

  ifc.StreamAllMeshes(modelId, (mesh) => {
    const expressId = mesh.expressID;
    const placed = mesh.geometries;
    const list: { geometryExpressID: number; flatTransformation: number[]; color: { x: number; y: number; z: number; w: number } }[] = [];
    for (let i = 0; i < placed.size(); i += 1) list.push(placed.get(i));

    const parts = meshesFor(ifc, modelId, list);
    if (!parts.length) return;

    let name = '';
    let ifcType = '';
    try {
      const line = ifc.GetLine(modelId, expressId, false) as Record<string, unknown>;
      name = decodeString(line.Name);
      ifcType = String(ifc.GetNameFromTypeCode(line.type as number) ?? '');
    } catch {
      /* some entities have no readable header; the geometry is still usable */
    }

    const materials = materialsByElement.get(expressId) ?? [];
    streamedIds.push(expressId);

    const group = new THREE.Group();
    group.name = name || ifcType || `Element ${expressId}`;
    for (const part of parts) {
      const material = new THREE.MeshStandardMaterial({
        color: part.colour,
        roughness: 0.85,
        metalness: 0.03,
        side: THREE.DoubleSide,
      });
      if (part.opacity < 1) {
        material.transparent = true;
        material.opacity = part.opacity;
        material.depthWrite = false;
      }
      const threeMesh = new THREE.Mesh(part.geometry, material);
      threeMesh.castShadow = true;
      threeMesh.receiveShadow = true;
      threeMesh.userData.ifcId = expressId;
      group.add(threeMesh);
      owned.push(part.geometry, material);
    }
    group.userData.ifcId = expressId;
    root.add(group);

    elements.set(expressId, {
      id: expressId,
      name: group.name,
      ifcType,
      materials,
    });
  });

  // Second pass: official Properties API for every mesh (instance + type).
  // Catches anything the bulk scan missed, wherever the authoring tool put it.
  onProgress?.('Resolving materials on every element');
  const CONCURRENCY = 32;
  for (let i = 0; i < streamedIds.length; i += CONCURRENCY) {
    const chunk = streamedIds.slice(i, i + CONCURRENCY);
    const resolved = await Promise.all(chunk.map((id) => materialsViaProperties(ifc, modelId, id)));
    chunk.forEach((id, idx) => {
      const fromApi = resolved[idx];
      if (!fromApi.length) return;
      const el = elements.get(id);
      if (!el) return;
      el.materials = [...new Set([...el.materials, ...fromApi])];
      materialsByElement.set(id, el.materials);
    });
  }

  ifc.CloseModel(modelId);

  // IFC is Z-up; three.js is Y-up.
  root.rotation.x = -Math.PI / 2;

  const attachedNames = new Set<string>();
  elements.forEach((el) => el.materials.forEach((m) => attachedNames.add(m)));
  const materialNames = [...new Set([...fileMaterialNames, ...attachedNames])].sort();

  return {
    root,
    elements,
    materialNames,
    dispose: () => {
      owned.forEach((o) => o.dispose());
      root.clear();
    },
  };
}
