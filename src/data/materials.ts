import type { ElementRole, EpdRecord, MaterialSpec } from '@/types/studio';
import epdData from './epds.json';
import { ICMD_MAPPED, ICMD_SOURCE } from './icmd';
import { INDIA_COST_RECORDS } from './indiaCosts';
import { ICMD_EXTRA_MATERIALS } from './materialsIcmd';
import { CURRENCIES } from '@/lib/format';

/**
 * Embodied carbon factors, cradle-to-gate (A1–A3), kgCO2e per kg.
 *
 * Figures are generic industry-average values, chiefly from the Inventory of
 * Carbon and Energy (ICE) database v3.0 (Circular Ecology, 2019) with a few
 * from published sector EPD averages. They are the right basis for comparing
 * options early in design; they are NOT a substitute for product-specific EPDs
 * on a real project, and the UI says so.
 *
 * Costs are indicative supply-and-fix rates in USD, included to show the
 * direction and rough scale of a cost trade-off, not to price a job.
 */
export const MATERIALS: MaterialSpec[] = [
  /* ---------------- steel ---------------- */
  {
    id: 'steel-section-virgin',
    dataQuality: 'estimate',
    name: 'Structural steel section, hot-rolled',
    short: 'Structural steel',
    family: 'steel',
    densityKgM3: 7850,
    carbonPerKg: 2.45,
    costPerKgUsd: 1.45,
    recycledContent: 0,
    roles: ['column', 'beam', 'roof-structure', 'stair'],
    source: 'ICE v3 — steel section, world average BF-BOF route',
    colour: '#7c848c',
    roughness: 0.45,
    metalness: 0.85,
    conventional: true,
    note: 'The conventional hot-rolled section, and usually the biggest single item in a steel frame. European sections already carry substantial scrap content, which is why the published figure is lower than the world average often quoted.',
  },
  {
    id: 'steel-section-eaf',
    dataQuality: 'estimate',
    name: 'Structural steel section, electric arc furnace',
    short: 'EAF recycled steel',
    family: 'steel',
    densityKgM3: 7850,
    carbonPerKg: 0.68,
    costPerKgUsd: 1.52,
    recycledContent: 0.95,
    roles: ['column', 'beam', 'roof-structure', 'stair'],
    source: 'ICE v3 — steel section, EAF scrap route',
    colour: '#8d949b',
    roughness: 0.45,
    metalness: 0.85,
    note: 'Scrap-fed arc furnace steel. Identical structural properties, so no redesign — this is a procurement decision.',
  },
  {
    id: 'steel-reused',
    dataQuality: 'estimate',
    name: 'Reclaimed structural steel section',
    short: 'Reclaimed steel',
    family: 'steel',
    densityKgM3: 7850,
    carbonPerKg: 0.09,
    costPerKgUsd: 1.3,
    recycledContent: 1,
    roles: ['column', 'beam', 'roof-structure'],
    source: 'SCI P427 — reclaimed steel, testing and refabrication only',
    colour: '#96887a',
    roughness: 0.55,
    metalness: 0.8,
    note: 'Near-zero product-stage carbon, but needs CE marking via testing, and section availability drives the design rather than the reverse.',
  },
  {
    id: 'rebar-virgin',
    dataQuality: 'estimate',
    name: 'Steel reinforcement bar, world average',
    short: 'Virgin rebar',
    family: 'steel',
    densityKgM3: 7850,
    carbonPerKg: 1.99,
    costPerKgUsd: 1.1,
    recycledContent: 0.4,
    roles: ['foundation', 'column', 'beam', 'slab', 'core-wall', 'stair'],
    source: 'ICE v3 — steel bar and rod, world average',
    colour: '#6f6257',
    roughness: 0.7,
    metalness: 0.6,
    conventional: true,
  },
  {
    id: 'rebar-eaf',
    dataQuality: 'estimate',
    name: 'Steel reinforcement bar, EAF recycled',
    short: 'EAF recycled rebar',
    family: 'steel',
    densityKgM3: 7850,
    carbonPerKg: 0.76,
    costPerKgUsd: 1.14,
    recycledContent: 0.98,
    roles: ['foundation', 'column', 'beam', 'slab', 'core-wall', 'stair'],
    source: 'ICE v3 — steel bar, EAF scrap route',
    colour: '#78695c',
    roughness: 0.7,
    metalness: 0.6,
    note: 'Most rebar sold in Europe and India is already EAF. Worth confirming rather than assuming the world average.',
  },
  {
    id: 'basalt-rebar',
    dataQuality: 'estimate',
    name: 'Basalt fibre reinforcement bar',
    short: 'Basalt FRP rebar',
    family: 'steel',
    densityKgM3: 2100,
    carbonPerKg: 1.3,
    costPerKgUsd: 3.4,
    roles: ['slab', 'wall-external', 'foundation'],
    source: 'Published BFRP manufacturer EPD average',
    colour: '#8a7f63',
    roughness: 0.8,
    metalness: 0.1,
    note: 'A quarter the density of steel, so far less mass for the same bar layout, and it cannot corrode — but it has no yield plateau, so ductility-critical design is out.',
  },

  /* ---------------- concrete ---------------- */
  {
    id: 'concrete-c3240-cem1',
    dataQuality: 'estimate',
    name: 'Concrete C32/40, CEM I',
    short: 'CEM I concrete',
    family: 'concrete',
    densityKgM3: 2400,
    carbonPerKg: 0.132,
    costPerKgUsd: 0.056,
    roles: ['foundation', 'column', 'beam', 'slab', 'core-wall', 'stair', 'wall-external'],
    source: 'ICE v3 — C32/40, 100% Portland cement',
    colour: '#b4b0a8',
    roughness: 0.92,
    metalness: 0.02,
    conventional: true,
    note: 'Plain Portland cement mix. Roughly 90% of its footprint is the cement clinker, not the aggregate or the water.',
  },
  {
    id: 'concrete-c3240-ggbs30',
    dataQuality: 'estimate',
    name: 'Concrete C32/40, 30% GGBS',
    short: '30% GGBS concrete',
    family: 'concrete',
    densityKgM3: 2400,
    carbonPerKg: 0.1,
    costPerKgUsd: 0.057,
    roles: ['foundation', 'column', 'beam', 'slab', 'core-wall', 'stair', 'wall-external'],
    source: 'ICE v3 — C32/40 with 30% ground granulated blast furnace slag',
    colour: '#b8b6b0',
    roughness: 0.92,
    metalness: 0.02,
    note: 'The low-risk default swap. Accepted by BS 8500 and almost every spec; slower early strength is the only real programme impact.',
  },
  {
    id: 'concrete-c3240-ggbs50',
    dataQuality: 'estimate',
    name: 'Concrete C32/40, 50% GGBS',
    short: '50% GGBS concrete',
    family: 'concrete',
    densityKgM3: 2400,
    carbonPerKg: 0.079,
    costPerKgUsd: 0.059,
    roles: ['foundation', 'slab', 'core-wall', 'wall-external'],
    source: 'ICE v3 — C32/40 with 50% GGBS replacement',
    colour: '#bcbcb6',
    roughness: 0.92,
    metalness: 0.02,
    note: 'Good for foundations and thick pours where slow strength gain and lower heat of hydration both help. Marginal for fast-cycle suspended slabs in winter.',
  },
  {
    id: 'concrete-limestone-calcined',
    dataQuality: 'estimate',
    name: 'Concrete C32/40, limestone calcined clay cement',
    short: 'LC3 concrete',
    family: 'concrete',
    densityKgM3: 2400,
    carbonPerKg: 0.072,
    costPerKgUsd: 0.058,
    roles: ['foundation', 'column', 'slab', 'core-wall', 'wall-external'],
    source: 'LC3 Project published sector data (clinker factor ~0.5)',
    colour: '#c0bdb2',
    roughness: 0.92,
    metalness: 0.02,
    note: 'Calcined clay replaces half the clinker. Produced at scale in India and increasingly specifiable; check local supply before relying on it.',
  },

  /* ---------------- timber ---------------- */
  {
    id: 'clt',
    dataQuality: 'estimate',
    name: 'Cross-laminated timber panel',
    short: 'CLT',
    family: 'timber',
    densityKgM3: 480,
    carbonPerKg: 0.437,
    biogenicPerKg: -1.64,
    costPerKgUsd: 1.95,
    roles: ['slab', 'wall-external', 'wall-internal', 'core-wall', 'roof-structure', 'stair'],
    source: 'ICE v3 — CLT including adhesive, excluding sequestration',
    colour: '#c89a5e',
    roughness: 0.75,
    metalness: 0.02,
    note: 'Two-way spanning panel that replaces slab and screed together. Fire design is by charring rate, and acoustic separation usually needs an added topping.',
  },
  {
    id: 'glulam',
    dataQuality: 'estimate',
    name: 'Glue-laminated timber',
    short: 'Glulam',
    family: 'timber',
    densityKgM3: 500,
    carbonPerKg: 0.512,
    biogenicPerKg: -1.64,
    costPerKgUsd: 1.85,
    roles: ['beam', 'column', 'roof-structure'],
    source: 'ICE v3 — glued laminated timber',
    colour: '#c6a06c',
    roughness: 0.7,
    metalness: 0.02,
    note: 'Long-span beams and columns. Connections are the hard part: steel plates and dowels claw back some of the carbon saving.',
  },
  {
    id: 'lvl',
    dataQuality: 'estimate',
    name: 'Laminated veneer lumber',
    short: 'LVL',
    family: 'timber',
    densityKgM3: 550,
    carbonPerKg: 0.46,
    biogenicPerKg: -1.64,
    costPerKgUsd: 1.6,
    roles: ['beam', 'roof-structure', 'wall-internal'],
    source: 'ICE v3 — laminated veneer lumber',
    colour: '#cfae7d',
    roughness: 0.7,
    metalness: 0.02,
  },
  {
    id: 'softwood-sawn',
    dataQuality: 'estimate',
    name: 'Sawn softwood, kiln dried C24',
    short: 'Sawn softwood',
    family: 'timber',
    densityKgM3: 500,
    carbonPerKg: 0.263,
    biogenicPerKg: -1.64,
    costPerKgUsd: 0.75,
    roles: ['roof-structure', 'wall-internal', 'finish', 'beam'],
    source: 'ICE v3 — sawn softwood, kiln dried',
    colour: '#d4b483',
    roughness: 0.8,
    metalness: 0.02,
  },

  /* ---------------- bamboo ---------------- */
  {
    id: 'bamboo-laminated',
    dataQuality: 'estimate',
    name: 'Laminated bamboo lumber',
    short: 'Laminated bamboo',
    family: 'bamboo',
    densityKgM3: 700,
    carbonPerKg: 0.45,
    biogenicPerKg: -1.5,
    costPerKgUsd: 1.25,
    roles: ['beam', 'column', 'wall-internal', 'finish', 'roof-structure'],
    source: 'Peer-reviewed LCA average for laminated bamboo lumber; EPD coverage is thin',
    colour: '#c9a96b',
    roughness: 0.68,
    metalness: 0.02,
    note: 'Three to five year harvest cycle against decades for softwood. Strength along the grain rivals timber, but published factors vary widely and adhesive content matters — treat the number as indicative.',
  },
  {
    id: 'bamboo-scrimber',
    dataQuality: 'estimate',
    name: 'Bamboo scrimber board',
    short: 'Bamboo scrimber',
    family: 'bamboo',
    densityKgM3: 1100,
    carbonPerKg: 0.62,
    biogenicPerKg: -1.4,
    costPerKgUsd: 1.1,
    roles: ['finish', 'cladding', 'wall-internal'],
    source: 'Peer-reviewed LCA average, Chinese production',
    colour: '#a9814c',
    roughness: 0.6,
    metalness: 0.02,
    note: 'Dense and hard-wearing, good for floors and rainscreen. Higher resin fraction than laminated bamboo, which is where its extra carbon sits.',
  },

  /* ---------------- masonry and earth ---------------- */
  {
    id: 'brick-common',
    dataQuality: 'estimate',
    name: 'Clay brick, common',
    short: 'Clay brick',
    family: 'masonry',
    densityKgM3: 1700,
    carbonPerKg: 0.24,
    costPerKgUsd: 0.3,
    roles: ['wall-external', 'wall-internal', 'cladding'],
    source: 'ICE v3 — general clay brick',
    colour: '#9c5f4a',
    roughness: 0.95,
    metalness: 0.02,
    conventional: true,
    note: 'Fired at around 1000 °C, which is the whole story of its footprint. Extremely durable, so its impact amortises over a long life.',
  },
  {
    id: 'block-aac',
    dataQuality: 'estimate',
    name: 'Autoclaved aerated concrete block',
    short: 'AAC block',
    family: 'masonry',
    densityKgM3: 600,
    carbonPerKg: 0.33,
    costPerKgUsd: 0.2,
    roles: ['wall-external', 'wall-internal'],
    source: 'ICE v3 — aerated concrete block',
    colour: '#cfcec6',
    roughness: 0.95,
    metalness: 0.02,
    note: 'Higher per kilogram than brick but a third of the density, so a wall comes out lighter in carbon and insulates on its own.',
  },
  {
    id: 'block-dense-concrete',
    dataQuality: 'estimate',
    name: 'Dense concrete block',
    short: 'Concrete block',
    family: 'masonry',
    densityKgM3: 2000,
    carbonPerKg: 0.107,
    costPerKgUsd: 0.17,
    roles: ['wall-external', 'wall-internal', 'core-wall'],
    source: 'ICE v3 — dense aggregate concrete block',
    colour: '#b0b0aa',
    roughness: 0.95,
    metalness: 0.02,
  },
  {
    id: 'ceb',
    dataQuality: 'estimate',
    name: 'Compressed stabilised earth block',
    short: 'Earth block (CSEB)',
    family: 'earth',
    densityKgM3: 1800,
    carbonPerKg: 0.06,
    costPerKgUsd: 0.12,
    roles: ['wall-external', 'wall-internal'],
    source: 'Published CSEB studies, 5–8% cement stabilisation, local soil',
    colour: '#a97f57',
    roughness: 0.98,
    metalness: 0.02,
    note: 'Unfired and usually made on site, so transport carbon nearly vanishes. Needs a generous roof overhang and a damp-proof plinth; not for ground contact.',
  },
  {
    id: 'rammed-earth',
    dataQuality: 'estimate',
    name: 'Stabilised rammed earth',
    short: 'Rammed earth',
    family: 'earth',
    densityKgM3: 2000,
    carbonPerKg: 0.048,
    costPerKgUsd: 0.16,
    roles: ['wall-external', 'wall-internal'],
    source: 'Published rammed earth LCA, 6% cement stabilisation',
    colour: '#a07c54',
    roughness: 0.98,
    metalness: 0.02,
    note: 'The lowest-carbon wall here and a huge thermal mass asset. Labour-intensive, thick, and load capacity is low — it suits low-rise only.',
  },
  {
    id: 'hempcrete',
    dataQuality: 'estimate',
    name: 'Hemp-lime (hempcrete) infill',
    short: 'Hempcrete',
    family: 'earth',
    densityKgM3: 330,
    carbonPerKg: 0.13,
    biogenicPerKg: -0.8,
    costPerKgUsd: 0.78,
    roles: ['wall-external', 'insulation'],
    source: 'Published hemp-lime LCA, lime binder, excluding sequestration',
    colour: '#bcae8d',
    roughness: 0.98,
    metalness: 0.02,
    note: 'Insulates and stores carbon at the same time, and can go net negative over its life. It carries no load, so it always needs a separate frame.',
  },

  /* ---------------- glass, metal, envelope ---------------- */
  {
    id: 'glass-igu',
    dataQuality: 'estimate',
    name: 'Double glazed unit, toughened',
    short: 'Double glazing',
    family: 'glass',
    densityKgM3: 2500,
    carbonPerKg: 1.67,
    costPerKgUsd: 1.1,
    roles: ['glazing'],
    source: 'ICE v3 — toughened flat glass',
    colour: '#8fb3bd',
    roughness: 0.08,
    metalness: 0.1,
    opacity: 0.42,
    conventional: true,
  },
  {
    id: 'glass-igu-recycled',
    dataQuality: 'estimate',
    name: 'Double glazed unit, high cullet content',
    short: 'High-cullet glazing',
    family: 'glass',
    densityKgM3: 2500,
    carbonPerKg: 1.26,
    costPerKgUsd: 1.14,
    recycledContent: 0.6,
    roles: ['glazing'],
    source: 'Sector EPD average, high recycled cullet float line',
    colour: '#93b7c0',
    roughness: 0.08,
    metalness: 0.1,
    opacity: 0.42,
    note: 'Same optical performance; the saving comes from cullet replacing raw batch in the furnace.',
  },
  {
    id: 'aluminium-primary',
    dataQuality: 'estimate',
    name: 'Aluminium extrusion, primary',
    short: 'Primary aluminium',
    family: 'metal',
    densityKgM3: 2700,
    carbonPerKg: 11.5,
    costPerKgUsd: 4.2,
    recycledContent: 0,
    roles: ['glazing', 'cladding', 'roof-covering'],
    source: 'ICE v3 / IAI — primary aluminium extrusion',
    colour: '#a8adb2',
    roughness: 0.35,
    metalness: 0.9,
    conventional: true,
    note: 'The highest carbon intensity per kilogram in this whole library. Smelting electricity dominates, so the grid it was made on matters more than anything else.',
  },
  {
    id: 'aluminium-recycled',
    dataQuality: 'estimate',
    name: 'Aluminium extrusion, recycled content',
    short: 'Recycled aluminium',
    family: 'metal',
    densityKgM3: 2700,
    carbonPerKg: 2.3,
    costPerKgUsd: 4.05,
    recycledContent: 0.75,
    roles: ['glazing', 'cladding', 'roof-covering'],
    source: 'ICE v3 — recycled aluminium extrusion',
    colour: '#aeb3b8',
    roughness: 0.35,
    metalness: 0.9,
    note: 'Remelting scrap uses about 5% of the energy of smelting ore. Widely available as a low-carbon billet option from most extruders.',
  },
  {
    id: 'steel-sheet-galv',
    dataQuality: 'estimate',
    name: 'Galvanised steel profiled sheet',
    short: 'Profiled steel sheet',
    family: 'steel',
    densityKgM3: 7850,
    carbonPerKg: 2.76,
    costPerKgUsd: 1.9,
    roles: ['cladding', 'roof-covering'],
    source: 'ICE v3 — galvanised steel sheet',
    colour: '#9aa0a6',
    roughness: 0.4,
    metalness: 0.85,
    conventional: true,
  },
  {
    id: 'timber-rainscreen',
    dataQuality: 'estimate',
    name: 'Timber rainscreen, thermally modified',
    short: 'Timber rainscreen',
    family: 'timber',
    densityKgM3: 480,
    carbonPerKg: 0.38,
    biogenicPerKg: -1.64,
    costPerKgUsd: 1.4,
    roles: ['cladding'],
    source: 'ICE v3 softwood plus published thermal modification energy',
    colour: '#a67c52',
    roughness: 0.8,
    metalness: 0.02,
    note: 'Heat treatment buys durability without preservative chemistry. Needs a ventilated cavity and a maintenance expectation agreed up front.',
  },
  {
    id: 'fibre-cement',
    dataQuality: 'estimate',
    name: 'Fibre cement rainscreen panel',
    short: 'Fibre cement panel',
    family: 'masonry',
    densityKgM3: 1500,
    carbonPerKg: 0.69,
    costPerKgUsd: 1.2,
    roles: ['cladding', 'roof-covering'],
    source: 'Sector EPD average, fibre cement board',
    colour: '#9a9b96',
    roughness: 0.85,
    metalness: 0.02,
  },
  {
    id: 'zinc-standing-seam',
    dataQuality: 'estimate',
    name: 'Zinc standing seam roof',
    short: 'Standing seam zinc',
    family: 'metal',
    densityKgM3: 7140,
    carbonPerKg: 3.09,
    costPerKgUsd: 5.5,
    roles: ['roof-covering', 'cladding'],
    source: 'ICE v3 — zinc sheet',
    colour: '#8e9499',
    roughness: 0.42,
    metalness: 0.8,
  },
  {
    id: 'epdm-membrane',
    dataQuality: 'estimate',
    name: 'Single ply EPDM membrane',
    short: 'EPDM membrane',
    family: 'membrane',
    densityKgM3: 1300,
    carbonPerKg: 2.4,
    costPerKgUsd: 2.1,
    roles: ['roof-covering'],
    source: 'ICE v3 — EPDM rubber membrane',
    colour: '#4c4f52',
    roughness: 0.75,
    metalness: 0.02,
    conventional: true,
  },
  {
    id: 'clay-tile',
    dataQuality: 'estimate',
    name: 'Clay roof tile',
    short: 'Clay roof tile',
    family: 'masonry',
    densityKgM3: 1900,
    carbonPerKg: 0.48,
    costPerKgUsd: 0.55,
    roles: ['roof-covering'],
    source: 'ICE v3 — clay roof tile',
    colour: '#9d5c42',
    roughness: 0.9,
    metalness: 0.02,
  },
  {
    id: 'slate-natural',
    dataQuality: 'estimate',
    name: 'Natural slate',
    short: 'Natural slate',
    family: 'stone',
    densityKgM3: 2800,
    carbonPerKg: 0.035,
    costPerKgUsd: 0.95,
    roles: ['roof-covering', 'cladding'],
    source: 'ICE v3 — natural slate, quarried',
    colour: '#54585c',
    roughness: 0.7,
    metalness: 0.05,
    note: 'Quarried and split rather than fired, so the product-stage carbon is near zero. Transport distance can dominate its footprint.',
  },
  {
    id: 'limestone',
    dataQuality: 'estimate',
    name: 'Limestone block, quarried',
    short: 'Limestone',
    family: 'stone',
    densityKgM3: 2200,
    carbonPerKg: 0.087,
    costPerKgUsd: 0.6,
    roles: ['cladding', 'wall-external', 'foundation'],
    source: 'ICE v3 — limestone, general',
    colour: '#c4bda9',
    roughness: 0.9,
    metalness: 0.02,
  },

  /* ---------------- insulation ---------------- */
  {
    id: 'mineral-wool',
    dataQuality: 'estimate',
    name: 'Mineral wool insulation',
    short: 'Mineral wool',
    family: 'insulation',
    densityKgM3: 100,
    carbonPerKg: 1.28,
    costPerKgUsd: 1.45,
    roles: ['insulation'],
    source: 'ICE v3 — mineral wool, general',
    colour: '#d7cf9e',
    roughness: 0.95,
    metalness: 0.02,
    conventional: true,
  },
  {
    id: 'eps',
    dataQuality: 'estimate',
    name: 'Expanded polystyrene insulation',
    short: 'EPS',
    family: 'insulation',
    densityKgM3: 25,
    carbonPerKg: 3.29,
    costPerKgUsd: 2.4,
    roles: ['insulation'],
    source: 'ICE v3 — expanded polystyrene',
    colour: '#e4e1d6',
    roughness: 0.95,
    metalness: 0.02,
    conventional: true,
  },
  {
    id: 'wood-fibre-board',
    dataQuality: 'estimate',
    name: 'Wood fibre insulation board',
    short: 'Wood fibre board',
    family: 'insulation',
    densityKgM3: 160,
    carbonPerKg: 0.55,
    biogenicPerKg: -1.4,
    costPerKgUsd: 1.7,
    roles: ['insulation'],
    source: 'Sector EPD average, wood fibre board, excluding sequestration',
    colour: '#bba071',
    roughness: 0.95,
    metalness: 0.02,
    note: 'Heavier than mineral wool, which is an advantage: the extra mass buys useful decrement delay in summer.',
  },
  {
    id: 'cellulose-insulation',
    dataQuality: 'estimate',
    name: 'Blown cellulose insulation',
    short: 'Blown cellulose',
    family: 'insulation',
    densityKgM3: 45,
    carbonPerKg: 0.28,
    biogenicPerKg: -1.3,
    costPerKgUsd: 1.1,
    roles: ['insulation'],
    source: 'Published LCA — recycled newsprint cellulose',
    colour: '#c4b596',
    roughness: 0.98,
    metalness: 0.02,
    note: 'Recycled newsprint, so the feedstock arrives with its impact already spent. Needs careful installed density to avoid settlement.',
  },

  /* ---------------- finishes ---------------- */
  {
    id: 'plasterboard',
    dataQuality: 'estimate',
    name: 'Gypsum plasterboard',
    short: 'Plasterboard',
    family: 'finish',
    densityKgM3: 800,
    carbonPerKg: 0.39,
    costPerKgUsd: 0.5,
    roles: ['finish', 'wall-internal'],
    source: 'ICE v3 — plasterboard',
    colour: '#dcdad2',
    roughness: 0.95,
    metalness: 0.02,
    conventional: true,
  },
  {
    id: 'lime-plaster',
    dataQuality: 'estimate',
    name: 'Lime plaster',
    short: 'Lime plaster',
    family: 'finish',
    densityKgM3: 1600,
    carbonPerKg: 0.2,
    costPerKgUsd: 0.45,
    roles: ['finish'],
    source: 'ICE v3 — lime mortar / plaster',
    colour: '#dfdcd1',
    roughness: 0.95,
    metalness: 0.02,
    note: 'Reabsorbs some CO2 as it cures and is vapour-open, which suits earth and hemp walls that need to breathe.',
  },
  {
    id: 'screed-sand-cement',
    dataQuality: 'estimate',
    name: 'Sand-cement screed',
    short: 'Sand-cement screed',
    family: 'concrete',
    densityKgM3: 2100,
    carbonPerKg: 0.14,
    costPerKgUsd: 0.07,
    roles: ['finish'],
    source: 'ICE v3 — sand-cement screed',
    colour: '#bdb9ae',
    roughness: 0.92,
    metalness: 0.02,
    conventional: true,
  },

  /* ---------------- emerging and bio-based alternatives ----------------
   *
   * Everything below is a genuine product you can specify today, but the
   * maturity varies enormously. Anything marked `emerging` has thin EPD
   * coverage, limited standards cover, or patchy supply — that is flagged in
   * the UI rather than hidden, because an alternative you cannot actually
   * build with is not an alternative.
   */
  {
    id: 'concrete-geopolymer',
    dataQuality: 'estimate',
    name: 'Geopolymer (alkali-activated) concrete',
    short: 'Geopolymer concrete',
    family: 'concrete',
    densityKgM3: 2350,
    carbonPerKg: 0.075,
    costPerKgUsd: 0.072,
    roles: ['foundation', 'slab', 'column', 'core-wall', 'wall-external'],
    source: 'Published alkali-activated binder LCA, fly ash / slag precursor',
    colour: '#b7b9b0',
    roughness: 0.92,
    metalness: 0.02,
    emerging: true,
    note: 'No Portland clinker at all. The catch is the sodium silicate activator, which carries real carbon of its own — headline savings that ignore it are overstated.',
    hazards: ['Activator solutions are strongly caustic and need careful site handling'],
  },
  {
    id: 'concrete-carbon-cured',
    dataQuality: 'estimate',
    name: 'CO2-cured concrete',
    short: 'CO2-cured concrete',
    family: 'concrete',
    densityKgM3: 2400,
    carbonPerKg: 0.115,
    costPerKgUsd: 0.059,
    roles: ['foundation', 'slab', 'column', 'wall-external'],
    source: 'Manufacturer EPDs for CO2 mineralisation in ready-mix',
    colour: '#b6b4ad',
    roughness: 0.92,
    metalness: 0.02,
    note: 'CO2 is injected during mixing and mineralises, allowing a small cement cut. A genuine but modest saving — single digit percentages, not the transformation the marketing suggests.',
  },
  {
    id: 'concrete-recycled-aggregate',
    dataQuality: 'estimate',
    name: 'Recycled aggregate concrete',
    short: 'Recycled aggregate concrete',
    family: 'concrete',
    densityKgM3: 2350,
    carbonPerKg: 0.122,
    costPerKgUsd: 0.055,
    roles: ['foundation', 'slab', 'wall-external'],
    source: 'ICE v3 adjusted for recycled coarse aggregate substitution',
    colour: '#b9b6ad',
    roughness: 0.93,
    metalness: 0.02,
    note: 'Diverts demolition waste, which is worth doing on its own terms. But aggregate is only a few percent of concrete carbon, so expect almost no change to the footprint — combine it with a cement replacement.',
  },
  {
    id: 'steel-green-h2',
    dataQuality: 'estimate',
    name: 'Hydrogen direct-reduced steel section',
    short: 'Hydrogen-reduced steel',
    family: 'steel',
    densityKgM3: 7850,
    carbonPerKg: 0.4,
    costPerKgUsd: 1.85,
    roles: ['column', 'beam', 'roof-structure', 'stair'],
    source: 'Published H2-DRI/EAF route disclosures (HYBRIT, Stegra)',
    colour: '#8a9299',
    roughness: 0.45,
    metalness: 0.85,
    emerging: true,
    note: 'Hydrogen replaces coke as the reductant, so the chemistry no longer requires carbon. Identical product, but volumes are tiny and usually allocated by book-and-claim rather than physical delivery.',
  },
  {
    id: 'mycelium-composite',
    dataQuality: 'estimate',
    name: 'Mycelium composite panel',
    short: 'Mycelium composite',
    family: 'insulation',
    densityKgM3: 120,
    carbonPerKg: 0.1,
    biogenicPerKg: -0.9,
    costPerKgUsd: 2.8,
    roles: ['insulation', 'wall-internal', 'finish'],
    source: 'Published mycelium composite LCA, agricultural waste substrate',
    colour: '#cfc3a6',
    roughness: 0.96,
    metalness: 0.02,
    emerging: true,
    note: 'Fungal mycelium grown through agricultural waste, then heat-killed. Very low impact and genuinely compostable, but it carries no load, dislikes sustained moisture, and fire certification is the live barrier to real projects.',
  },
  {
    id: 'straw-panel',
    dataQuality: 'estimate',
    name: 'Prefabricated straw bale panel',
    short: 'Straw panel',
    family: 'insulation',
    densityKgM3: 110,
    carbonPerKg: 0.12,
    biogenicPerKg: -1.35,
    costPerKgUsd: 0.9,
    roles: ['wall-external', 'insulation'],
    source: 'Published prefabricated straw panel EPD and LCA studies',
    colour: '#cbb678',
    roughness: 0.97,
    metalness: 0.02,
    note: 'An agricultural by-product, so the feedstock arrives nearly impact-free, and load-bearing versions are certified for low-rise. Needs a vapour-open build-up and real detailing discipline against moisture.',
  },
  {
    id: 'cork-board',
    dataQuality: 'estimate',
    name: 'Expanded cork board',
    short: 'Expanded cork',
    family: 'insulation',
    densityKgM3: 120,
    carbonPerKg: 0.19,
    biogenicPerKg: -1.6,
    costPerKgUsd: 2.2,
    roles: ['insulation', 'cladding', 'finish'],
    source: 'ICE v3 cork plus expanded cork board EPDs',
    colour: '#a8794c',
    roughness: 0.92,
    metalness: 0.02,
    note: 'Bark stripped on a nine-year cycle without felling the tree, and expanded using its own resin with no added binder. Rot and insect resistant enough to use as an exposed facade.',
  },
  {
    id: 'sheep-wool-insulation',
    dataQuality: 'estimate',
    name: 'Sheep wool insulation',
    short: 'Sheep wool',
    family: 'insulation',
    densityKgM3: 25,
    carbonPerKg: 0.58,
    biogenicPerKg: -1.1,
    costPerKgUsd: 2.0,
    roles: ['insulation'],
    source: 'Published sheep wool insulation LCA including scouring and treatment',
    colour: '#d9d2c2',
    roughness: 0.97,
    metalness: 0.02,
    note: 'Buffers moisture without losing thermal performance and is safe to handle without protection. Needs borate or similar treatment against moths, which is where its impact mostly sits.',
  },
  {
    id: 'timber-reclaimed',
    dataQuality: 'estimate',
    name: 'Reclaimed structural timber',
    short: 'Reclaimed timber',
    family: 'timber',
    densityKgM3: 500,
    carbonPerKg: 0.06,
    biogenicPerKg: -1.64,
    costPerKgUsd: 0.9,
    roles: ['beam', 'roof-structure', 'wall-internal', 'finish', 'cladding'],
    source: 'Product-stage impact of de-nailing, regrading and remachining only',
    colour: '#b08856',
    roughness: 0.85,
    metalness: 0.02,
    note: 'Near-zero product-stage carbon because the tree was felled decades ago. Needs visual or machine regrading to a strength class before it can be designed with, and supply dictates the sizes available.',
  },
  {
    id: 'green-roof-substrate',
    dataQuality: 'estimate',
    name: 'Extensive green roof build-up',
    short: 'Green roof',
    family: 'earth',
    densityKgM3: 1100,
    carbonPerKg: 0.06,
    costPerKgUsd: 0.5,
    roles: ['roof-covering'],
    source: 'Published extensive green roof system LCA, recycled mineral substrate',
    colour: '#6c7f4e',
    roughness: 0.96,
    metalness: 0.02,
    note: 'Low impact substrate that also protects the membrane below from UV, roughly doubling its service life. Adds 100 to 150 kg/m² saturated, so the structure has to be told about it early.',
  },
];

