/**
 * Expected mappings for material names a real IFC export might contain.
 *
 * Each case is [name, expected]. `expected` is a dataset id, or 'NONE' where
 * the right answer is "recognised, but carries no embodied carbon", or
 * 'UNMATCHED' where refusing to guess is correct.
 *
 * Run with: npm run check:materials
 */
export const CASES = [
  // steel
  ['Metal - Steel - 345 MPa','steel-section-virgin'], ['Structural Steel','steel-section-virgin'],
  ['S355 Section','steel-section-virgin'], ['Stahl','steel-section-virgin'],
  ['Mild Steel','steel-section-virgin'], ['Stainless Steel','steel-section-virgin'],
  ['TMT Bar Fe500','rebar-virgin'], ['Reinforcement Bar','rebar-virgin'], ['Rebar','rebar-virgin'],
  ['Galvanised Steel Sheet','steel-sheet-galv'], ['GI Sheet','steel-sheet-galv'],
  ['Galvalume Roofing Sheet','steel-sheet-galv'], ['Metal Stud','steel-sheet-galv'],
  ['Steel Deck','steel-sheet-galv'], ['Colorbond','steel-sheet-galv'],
  // concrete
  ['Concrete, Cast-in-Place gray','concrete-c3240-cem1'], ['Reinforced Concrete','concrete-c3240-cem1'],
  ['RCC M30','concrete-c3240-cem1'], ['PCC 1:4:8','concrete-c3240-cem1'], ['M25 Concrete','concrete-c3240-cem1'],
  ['Stahlbeton','concrete-c3240-cem1'], ['Ready Mix Concrete','concrete-c3240-cem1'],
  ['Concrete with fly ash','concrete-flyash30'], ['Precast Concrete Panel','precast-concrete-panel'],
  ['Hollow Core Slab','precast-concrete-panel'], ['Shotcrete','shotcrete'],
  ['GRC Panel','grc-panel'], ['Ferrocement','ferrocement-panel'],
  ['Sand-cement screed','screed-sand-cement'], ['Cement Mortar','screed-sand-cement'],
  ['Grout','screed-sand-cement'], ['White Portland Cement','screed-sand-cement'],
  // masonry
  ['Brick, Common','brick-common'], ['Red Clay Brick','brick-common'], ['Ziegel','brick-common'],
  ['Concrete Block','block-dense-concrete'], ['Dense Concrete Block','block-dense-concrete'],
  ['Aerated Concrete Block','block-aac'], ['AAC Block','block-aac'], ['Thermalite Block','block-aac'],
  ['CLC Block','block-lightweight-concrete'], ['Lightweight Concrete Block','block-lightweight-concrete'],
  ['Medium Density Concrete Block','block-medium-concrete'], ['Honeycomb Brick','honeycomb-brick'],
  ['Fly Ash Brick','falg-block'], ['Microconcrete Roof Tile','microconcrete-roof-tile'],
  ['Clay Roof Tile','clay-tile'], ['Terracotta Tile','clay-tile'],
  // earth
  ['Rammed Earth','rammed-earth'], ['Adobe','ceb'], ['Mud Brick','ceb'],
  ['Compressed Stabilised Earth Block','ceb'], ['Cob','ceb'], ['Hempcrete','hempcrete'],
  ['Mud Plaster','mud-plaster'], ['PFA stabilised soil block','pfa-soil-block'],
  // timber
  ['Cross Laminated Timber','clt'], ['CLT Panel','clt'], ['Mass Timber','clt'],
  ['Nail Laminated Timber','clt'], ['Glulam Beam','glulam'], ['LVL','lvl'],
  ['Timber Joist','softwood-sawn'], ['Wood - Softwood','softwood-sawn'], ['Pine','softwood-sawn'],
  ['Oak','softwood-sawn'], ['Teak Wood','softwood-sawn'], ['Wood - Stained','softwood-sawn'],
  ['Reclaimed Timber','timber-reclaimed'], ['Salvaged Wood','timber-reclaimed'],
  ['Plywood','plywood'], ['Block Board','plywood'], ['OSB','plywood'],
  ['MDF Board','particle-board'], ['Chipboard','particle-board'], ['Bamboo','bamboo-laminated'],
  // glass + metal
  ['Glass','glass-igu'], ['Float Glass','glass-igu'], ['Toughened Glass','glass-igu'], ['DGU','glass-igu'],
  ['Aluminum','aluminium-primary'], ['Aluminium Window','aluminium-primary'],
  ['Aluminium Composite Panel','aluminium-composite-cladding'],
  ['Profiled Aluminium Cladding','aluminium-cladding-profiled'],
  ['Copper','copper-sheet'], ['Zinc','zinc-standing-seam'], ['uPVC Window','upvc-window-frame'],
  // insulation
  ['Mineral Wool','mineral-wool'], ['Rockwool','mineral-wool'], ['Glass Wool','glass-wool'],
  ['EPS','eps'], ['XPS Insulation','eps'], ['Expanded Polystyrene','eps'],
  ['Polyurethane Insulation','pu-insulation-pentane'], ['PIR Board','pu-insulation-pentane'],
  ['Cellulose Insulation','cellulose-insulation'], ['Wood Fibre Board','wood-fibre-board'],
  // finishes and flooring
  ['Plasterboard','plasterboard'], ['Gypsum Wall Board','gypsum-panel'],
  ['Gypsum Plaster','gypsum-plaster'], ['Plaster of Paris','gypsum-plaster'],
  ['Cement Plaster','cement-plaster'], ['Lime Plaster','lime-plaster'], ['Lime Mortar','lime-mortar'],
  ['Vitrified Tile','ceramic-tile-vitrified'], ['Ceramic Wall Tile','ceramic-tile-glazed'],
  ['Mosaic Tile','terrazzo-tile'], ['Terrazzo','terrazzo-tile'],
  ['Carpet','carpet-nylon'], ['Carpet Tile','carpet-tile-nylon'],
  ['Vinyl Flooring','vinyl-flooring'], ['Linoleum','linoleum-tile'], ['Rubber Flooring','rubber-flooring'],
  ['Laminate Flooring','wood-laminate-flooring'], ['Parquet','wood-laminate-flooring'],
  ['Jute Flooring','jute-flooring'], ['Cork Flooring Tile','cork-flooring-tile'],
  ['Fibre Cement','fibre-cement'], ['Cement Board','fibre-cement'], ['Cementitious Backer Board','fibre-cement'],
  // stone + membrane
  ['Granite','limestone'], ['Marble','limestone'], ['Kota Stone','limestone'],
  ['Sandstone','limestone'], ['Laterite Stone','limestone'], ['Slate','slate-natural'],
  ['EPDM Membrane','epdm-membrane'], ['Bitumen','epdm-membrane'], ['APP Membrane','epdm-membrane'],
  ['Asphalt Shingle','asphalt-shingle'],
  // things that are deliberately not materials
  ['Air Gap','NONE'], ['<Unnamed>','NONE'], ['Default New Material','NONE'],
  ['Default New Material(10)','NONE'], ['Default Wall','NONE'],
  ['light pink','NONE'], ['black tile','NONE'], ['little bit dark pink','NONE'],
  ['Emulsion Paint','NONE'], ['Primer','NONE'], ['Gravel','NONE'], ['Sand','NONE'],
  ['River Sand','NONE'], ['M Sand','NONE'], ['20mm Aggregate','NONE'],
  ['Topsoil','NONE'], ['Vapour Barrier','NONE'], ['Asphalt, Pavement, Light Grey','NONE'],
];
