import { maybeMaterial } from '@/data/materials';
import type { ElementRole, MaterialSpec } from '@/types/studio';

/**
 * Maps the material names an IFC file actually contains onto the carbon
 * dataset.
 *
 * This is the "structuring" step, and it is deliberately visible: the UI shows
 * the raw IFC string next to whatever it matched, so a wrong match is obvious
 * rather than buried. Nothing is guessed silently — an unmatched name is
 * reported as unmatched and carries no carbon figure.
 *
 * Rules are ordered; the first hit wins, so put the specific ones first.
 */
interface Rule {
  test: RegExp;
  materialId: string | null;
  /** null materialId means "real, but carries no embodied carbon here" */
  reason?: string;
}

const RULES: Rule[] = [
  // Non-materials that appear in IFC layer sets
  { test: /air\s*(space|layer|gap|cavity)|luftschicht/i, materialId: null, reason: 'Air layer — no material, no carbon' },
  { test: /^\s*(default|unnamed|<unnamed>|empty|empty fill|solid|solid fill|by category)\s*$/i, materialId: null, reason: 'Placeholder, not a real material' },
  // Revit writes these when nobody assigned a material. "Default New Material(10)"
  // is not an obscure product this dataset is missing — it is an element whose
  // material was never specified, and no rule can honestly resolve it.
  {
    test: /^\s*default\s+(new\s+material|wall|floor|roof|material)\b|^\s*default\s+new\s+material\s*\(\d+\)\s*$/i,
    materialId: null,
    reason: 'Revit default — the model never specified a material for this element',
  },
  // Colour names are the same failure: the modeller described the appearance,
  // not the construction. Kept narrow so a real product name never matches.
  // Matches a name made only of shade words and a colour, in any combination —
  // "light pink", "dark grey tile", "very pale blue". Written as repeatable
  // modifiers rather than a list of observed phrasings, so it generalises
  // instead of encoding one modeller's habits. A colour followed by any real
  // noun ("black steel") does not match, which is the point.
  {
    test: /^\s*(?:(?:very|little|bit|light|lite|dark|deep|bright|pale|medium|soft|dull)\s+)*(?:pink|red|blue|green|yellow|purple|orange|white|black|grey|gray|beige|cream|brown|violet|maroon)(?:\s+(?:tiles?|paint|colou?r|finish))?\s*$/i,
    materialId: null,
    reason: 'A colour, not a material — the model describes how it looks, not what it is',
  },
  { test: /projektnullpunkt|schnittmaterial|^\s*(post|drop beam)\s*$/i, materialId: null, reason: 'Modelling aid, not a building material' },
  { test: /\b(grass|soil|topsoil|meadow|gravel|water|foliage|bark|umgebung|erde|kies)\b/i, materialId: null, reason: 'Ground or site material — not costed here' },
  // Exact match only: "Sand-cement screed" is a floor finish, not fill, and the
  // bare word would otherwise strip the carbon from every screed in the model.
  { test: /^\s*sand\s*$/i, materialId: null, reason: 'Ground or site material — not costed here' },
  { test: /vapou?r barrier|dpm|separator|pe[\s-]*separator|markierung/i, materialId: null, reason: 'Thin barrier or marking layer — not costed here' },
  // Exact match only: "Rammed Earth" is a wall and must not land here.
  { test: /^\s*earth\s*$/i, materialId: null, reason: 'Ground or site material — not costed here' },
  { test: /asphalt.*pavement|pavement.*asphalt/i, materialId: null, reason: 'External paving — outside the building, not costed here' },
  { test: /^\s*acrylic\b|^\s*polyester\b/i, materialId: null, reason: 'Light fitting or furnishing component — not building fabric' },
  { test: /\b(leather|linen|silk|fabric|cowhide)\b/i, materialId: null, reason: 'Furnishing / textile — not costed here' },

  // Reinforced concrete must be caught before the steel rules: "Stahlbeton"
  // contains "Stahl" but is concrete, not a steel section.
  { test: /stahlbeton|reinforced concrete|ortbeton|fertigbeton|leichtbeton/i, materialId: 'concrete-c3240-cem1' },

  // Steel, most specific first
  { test: /steel.*\b(\d{3})\s*mpa/i, materialId: 'steel-section-virgin' },
  { test: /\b(s235|s275|s355|s460)\b/i, materialId: 'steel-section-virgin' },
  { test: /baustahl|structural steel|steel\s*[-–]\s*structural/i, materialId: 'steel-section-virgin' },
  { test: /stainless|edelstahl|brushed\s*stainless/i, materialId: 'steel-section-virgin' },
  { test: /steel\s*[-–]\s*(deck|light frame|sheet|profiled|cladding)|colorbond|trapezblech/i, materialId: 'steel-sheet-galv' },
  { test: /verzinkt|galvanis/i, materialId: 'steel-sheet-galv' },
  // "Stahl" on its own, after the Stahlbeton rule above has had its chance.
  { test: /\bstahl\b/i, materialId: 'steel-section-virgin' },
  { test: /\b(rebar|reinforc\w*\s*bar|reinforcement)\b/i, materialId: 'rebar-virgin' },
  { test: /stud\s*layer|metal\s*stud|firring|furring/i, materialId: 'steel-sheet-galv' },
  { test: /chain\s*link|steel\s*(sheet|deck|profiled|cladding)/i, materialId: 'steel-sheet-galv' },
  { test: /\b(steel|metal\s*-\s*steel|brass)\b/i, materialId: 'steel-section-virgin' },

  // Other metals
  { test: /alumini?um/i, materialId: 'aluminium-primary' },
  { test: /\b(zinc|zink)\b/i, materialId: 'zinc-standing-seam' },

  // Concrete and masonry
  // Aerated first: "Aerated Concrete Block" contains "concrete block", and the
  // generic rule would call an AAC block a dense one at a third of its carbon.
  { test: /aerated|\baac\b|autoclav|thermalite|ytong/i, materialId: 'block-aac' },
  { test: /concrete\s*block|block.*concrete/i, materialId: 'block-dense-concrete' },
  { test: /\b(grout|mortar|screed)\b/i, materialId: 'screed-sand-cement' },
  { test: /cast[\s-]*in[\s-]*(situ|place)|in[\s-]*situ.*concrete|concrete|\bbeton\b/i, materialId: 'concrete-c3240-cem1' },
  // Earth construction, ahead of the brick rule: an adobe or mud brick is
  // unfired earth and nothing like a kiln-fired clay brick, whose carbon is an
  // order of magnitude higher. Matching it as "brick" would be a bad error.
  { test: /rammed\s*earth|pis[eé]\s*de\s*terre|stampflehm/i, materialId: 'rammed-earth' },
  {
    test: /compressed\s*(stabili[sz]ed\s*)?earth|\bceb\b|\badobe\b|mud\s*brick|\bcob\b|\blehm\b/i,
    materialId: 'ceb',
  },
  { test: /hemp\s*(crete|lime)|hempcrete|\bhemp\b/i, materialId: 'hempcrete' },
  { test: /\b(brick|ziegel|mauerwerk)\b|masonry.*brick|face brick|brick paving/i, materialId: 'brick-common' },
  // Travertine / marble / bluestone before the generic stone rule
  { test: /\b(travertine|marble|bluestone|hearth\s*stone)\b/i, materialId: 'limestone' },
  { test: /\b(stone|granite|limestone|naturstein|granit|kalkstein)\b/i, materialId: 'limestone' },
  { test: /\b(slate|schiefer)\b/i, materialId: 'slate-natural' },
  { test: /\bbitumen\b|bitumenbahn/i, materialId: 'epdm-membrane' },
  { test: /fib(re|er)\s*cement|faserzement|equitone|cementitious\s*backer|backer\s*board|cement\s*board/i, materialId: 'fibre-cement' },
  // Bare "cement" declared as an element's material is in practice a render,
  // mortar or screed rather than the binder on its own. Mapped to the sand-
  // cement mix for that reason: using the binder's own factor, around eight
  // times higher, would badly overstate a plastered wall. Last of the
  // cement-bearing rules so the more specific ones above win.
  { test: /portland\s*cement|\bcement\b/i, materialId: 'screed-sand-cement' },

  // Envelope
  { test: /epdm|single\s*ply|roof(\s*ing)?\s*membrane|roofing.*(membrane|barrier)|dachdeckung|membrane\s*[-–]\s*(water|rain)proof|abdichtung/i, materialId: 'epdm-membrane' },
  { test: /rigid\s*insulation|\beps\b|xps|polystyrene|plastic hard|insulated\s*panel|dämmung\s*[-–]?\s*hart/i, materialId: 'eps' },
  { test: /semi[\s-]*rigid|mineral\s*wool|glass\s*wool|rock\s*wool|fiber hard|insulation|dämmung|dämmstoff/i, materialId: 'mineral-wool' },
  { test: /\b(glass|glazing|glazed|glas|float\s*glass|isolierverglasung)\b/i, materialId: 'glass-igu' },

  // Timber
  { test: /\b(clt|cross[\s-]*laminated)\b/i, materialId: 'clt' },
  { test: /\bglulam|glued\s*laminated\b/i, materialId: 'glulam' },
  { test: /plywood|sheathing|osb|lvl|veneer/i, materialId: 'lvl' },
  { test: /\b(wood|timber|lumber|softwood|hardwood|oak|holz)\b|wall plate/i, materialId: 'softwood-sawn' },
  { test: /\bbamboo\b/i, materialId: 'bamboo-laminated' },

  // Finishes
  { test: /plasterboard|gypsum|drywall|type[\s-]*x|\bgips\b|plaster\s*ceiling/i, materialId: 'plasterboard' },
  { test: /ceiling\s*tile|ceiling\s*[-–]\s*plasterboard/i, materialId: 'plasterboard' },
  { test: /ceramic|porcelain|vitreous|clay\s*tile|roof\s*tile|tiled|fliese/i, materialId: 'clay-tile' },
  { test: /\brender\b|float\s*&\s*set|rough\s*2c|\bputz\b/i, materialId: 'lime-plaster' },
  { test: /grano|mortar|estrich|sub-?flooring/i, materialId: 'screed-sand-cement' },
  { test: /\b(lime\s*plaster|render|stucco)\b/i, materialId: 'lime-plaster' },
  { test: /\b(laminate|vinyl|carpet|paint|coating)\b/i, materialId: null, reason: 'Thin applied finish — not costed here' },
];