/**
 * Health, toxicity and pollution concerns that a carbon figure does not
 * capture. Kept as a separate table so the impact data above stays purely
 * quantitative and these stay clearly editorial.
 */
const HAZARDS: Record<string, string[]> = {
  'steel-section-virgin': [
    'Coke ovens and sintering emit benzene, PAHs and particulates around the plant',
    'Blast furnace slag and dust are heavy-metal bearing wastes',
  ],
  'rebar-virgin': ['Scale and mill dust from hot rolling require capture and disposal'],
  'concrete-c3240-cem1': [
    'Cement kilns are a major source of NOx, SOx and particulate emissions',
    'Wet cement is strongly alkaline and causes chemical burns and dermatitis',
    'Cutting and grinding releases respirable crystalline silica, a confirmed carcinogen',
  ],
  'screed-sand-cement': ['Respirable crystalline silica when cut, ground or swept dry'],
  'brick-common': [
    'Fired at around 1000 °C, with fluoride and particulate emissions from the kiln',
    'Clay extraction is a permanent change of land use',
  ],
  'aluminium-primary': [
    'Smelting releases perfluorocarbons, greenhouse gases thousands of times more potent than CO2',
    'Bauxite refining produces red mud, a caustic residue stored in tailings dams',
  ],
  eps: [
    'Petrochemical feedstock, expanded with a blowing agent',
    'Burns rapidly and gives off dense toxic smoke unless fully encapsulated',
    'Brominated flame retardants are persistent and bioaccumulative',
  ],
  'mineral-wool': [
    'Respirable fibres irritate skin, eyes and airways — needs PPE during installation',
    'Bound with a formaldehyde-based resin in many products, though low-emission binders exist',
  ],
  'epdm-membrane': ['Synthetic rubber from petrochemical feedstock, not recyclable in practice'],
  plasterboard: [
    'Gypsum in landfill releases hydrogen sulphide when it gets wet, so it is banned from mixed cells',
  ],
  'steel-sheet-galv': ['Hot-dip galvanising uses zinc and acid baths, producing hazardous spent pickle liquor'],
  'glass-igu': ['Furnaces run continuously above 1500 °C, making the process extremely energy intensive'],
  'basalt-rebar': ['Resin matrix is a thermoset, so the bar cannot be recycled at end of life'],
  'mycelium-composite': ['Fire performance is the live certification barrier; sustained damp risks regrowth'],
  'concrete-geopolymer': ['Activator solutions are strongly caustic and need careful site handling'],
};

