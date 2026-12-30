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
  /**
   * The name tells us nothing about what the element is made of — a Revit
   * placeholder or a colour. Distinct from a real non-material like a paint
   * film: this is missing information, and it is the modeller's to supply.
   */
  unspecified?: boolean;
}

const RULES: Rule[] = [
  // Non-materials that appear in IFC layer sets
  { test: /air\s*(space|layer|gap|cavity)|luftschicht/i, materialId: null, reason: 'Air layer — no material, no carbon' },
  { test: /^\s*(default|unnamed|<unnamed>|empty|empty fill|solid|solid fill|by category)\s*$/i, materialId: null, reason: 'Placeholder, not a real material', unspecified: true },
  // Revit writes these when nobody assigned a material. "Default New Material(10)"
  // is not an obscure product this dataset is missing — it is an element whose
  // material was never specified, and no rule can honestly resolve it.
  {
    test: /^\s*default\s+(new\s+material|wall|floor|roof|material)\b|^\s*default\s+new\s+material\s*\(\d+\)\s*$/i,
    materialId: null,
    reason: 'Revit default — the model never specified a material for this element',
    unspecified: true,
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
    unspecified: true,
  },

  { test: /bull'?s?\s*trench|\bbtk\b/i, materialId: 'brick-bulls-trench-kiln' },
  { test: /hoffman/i, materialId: 'brick-hoffman-kiln' },
  { test: /clamp\s*kiln/i, materialId: 'brick-clamp-kiln' },
  { test: /zigzag|zig[\s-]*zag|high\s*draught/i, materialId: 'brick-zigzag-kiln' },
  { test: /\bbof\b|basic\s*oxygen|blast\s*furnace\s*steel/i, materialId: 'steel-bof' },
  { test: /\bdri\b|direct\s*reduced/i, materialId: 'steel-dri' },
  { test: /alumini?um.*(window\s*)?frame|(window\s*)?frame.*alumini?um/i, materialId: 'aluminium-window-frame' },

  /* ---- low-carbon variants, before the conventional twin they resemble ----
   * A model that specifies GGBS concrete or EAF steel has made the choice this
   * tool exists to encourage. Falling back to the conventional material would
   * report the high-carbon figure and quietly erase that decision.           */
  { test: /\beaf\b.*(rebar|reinforc)|(rebar|reinforc).*\beaf\b/i, materialId: 'rebar-eaf' },
  { test: /\beaf\b|electric\s*arc/i, materialId: 'steel-section-eaf' },
  { test: /(reclaimed|salvaged|re-?used)\s*(structural\s*)?steel|steel.*(reclaimed|salvaged)/i, materialId: 'steel-reused' },
  { test: /hydrogen.*steel|green\s*steel|salcos|\bh2\b.*steel/i, materialId: 'steel-green-h2' },
  { test: /basalt/i, materialId: 'basalt-rebar' },
  { test: /50\s*%?\s*ggbs/i, materialId: 'concrete-c3240-ggbs50' },
  { test: /\bggbs\b|ground\s*granulated|slag\s*cement\s*concrete/i, materialId: 'concrete-c3240-ggbs30' },
  { test: /\blc3\b|limestone\s*calcined/i, materialId: 'concrete-limestone-calcined' },
  { test: /geopolymer|alkali[\s-]*activated/i, materialId: 'concrete-geopolymer' },
  { test: /co2[\s-]*cured|carbon[\s-]*cured/i, materialId: 'concrete-carbon-cured' },
  { test: /recycled\s*aggregate/i, materialId: 'concrete-recycled-aggregate' },
  { test: /recycled\s*alumini?um|alumini?um.*recycled/i, materialId: 'aluminium-recycled' },
  { test: /cullet/i, materialId: 'glass-igu-recycled' },
  { test: /glue[\s-]*laminated|glulam/i, materialId: 'glulam' },
  { test: /scrimber/i, materialId: 'bamboo-scrimber' },
  { test: /laminated\s*bamboo|bamboo\s*lumber/i, materialId: 'bamboo-laminated' },
  { test: /(timber|wood)[\s-]*rainscreen|rainscreen.*(timber|wood)|thermally\s*modified/i, materialId: 'timber-rainscreen' },

  /* ---- products that a broader family rule would otherwise capture ---- */
  { test: /phosphogypsum/i, materialId: 'phosphogypsum-panel' },
  { test: /plasterboard|drywall/i, materialId: 'plasterboard' },
  { test: /sheep\s*wool/i, materialId: 'sheep-wool-insulation' },
  { test: /wood\s*fib(re|er)|holzfaser/i, materialId: 'wood-fibre-board' },
  { test: /hcfc/i, materialId: 'pu-insulation-hcfc' },
  { test: /polyurethane|\bpir\b|\bpur\b|\bpu\s*insulation\b|pentane/i, materialId: 'pu-insulation-pentane' },
  { test: /expanded\s*cork|cork\s*(board|insulation)/i, materialId: 'cork-board' },
  { test: /mycelium/i, materialId: 'mycelium-composite' },
  { test: /\bstraw\b/i, materialId: 'straw-panel' },
  { test: /green\s*roof|sedum/i, materialId: 'green-roof-substrate' },
  { test: /\bcseb\b|earth\s*block/i, materialId: 'ceb' },
  { test: /glass\s*reinforced\s*concrete|\bgrc\b|\bgfrc\b/i, materialId: 'grc-panel' },
  { test: /honeycomb/i, materialId: 'honeycomb-brick' },
  { test: /cement\s*mortar/i, materialId: 'cement-mortar' },
  { test: /terrazzo.*in[\s-]*situ|in[\s-]*situ.*terrazzo/i, materialId: 'terrazzo-insitu' },
  { test: /(polished\s*stone|stone\s*cladding)/i, materialId: 'polished-stone-cladding' },
  { test: /stone\s*(floor\s*)?tile/i, materialId: 'stone-floor-tile' },

  /* ------------------------------------------------------------------
   * Specific products, ahead of every generic family rule below.
   *
   * Ordering is the whole game here: the first rule to match wins, so
   * "Lightweight Concrete Block" reaches the generic concrete-block rule
   * unless it is claimed first, and reports a third of its real carbon.
   * Anything narrower than a family belongs in this block.
   * ------------------------------------------------------------------ */
  /* ---- finishes and flooring, the richest part of a real fit-out model ---- */
  { test: /\bclc\b|cellular\s*lightweight/i, materialId: 'block-lightweight-concrete' },
  { test: /\bmosaic\b/i, materialId: 'terrazzo-tile' },
  { test: /block\s*board|blockboard/i, materialId: 'plywood' },
  { test: /\bapp\b\s*membrane|atactic\s*polypropylene|\bsbs\b\s*membrane/i, materialId: 'epdm-membrane' },
  { test: /u-?pvc|unplasticis?ed\s*pvc/i, materialId: 'upvc-window-frame' },
  { test: /\bvitrified\b|vitrified.*tile/i, materialId: 'ceramic-tile-vitrified' },
  { test: /glazed\s*(ceramic|floor)?\s*tile|ceramic\s*tile|porcelain\s*tile/i, materialId: 'ceramic-tile-glazed' },
  { test: /terrazzo/i, materialId: 'terrazzo-tile' },
  { test: /\b(vinyl|pvc)\s*(floor|sheet|tile)|\bvinyl\b|\blvt\b/i, materialId: 'vinyl-flooring' },
  { test: /linoleum|\bmarmoleum\b/i, materialId: 'linoleum-tile' },
  { test: /rubber\s*(floor|tile|sheet)/i, materialId: 'rubber-flooring' },
  { test: /carpet\s*tile/i, materialId: 'carpet-tile-nylon' },
  { test: /\bcarpet\b|broadloom/i, materialId: 'carpet-nylon' },
  { test: /cork\s*(floor|tile)/i, materialId: 'cork-flooring-tile' },
  { test: /\bjute\b|coir\s*matting/i, materialId: 'jute-flooring' },
  { test: /parquet|laminate\s*floor|engineered\s*(wood\s*)?floor/i, materialId: 'wood-laminate-flooring' },
  { test: /wood\s*block\s*floor|timber\s*floor(ing)?\b/i, materialId: 'wood-block-flooring' },
  { test: /gypsum\s*(board|panel|wall\s*board)|\bgwb\b/i, materialId: 'gypsum-panel' },
  { test: /gypsum\s*plaster|plaster\s*of\s*paris|\bpop\b/i, materialId: 'gypsum-plaster' },
  { test: /phosphogypsum/i, materialId: 'phosphogypsum-panel' },
  { test: /polymeric\s*render|acrylic\s*render|textured\s*render/i, materialId: 'polymeric-render' },

  /* ---- envelope and structure ---- */
  { test: /asphalt\s*shingle|roof\s*shingle|bitumen\s*shingle/i, materialId: 'asphalt-shingle' },
  { test: /fa[\s-]*l[\s-]*g\s*block|fly\s*ash.*lime.*gypsum/i, materialId: 'falg-block' },
  { test: /honeycomb\s*brick|perforated\s*clay\s*block/i, materialId: 'honeycomb-brick' },
  { test: /lightweight\s*(concrete)?\s*block/i, materialId: 'block-lightweight-concrete' },
  { test: /medium\s*density\s*(concrete)?\s*block/i, materialId: 'block-medium-concrete' },
  { test: /pfa\s*stabili[sz]ed|pfa\s*soil\s*block/i, materialId: 'pfa-soil-block' },
  { test: /(portland\s*)?slag\s*cement\s*stabili[sz]ed|psc\s*soil\s*block/i, materialId: 'psc-soil-block' },
  { test: /mud\s*plaster|earth\s*plaster|clay\s*plaster/i, materialId: 'mud-plaster' },
  { test: /lime\s*mortar/i, materialId: 'lime-mortar' },
  { test: /cement[\s-]*(based[\s-]*)?plaster|cement[\s-]*render/i, materialId: 'cement-plaster' },
  { test: /\bcopper\b|kupfer/i, materialId: 'copper-sheet' },
  { test: /polyurethane|\bpir\b|\bpur\b/i, materialId: 'pu-insulation-pentane' },
  { test: /glass\s*wool|glasswool/i, materialId: 'glass-wool' },
  { test: /plywood|\bosb\b|oriented\s*strand/i, materialId: 'plywood' },
  { test: /particle\s*board|chipboard|\bmdf\b|medium\s*density\s*fib(re|er)board/i, materialId: 'particle-board' },
  { test: /fly\s*ash\s*(brick|block)/i, materialId: 'falg-block' },
  { test: /ceramic.*tile|tile.*ceramic|porcelain.*tile/i, materialId: 'ceramic-tile-glazed' },
  { test: /cellulose/i, materialId: 'cellulose-insulation' },
  { test: /wood\s*fib(re|er)\s*board|holzfaser/i, materialId: 'wood-fibre-board' },
  { test: /lightweight\s*(concrete\s*)?block/i, materialId: 'block-lightweight-concrete' },
  { test: /medium\s*density\s*(concrete\s*)?block/i, materialId: 'block-medium-concrete' },

  { test: /projektnullpunkt|schnittmaterial|^\s*(post|drop beam)\s*$/i, materialId: null, reason: 'Modelling aid, not a building material' },
  { test: /\b(grass|soil|topsoil|meadow|gravel|water|foliage|bark|umgebung|erde|kies)\b/i, materialId: null, reason: 'Ground or site material — not costed here' },
  // Exact match only: "Sand-cement screed" is a floor finish, not fill, and the
  // bare word would otherwise strip the carbon from every screed in the model.
  { test: /^\s*sand\s*$|\b(river|m|manufactured|crushed|fine|coarse)[\s-]*sand\b|\baggregate\b|\bmetal\s*\d+\s*mm\b/i, materialId: null, reason: 'Aggregate or fill — not costed here' },
  { test: /vapou?r barrier|dpm|separator|pe[\s-]*separator|markierung/i, materialId: null, reason: 'Thin barrier or marking layer — not costed here' },
  // Exact match only: "Rammed Earth" is a wall and must not land here.
  { test: /^\s*earth\s*$/i, materialId: null, reason: 'Ground or site material — not costed here' },
  { test: /asphalt.*pavement|pavement.*asphalt/i, materialId: null, reason: 'External paving — outside the building, not costed here' },
  { test: /^\s*acrylic\b|^\s*polyester\b/i, materialId: null, reason: 'Light fitting or furnishing component — not building fabric' },
  { test: /\b(leather|linen|silk|fabric|cowhide)\b/i, materialId: null, reason: 'Furnishing / textile — not costed here' },

  // Reinforced concrete must be caught before the steel rules: "Stahlbeton"
  // contains "Stahl" but is concrete, not a steel section.
  { test: /stahlbeton|reinforced concrete|ortbeton|fertigbeton|leichtbeton|\brcc\b|\bpcc\b|\bm(?:10|15|20|25|30|35|40|45|50)\b/i, materialId: 'concrete-c3240-cem1' },

  // Steel, most specific first
  { test: /steel.*\b(\d{3})\s*mpa/i, materialId: 'steel-section-virgin' },
  { test: /\b(s235|s275|s355|s460)\b/i, materialId: 'steel-section-virgin' },
  { test: /baustahl|structural steel|steel\s*[-–]\s*structural/i, materialId: 'steel-section-virgin' },
  { test: /stainless|edelstahl|brushed\s*stainless/i, materialId: 'steel-section-virgin' },
  { test: /steel\s*[-–]\s*(deck|light frame|sheet|profiled|cladding)|colorbond|trapezblech/i, materialId: 'steel-sheet-galv' },
  { test: /verzinkt|galvanis|\bgi\s*sheet\b|galvalume|galvani[sz]ed\s*iron/i, materialId: 'steel-sheet-galv' },
  // "Stahl" on its own, after the Stahlbeton rule above has had its chance.
  { test: /\bstahl\b/i, materialId: 'steel-section-virgin' },
  { test: /\b(rebar|reinforc\w*\s*bar|reinforcement)\b|\btmt\b|\bfe\s*(?:415|500|550|600)\b/i, materialId: 'rebar-virgin' },
  { test: /stud\s*layer|metal\s*stud|firring|furring/i, materialId: 'steel-sheet-galv' },
  { test: /chain\s*link|steel\s*(sheet|deck|profiled|cladding)/i, materialId: 'steel-sheet-galv' },
  { test: /\b(steel|metal\s*-\s*steel|brass)\b/i, materialId: 'steel-section-virgin' },

  // Other metals
  { test: /aluminium\s*composite|alumini?um\s*composite|\bacp\b|alucobond/i, materialId: 'aluminium-composite-cladding' },
  { test: /alumini?um.*(profiled|cladding|roof)|profiled\s*alumini?um/i, materialId: 'aluminium-cladding-profiled' },
  { test: /alumini?um/i, materialId: 'aluminium-primary' },
  { test: /\b(zinc|zink)\b/i, materialId: 'zinc-standing-seam' },

  // Concrete and masonry
  // Aerated first: "Aerated Concrete Block" contains "concrete block", and the
  // generic rule would call an AAC block a dense one at a third of its carbon.
  { test: /aerated|\baac\b|autoclav|thermalite|ytong/i, materialId: 'block-aac' },
  { test: /concrete\s*block|block.*concrete/i, materialId: 'block-dense-concrete' },
  { test: /\b(grout|mortar|screed)\b/i, materialId: 'screed-sand-cement' },
  { test: /glass\s*reinforced\s*concrete|\bgrc\b|\bgfrc\b/i, materialId: 'grc-panel' },
  { test: /precast\s*(concrete)?\s*(panel|plank|slab|unit)|hollow\s*core/i, materialId: 'precast-concrete-panel' },
  { test: /fly[\s-]*ash.*concrete|concrete.*fly[\s-]*ash|pozzolana\s*concrete/i, materialId: 'concrete-flyash30' },
  { test: /shotcrete|gunite|sprayed\s*concrete/i, materialId: 'shotcrete' },
  { test: /ferrocement/i, materialId: 'ferrocement-panel' },
  { test: /microconcrete\s*(roof)?\s*tile|micro\s*concrete\s*tile/i, materialId: 'microconcrete-roof-tile' },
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
  { test: /\b(stone|granite|limestone|naturstein|granit|kalkstein)\b|sandstone|laterite/i, materialId: 'limestone' },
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
  { test: /\bdgu\b|double\s*glaz|insulated\s*glaz|\b(glass|glazing|glazed|glas|float\s*glass|isolierverglasung)\b/i, materialId: 'glass-igu' },

  // Timber
  { test: /\b(clt|cross[\s-]*laminated)\b/i, materialId: 'clt' },
  { test: /\bglulam|glued\s*laminated\b/i, materialId: 'glulam' },
  { test: /plywood|sheathing|osb|lvl|veneer/i, materialId: 'lvl' },
  // Reclaimed stock before the generic timber rules: it carries a fraction of
  // the carbon and, more importantly, a reuse end-of-life route that defers the
  // biogenic release instead of handing it straight back.
  { test: /\b(reclaimed|salvaged|re-?used|second[\s-]*hand)\b.*\b(timber|wood|lumber)\b|\b(timber|wood|lumber)\b.*\b(reclaimed|salvaged|re-?used)\b/i, materialId: 'timber-reclaimed' },
  // Mass timber products sit with CLT, not with sawn softwood.
  { test: /mass\s*timber|dowel\s*laminated|nail\s*laminated|\bdlt\b|\bnlt\b/i, materialId: 'clt' },
  // Species names, which Revit exports use freely.
  { test: /\b(pine|spruce|fir|cedar|larch|deodar|teak|sal|meranti|mahogany|walnut|maple|ash)\b/i, materialId: 'softwood-sawn' },
  { test: /\b(wood|timber|lumber|softwood|hardwood|oak|holz)\b|wall plate/i, materialId: 'softwood-sawn' },
  { test: /\bbamboo\b/i, materialId: 'bamboo-laminated' },

  // Finishes
  { test: /plasterboard|gypsum|drywall|type[\s-]*x|\bgips\b|plaster\s*ceiling/i, materialId: 'plasterboard' },
  { test: /ceiling\s*tile|ceiling\s*[-–]\s*plasterboard/i, materialId: 'plasterboard' },
  { test: /terracotta|terra\s*cotta|mangalore\s*tile|ceramic|porcelain|vitreous|clay\s*tile|roof\s*tile|tiled|fliese/i, materialId: 'clay-tile' },
  { test: /\brender\b|float\s*&\s*set|rough\s*2c|\bputz\b/i, materialId: 'lime-plaster' },
  { test: /grano|mortar|estrich|sub-?flooring/i, materialId: 'screed-sand-cement' },
  { test: /\b(lime\s*plaster|render|stucco)\b/i, materialId: 'lime-plaster' },
  { test: /\b(laminate|vinyl|carpet|paint|coating|primer|emulsion|enamel|putty|distemper)\b/i, materialId: null, reason: 'Thin applied finish — not costed here' },
];

export interface MaterialMatch {
  /** the string exactly as it appears in the IFC file */
  ifcName: string;
  spec: MaterialSpec | null;
  /** why there is no spec, when there is none */
  reason: string | null;
  matched: boolean;
  /** the model never said what this is — a placeholder or a colour */
  unspecified: boolean;
}

export function matchIfcMaterial(ifcName: string): MaterialMatch {
  const name = (ifcName ?? '').trim();
  if (!name) {
    return { ifcName, spec: null, reason: 'Blank material name in the file', matched: false, unspecified: true };
  }

  for (const rule of RULES) {
    if (!rule.test.test(name)) continue;
    if (rule.materialId === null) {
      return {
        ifcName: name,
        spec: null,
        reason: rule.reason ?? 'Carries no embodied carbon',
        matched: true,
        unspecified: rule.unspecified === true,
      };
    }
    const spec = maybeMaterial(rule.materialId);
    if (spec) return { ifcName: name, spec, reason: null, matched: true, unspecified: false };
  }

  return {
    ifcName: name,
    spec: null,
    reason: 'No match in the carbon dataset — add a rule or an EPD for this material',
    matched: false,
    unspecified: false,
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