export interface MaterialMatch {
  /** the string exactly as it appears in the IFC file */
  ifcName: string;
  spec: MaterialSpec | null;
  /** why there is no spec, when there is none */
  reason: string | null;
  matched: boolean;
}

export function matchIfcMaterial(ifcName: string): MaterialMatch {
  const name = (ifcName ?? '').trim();
  if (!name) {
    return { ifcName, spec: null, reason: 'Blank material name in the file', matched: false };
  }

  for (const rule of RULES) {
    if (!rule.test.test(name)) continue;
    if (rule.materialId === null) {
      return { ifcName: name, spec: null, reason: rule.reason ?? 'Carries no embodied carbon', matched: true };
    }
    const spec = maybeMaterial(rule.materialId);
    if (spec) return { ifcName: name, spec, reason: null, matched: true };
  }

  return {
    ifcName: name,
    spec: null,
    reason: 'No match in the carbon dataset — add a rule or an EPD for this material',
    matched: false,
  };
}

/** Best-guess structural role from the IFC entity type, used to pick substitutes. */
export function roleFromIfcType(ifcType: string): ElementRole {
  const t = (ifcType ?? '').toUpperCase();
  if (t.includes('FOOTING') || t.includes('PILE')) return 'foundation';
  if (t.includes('COLUMN')) return 'column';
  if (t.includes('BEAM')) return 'beam';
  if (t.includes('SLAB')) return 'slab';
  if (t.includes('WINDOW') || t.includes('CURTAIN') || t.includes('PLATE')) return 'glazing';
  if (t.includes('DOOR')) return 'cladding';
  if (t.includes('ROOF')) return 'roof-covering';
  if (t.includes('STAIR') || t.includes('RAMP')) return 'stair';
  if (t.includes('COVERING')) return 'finish';
  if (t.includes('WALL')) return 'wall-external';
  if (t.includes('MEMBER')) return 'beam';
  return 'misc';
}

/** The swap pool that fits a role, so Optimise works on IFC elements too. */
export function swapGroupForRole(role: ElementRole): string {
  switch (role) {
    case 'foundation':
      return 'foundation-concrete';
    case 'column':
      return 'frame-column';
    case 'beam':
      return 'frame-beam';
    case 'slab':
      return 'slab-structure';
    case 'core-wall':
      return 'core-structure';
    case 'wall-external':
      return 'wall-external-infill';
    case 'wall-internal':
      return 'wall-internal';
    case 'roof-structure':
      return 'roof-structure';
    case 'roof-covering':
      return 'roof-covering';
    case 'glazing':
      return 'glazing-glass';
    case 'cladding':
      return 'cladding';
    case 'insulation':
      return 'insulation';
    case 'finish':
      return 'finish-board';
    default:
      return 'cladding';
  }
}