for (const spec of MATERIALS) {
  const extra = HAZARDS[spec.id];
  if (extra) spec.hazards = [...(spec.hazards ?? []), ...extra];
}

// Widen what an arbitrary IFC file can match, from the Indian database.
MATERIALS.push(...ICMD_EXTRA_MATERIALS);

/**
 * Overlay the imported EPDs onto the catalogue.
 *
 * Where a published EPD exists it wins outright: its GWP-fossil A1–A3, its
 * biogenic figure and its gross density replace whatever was written here, and
 * the material is marked `epd` so the UI can link to the source document.
 *
 * Where no EPD matched, the figure stays as an industry estimate and is
 * labelled as one. That distinction is shown to the user rather than smoothed
 * over — a number you cannot trace is worth less than one you can, and
 * pretending otherwise is the failure mode this whole import exists to fix.
 *
 * Regenerate with: node scripts/fetch-epds.mjs
 */
const EPD_BY_MATERIAL = new Map(
  (epdData.records as EpdRecord[]).map((record) => [record.materialId, record]),
);

for (const spec of MATERIALS) {
  const epd = EPD_BY_MATERIAL.get(spec.id);
  if (!epd) {
    spec.dataQuality = 'estimate';
    spec.source = `${spec.source} — industry estimate, no matching EPD found in Ökobaudat`;
    continue;
  }

  spec.dataQuality = 'epd';
  spec.epd = epd;
  spec.carbonPerKg = epd.carbonPerKg;
  if (epd.biogenicPerKg != null && epd.biogenicPerKg !== 0) {
    spec.biogenicPerKg = epd.biogenicPerKg;
  }
  // The EPD's own declared density is more trustworthy than a textbook value,
  // and keeping them consistent is what makes the mass arithmetic hold up.
  if (epd.densityKgM3 && epd.densityKgM3 > 10) {
    spec.densityKgM3 = epd.densityKgM3;
  }
  spec.source = `Ökobaudat EPD — ${epd.epdName}`;
}

