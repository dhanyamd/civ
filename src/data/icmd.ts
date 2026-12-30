/**
 * India Construction Materials Database of Embodied Energy and Global Warming
 * Potential — IFC (World Bank Group) with the European Union, prepared by
 * thinkstep, November 2017. Table 16, "Detailed Global Warming Potential
 * Results, kg CO2e/kg", IPCC AR5 GWP100.
 *
 * Why this dataset exists alongside Ökobaudat
 * -------------------------------------------
 * Ökobaudat describes German plants on a German grid. For a building in India
 * that is the wrong supply chain, and not by a small margin: ICMD puts extruded
 * aluminium at 33 kgCO2e/kg against Ökobaudat's 6.29, and a structural steel
 * section at 3.5 against 0.56. Coal-fired electricity and the BF-BOF/DRI
 * steel routes account for most of the gap. Reporting German figures for an
 * Indian project understates the answer several times over.
 *
 * The biogenic trap
 * -----------------
 * ICMD's "Total" column INCLUDES biogenic carbon, which is why air-dried sawn
 * timber reads −1.3 kgCO2e/kg. That is GWP-total, the very figure this project
 * refuses to headline, because comparing −1.3 against concrete's 0.11 is not a
 * comparison at all. Table 16 isolates biogenic uptake in its "Natural
 * materials" column, so the fossil figure is recoverable:
 *
 *     fossil = total − biogenic        (biogenic is negative, so this adds back)
 *
 * Both are recorded below. `carbonPerKg` is the fossil figure, matching the
 * GWP-fossil convention used for the Ökobaudat import; `biogenicPerKg` is
 * reported separately, exactly as it is for EPD records.
 *
 * Vintage
 * -------
 * The study is 2017 and India's grid has decarbonised since, so the
 * electricity-intensive entries — aluminium, glass, the EAF route — are
 * probably conservative today. The year is surfaced in the UI rather than
 * quietly presented as current.
 */

export interface IcmdRecord {
  /** material id in this app's dataset, or null for a variant with no counterpart */
  materialId: string | null;
  /** the row name exactly as Table 16 prints it, so the figure can be checked */
  icmdName: string;
  /** kgCO2e/kg, fossil only — Table 16 total less its biogenic component */
  carbonPerKg: number;
  /** kgCO2e/kg of biogenic uptake, negative when carbon is stored */
  biogenicPerKg?: number;
  /** Table 16's own total, retained so the published number stays visible */
  totalPerKg: number;
  /**
   * Set when the ICMD row is close to, but not the same product as, the app's
   * material. The UI shows this rather than implying an exact match.
   */
  approximate?: string;
}

export const ICMD_SOURCE =
  'India Construction Materials Database of Embodied Energy and Global Warming Potential, IFC / European Union, 2017 — Table 16';

export const ICMD_SOURCE_URL =
  'https://www.cecp-eu.in/uploads/documents/ecocities/India%20Construction%20Materials%20Database%20of%20Embodied%20Energy%20and%20Global%20Warming%20Potential%20-%20Methodology%20Report.pdf';

export const ICMD_VINTAGE = '2017';