/* ---------------------------------------------------------------------------
 * Regional carbon factors
 *
 * Ökobaudat describes German supply chains. For a project in India those are
 * the wrong numbers — extruded aluminium differs by a factor of five — so the
 * India Construction Materials Database can be applied over the top.
 *
 * The Ökobaudat-resolved state is snapshotted first, so switching back is a
 * restore rather than a second import.
 * ------------------------------------------------------------------------- */

export type CarbonRegion = 'eu' | 'india';

interface Baseline {
  carbonPerKg: number;
  biogenicPerKg?: number;
  costPerKgUsd: number;
  dataQuality: MaterialSpec['dataQuality'];
  source: string;
  epd?: EpdRecord;
}

const BASELINE = new Map<string, Baseline>(
  MATERIALS.map((m) => [
    m.id,
    {
      carbonPerKg: m.carbonPerKg,
      biogenicPerKg: m.biogenicPerKg,
      costPerKgUsd: m.costPerKgUsd,
      dataQuality: m.dataQuality,
      source: m.source,
      epd: m.epd,
    },
  ]),
);

const ICMD_BY_MATERIAL = new Map(ICMD_MAPPED.map((r) => [r.materialId, r]));

// The materials imported from ICMD already carry its figures, so in the India
// region they are the published database value rather than an estimate.
for (const spec of ICMD_EXTRA_MATERIALS) {
  ICMD_BY_MATERIAL.set(spec.id, {
    materialId: spec.id,
    icmdName: spec.name,
    carbonPerKg: spec.carbonPerKg,
    biogenicPerKg: spec.biogenicPerKg,
    totalPerKg: spec.carbonPerKg + (spec.biogenicPerKg ?? 0),
  });
}
const INDIA_COST_BY_MATERIAL = new Map(INDIA_COST_RECORDS.map((r) => [r.materialId, r]));

/**
 * Costs are stored in USD, so an Indian rate is divided by the same figure the
 * header uses to display rupees. The number therefore round-trips exactly: a
 * ₹133.70/kg schedule rate shows as ₹133.70/kg on screen, not a re-converted
 * approximation of it.
 */
const INR_PER_USD = CURRENCIES.INR.rate;

let activeRegion: CarbonRegion = 'india';

export function carbonRegion(): CarbonRegion {
  return activeRegion;
}

/** How many of this app's materials the Indian dataset actually covers. */
export const ICMD_COVERAGE = ICMD_MAPPED.length;

/** How many materials carry an Indian supply-and-fix rate. */
export const INDIA_COST_COVERAGE = INDIA_COST_RECORDS.length;

export const MATERIAL_COUNT = MATERIALS.length;

/**
 * Swap every material's carbon factor to the chosen region, in place.
 *
 * Materials ICMD does not cover keep their Ökobaudat or estimate figure and
 * say so, rather than being dropped or silently converted — a partly-Indian
 * dataset that admits the gap beats a wholly-Indian one that invents it.
 */
export function applyRegion(region: CarbonRegion): void {
  activeRegion = region;

  for (const spec of MATERIALS) {
    const base = BASELINE.get(spec.id);
    if (!base) continue;

    // Cost and carbon are independent: ICMD covers materials the schedule does
    // not price, and vice versa, so each is applied on its own evidence.
    const cost = region === 'india' ? INDIA_COST_BY_MATERIAL.get(spec.id) : undefined;
    spec.costPerKgUsd = cost ? cost.inrPerKg / INR_PER_USD : base.costPerKgUsd;

    const icmd = region === 'india' ? ICMD_BY_MATERIAL.get(spec.id) : undefined;

    if (!icmd) {
      spec.carbonPerKg = base.carbonPerKg;
      spec.biogenicPerKg = base.biogenicPerKg;
      spec.dataQuality = base.dataQuality;
      spec.source = base.source;
      spec.epd = base.epd;
      continue;
    }

    spec.carbonPerKg = icmd.carbonPerKg;
    spec.biogenicPerKg = icmd.biogenicPerKg;
    spec.dataQuality = 'database';
    // An EPD belongs to a German product; it would be misleading to keep it
    // attached to an Indian figure.
    spec.epd = undefined;
    spec.source = `${ICMD_SOURCE} — ${icmd.icmdName}${
      icmd.approximate ? ` (${icmd.approximate})` : ''
    }`;
  }
}