export const ICMD_RECORDS: IcmdRecord[] = [
  /* ---------------- steel: the route is the story ---------------- */
  {
    materialId: 'steel-section-virgin',
    icmdName: 'Steel section',
    carbonPerKg: 3.5,
    totalPerKg: 3.5,
  },
  {
    materialId: 'steel-section-eaf',
    icmdName: 'EAF Steel',
    carbonPerKg: 0.83,
    totalPerKg: 0.83,
    approximate: 'ICMD reports EAF steel as a stock, not as a rolled section',
  },
  {
    materialId: 'rebar-virgin',
    icmdName: 'Steel reinforcement (steel rebar)',
    carbonPerKg: 2.6,
    totalPerKg: 2.6,
  },
  {
    materialId: 'rebar-eaf',
    icmdName: 'EAF Steel',
    carbonPerKg: 0.83,
    totalPerKg: 0.83,
    approximate: 'ICMD reports EAF steel generically, not as reinforcement bar',
  },
  {
    materialId: 'steel-sheet-galv',
    icmdName: 'Galvanized steel stud',
    carbonPerKg: 3.1,
    totalPerKg: 3.1,
  },
  // Route variants with no counterpart in this app's dataset. They are the
  // direct answer to "it depends whether the plant uses an electric furnace",
  // and are kept so the UI can offer the choice.
  { materialId: null, icmdName: 'BOF Steel', carbonPerKg: 2.8, totalPerKg: 2.8 },
  { materialId: null, icmdName: 'DRI Steel', carbonPerKg: 2.1, totalPerKg: 2.1 },
  {
    materialId: null,
    icmdName: 'Electrogalvanized steel sheet',
    carbonPerKg: 3.0,
    totalPerKg: 3.0,
  },

  /* ---------------- aluminium: the largest divergence ---------------- */
  {
    materialId: 'aluminium-primary',
    icmdName: 'Aluminum extruded profile',
    carbonPerKg: 33,
    totalPerKg: 33,
  },
  {
    materialId: null,
    icmdName: 'Aluminum extruded profile (window frame)',
    carbonPerKg: 26,
    totalPerKg: 26,
  },
  { materialId: null, icmdName: 'Aluminum sheet', carbonPerKg: 32, totalPerKg: 32 },

  /* ---------------- concrete, by binder ---------------- */
  {
    materialId: 'concrete-c3240-cem1',
    icmdName: 'Ready mix concrete with ordinary Portland cement (OPC)',
    carbonPerKg: 0.11,
    totalPerKg: 0.11,
  },
  {
    materialId: 'concrete-c3240-ggbs30',
    icmdName: 'Ready mix concrete with Portland slag cement (25% GGBS)',
    carbonPerKg: 0.089,
    totalPerKg: 0.089,
    approximate: 'ICMD declares 25% GGBS; this material is specified at 30%',
  },
  {
    materialId: null,
    icmdName: 'Ready mix concrete with fly-ash (30% pozzolana)',
    carbonPerKg: 0.084,
    totalPerKg: 0.084,
  },
  {
    materialId: 'concrete-recycled-aggregate',
    icmdName: 'Precast concrete panels/flooring',
    carbonPerKg: 0.27,
    totalPerKg: 0.27,
    approximate: 'nearest ICMD row is precast, not recycled-aggregate, concrete',
  },

  /* ---------------- masonry: the kiln is the story ---------------- */
  {
    materialId: 'brick-common',
    icmdName: 'Brick (common/facing)',
    carbonPerKg: 0.39,
    totalPerKg: 0.39,
  },
  // Kiln variants: a fourfold spread between the cleanest and dirtiest firing
  // method, which is the masonry equivalent of the steel route question.
  { materialId: null, icmdName: 'Brick - Hoffman kiln', carbonPerKg: 0.31, totalPerKg: 0.31 },
  { materialId: null, icmdName: 'Brick - Bulls trench kiln', carbonPerKg: 0.32, totalPerKg: 0.32 },
  { materialId: null, icmdName: 'Brick - Clamp kiln', carbonPerKg: 0.57, totalPerKg: 0.57 },
  {
    materialId: null,
    icmdName: 'Brick - High draught/zigzag kiln',
    carbonPerKg: 0.59,
    totalPerKg: 0.59,
  },
  {
    materialId: 'block-dense-concrete',
    icmdName: 'Dense concrete block',
    carbonPerKg: 0.16,
    totalPerKg: 0.16,
  },
  {
    materialId: 'block-aac',
    icmdName: 'Aircrete (autoclaved aerated concrete)',
    carbonPerKg: 0.5,
    totalPerKg: 0.5,
  },
  {
    materialId: 'ceb',
    icmdName: 'OPC stabilized soil block',
    carbonPerKg: 0.096,
    totalPerKg: 0.096,
  },
  {
    materialId: 'rammed-earth',
    icmdName: 'Rammed earth',
    carbonPerKg: 0.092,
    biogenicPerKg: -0.1,
    totalPerKg: -0.0084,
  },

  /* ---------------- glass ---------------- */
  {
    materialId: 'glass-igu',
    icmdName: 'Float glass',
    carbonPerKg: 1.2,
    totalPerKg: 1.2,
    approximate: 'ICMD declares float glass; this material is a sealed double-glazed unit',
  },

  /* ---------------- timber and bio-based: fossil split out ---------------- */
  {
    materialId: 'softwood-sawn',
    icmdName: 'Air-dried sawn timber',
    carbonPerKg: 0.2,
    biogenicPerKg: -1.5,
    totalPerKg: -1.3,
  },
  {
    materialId: 'timber-rainscreen',
    icmdName: 'Kiln-dried timber',
    carbonPerKg: 1.07,
    biogenicPerKg: -1.5,
    totalPerKg: -0.43,
    approximate: 'ICMD declares kiln-dried timber generally, not a rainscreen profile',
  },
  {
    materialId: 'bamboo-laminated',
    icmdName: 'Bamboo flooring',
    carbonPerKg: 3.6,
    biogenicPerKg: -1.3,
    totalPerKg: 2.3,
    approximate: 'ICMD declares bamboo flooring, not a laminated structural section',
  },
  {
    materialId: 'straw-panel',
    icmdName: 'Straw bale',
    carbonPerKg: 0.1,
    biogenicPerKg: -1.5,
    totalPerKg: -1.4,
    approximate: 'ICMD declares loose bales, not a compressed panel',
  },

  /* ---------------- insulation ---------------- */
  { materialId: 'eps', icmdName: 'Expanded polystyrene insulation (EPS)', carbonPerKg: 2.9, totalPerKg: 2.9 },
  { materialId: 'mineral-wool', icmdName: 'Stone wool', carbonPerKg: 1.4, totalPerKg: 1.4 },
  {
    materialId: 'cellulose-insulation',
    icmdName: 'Cellulose insulation',
    carbonPerKg: 0.4,
    biogenicPerKg: -1.5,
    totalPerKg: -1.1,
  },
  {
    materialId: 'cork-board',
    icmdName: 'Cork insulation',
    carbonPerKg: 0.2,
    biogenicPerKg: -1.6,
    totalPerKg: -1.4,
  },
  {
    materialId: 'wood-fibre-board',
    icmdName: 'Woodwool board insulation',
    carbonPerKg: 1.12,
    biogenicPerKg: -0.42,
    totalPerKg: 0.7,
    approximate: 'ICMD declares woodwool board, a denser product than wood fibre board',
  },
  { materialId: null, icmdName: 'Glass wool', carbonPerKg: 2.5, totalPerKg: 2.5 },

  /* ---------------- finishes ---------------- */
  { materialId: 'plasterboard', icmdName: 'Plasterboard', carbonPerKg: 0.43, totalPerKg: 0.43 },
  {
    materialId: 'screed-sand-cement',
    icmdName: 'Cement floor screed (concrete screed)',
    carbonPerKg: 0.18,
    totalPerKg: 0.18,
  },
  {
    materialId: 'lime-plaster',
    icmdName: 'Cement/lime render for external wall finishes',
    carbonPerKg: 0.27,
    totalPerKg: 0.27,
    approximate: 'ICMD declares a cement/lime render, not a pure lime plaster',
  },
  { materialId: 'clay-tile', icmdName: 'Clay roof tile', carbonPerKg: 0.69, totalPerKg: 0.69 },
  { materialId: 'fibre-cement', icmdName: 'Fiber cement board', carbonPerKg: 0.41, totalPerKg: 0.41 },
  {
    materialId: 'limestone',
    icmdName: 'Stone floor tile',
    carbonPerKg: 0.056,
    totalPerKg: 0.056,
    approximate: 'ICMD declares a finished stone floor tile, not quarried block',
  },
];

/** Records that correspond to a material in this app's dataset. */
export const ICMD_MAPPED = ICMD_RECORDS.filter(
  (r): r is IcmdRecord & { materialId: string } => r.materialId !== null,
);

/**
 * Rows with no counterpart here — kept deliberately. They are the process
 * variants (steel route, brick kiln, cement blend) that answer the
 * plant-to-plant question with published figures instead of guesswork.
 */
export const ICMD_UNMAPPED = ICMD_RECORDS.filter((r) => r.materialId === null);