// The dataset ships in its Indian configuration; the EU figures are one
// switch away and the originals are kept so the swap is reversible.
applyRegion('india');

export const EPD_SOURCE = epdData.source;
export const EPD_SOURCE_URL = epdData.sourceUrl;
export const EPD_FETCHED_AT = epdData.fetchedAt;
export const EPD_COUNT = epdData.records.length;

const BY_ID = new Map(MATERIALS.map((m) => [m.id, m]));

export function material(id: string): MaterialSpec {
  const found = BY_ID.get(id);
  if (!found) throw new Error(`Unknown material id: ${id}`);
  return found;
}

export function maybeMaterial(id: string): MaterialSpec | undefined {
  return BY_ID.get(id);
}

/** Materials that can legitimately take on a given structural role. */
export function materialsForRole(role: ElementRole): MaterialSpec[] {
  return MATERIALS.filter((m) => m.roles.includes(role));
}

/** Carbon intensity band for the badge on a material chip. */
export type ImpactBand = 'very-high' | 'high' | 'moderate' | 'low' | 'very-low';

export function impactBand(m: MaterialSpec): ImpactBand {
  const perKg = m.carbonPerKg;
  if (perKg >= 5) return 'very-high';
  if (perKg >= 1.5) return 'high';
  if (perKg >= 0.4) return 'moderate';
  if (perKg >= 0.1) return 'low';
  return 'very-low';
}

export const IMPACT_LABEL: Record<ImpactBand, string> = {
  'very-high': 'Very high',
  high: 'High',
  moderate: 'Moderate',
  low: 'Low',
  'very-low': 'Very low',
};

export const DATA_VINTAGE =
  `Carbon factors from ${EPD_COUNT} Ökobaudat EPDs (EN 15804, GWP-fossil A1–A3), imported ${EPD_FETCHED_AT}. Materials without a matching EPD are labelled as estimates. Costs are indicative rates, not a price.`;
