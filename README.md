# Material Studio

Sustainable material selection from a 3D building model. Click any element of a
building, see what it is made of, what that costs in money and embodied carbon,
and which lower-impact materials could take its place.

React 18 · TypeScript · Vite · Tailwind · three.js · web-ifc · OpenRouter (`google/gemini-3.8-flash`)

```bash
npm install
npm run dev        # http://localhost:5173
```

`.env`:

```
OPENROUTER_API_KEY="sk-or-v1-..."
AI_MODEL="google/gemini-3.8-flash"   # optional, this is the default
GROQ_API_KEY="gsk_..."               # optional fallback, used only if the above is absent
```

Keys are read server-side only — by the Vite dev middleware in development and
by `server/index.mjs` in production — and never reach the browser. Swap models
by changing `AI_MODEL`; any OpenAI-compatible chat model on OpenRouter works.

---

## The idea

Pick a building, click a column or a facade panel, and the app tells you what it
is built from, how much of the building's carbon sits in it, and what you could
build it from instead. The substitution list is filtered to what is structurally
legitimate for that element and then reviewed by a model acting as engineer of
record, which will reject options that do not work.

## Where the carbon numbers come from

**31 of the 51 materials carry a real, published EPD.** They are downloaded
from [Ökobaudat](https://oekobaudat.de), the German federal construction
materials LCA database, by `scripts/fetch-epds.mjs`, which writes
`src/data/epds.json`. Every record keeps its UUID, so the app can link straight
to the source document and the figure is auditable:

```
concrete C30/37   0.1147   Transportbetonwerk Aachen-Haaren, 2025, EN 15804+A2
structural steel  0.5598   Structural Steel: Sections and merchant bars
green steel       0.2819   SALCOS® Beams and Sections
CLT               0.2498   Cross-laminated timber    (biogenic −1.616)
glass unit        1.7807   Insulated glazing, double pane
aluminium         6.2860   Aluminium profiles
```

Regenerate with `node scripts/fetch-epds.mjs`; diagnose a failing query with
`node scripts/probe-epds.mjs "<search term>"`.

### Why the model is never asked for a number

An LLM asked for a carbon factor returns a plausible figure from memory that
differs between runs and cites nothing. Embodied carbon is *measured* — plant
energy, fuel mix, transport — and third-party verified; that document is the
EPD. So the dataset supplies every number and the model only writes prose.

### What the importer had to get right

- **GWP-fossil, not GWP-total.** Under EN 15804+A2 a CLT panel's GWP-total is
  about −641 kgCO2e/m³ because the standard counts the carbon the tree absorbed.
  Comparing that against concrete would be nonsense, so GWP-fossil is the
  comparable headline and biogenic uptake is reported separately.
- **Unit notation.** Ökobaudat writes area as `qm` on most datasets and `m^2` on
  others. Matching only the SI spelling silently rejected every plasterboard,
  glass unit and membrane in the database.
- **Not the stated conversion factor.** Datasets disagree on whether
  "conversion factor to 1 kg" means kg per declared unit or its reciprocal,
  which produced a factor six orders of magnitude out. Only gross density and
  grammage are trusted, behind a plausibility gate of 0.001–30 kgCO2e/kg.
- **Hard `require` gates per material.** Without them a C12/15 mix stood in for
  structural C30/37, SALCOS green steel became the conventional steel baseline,
  and "non-**slated** bitumen sheet" matched natural slate.

### Indian supply chains — the region switch

Ökobaudat describes German plants on a German grid. For a project in India
those are simply the wrong numbers, and not by a little:

```
                      Ökobaudat (DE)   ICMD (IN)
extruded aluminium            6.286        33      5.2×
structural steel section      0.560         3.5    6.3×
steel reinforcement           0.598         2.6    4.4×
float glass                   1.781         1.2
ready-mix concrete, OPC       0.115         0.11
```

Coal-fired electricity and the BF-BOF/DRI steel routes account for most of the
gap. The header switch applies the **India Construction Materials Database**
(IFC / European Union, 2017, Table 16) over the Ökobaudat baseline; it covers
30 of the 51 materials, and the rest keep their Ökobaudat or estimate figure
and say so rather than being silently converted.

ICMD also answers *"it depends which plant"* with published figures instead of
guesswork — steel by route (BOF 2.8, DRI 2.1, EAF 0.83), brick by kiln
(Hoffman 0.31, Bulls trench 0.32, clamp 0.57, zigzag 0.59), concrete by binder
(OPC 0.11, 25% GGBS 0.089, 30% fly ash 0.084).

Two things the import had to get right. ICMD's headline column **includes
biogenic carbon** — air-dried sawn timber reads −1.3 — which is the GWP-total
trap this project already avoids once; Table 16 isolates biogenic uptake in its
own column, so the fossil figure is recovered as `total − biogenic` and the two
are carried separately. And an ICMD figure is a regional database value, not a
product declaration, so it is badged **India LCA database** rather than
**Verified EPD**; the German EPD is detached when the Indian factor is applied,
because that document describes a different product.

The study is 2017 and India's grid has decarbonised since, so the
electricity-intensive entries probably read high today. The UI says so.

### Transport to site (A4)

`A4 = mass in tonnes × distance in km × factor`, reported separately from
A1–A3 and never folded into it. A1–A3 comes from a published declaration; A4
comes from a distance and a mode the user picks, and merging them would lend
the assumption the credibility of the measurement.

```
road, heavy truck >16 t    0.071    kgCO2e/tonne-km   WRI India (0.062–0.080)
road, medium truck 7.5–16  0.108                      WRI India (0.095–0.120)
rail                       0.0095                     India GHG Program
```

Rail is about a seventh of road per tonne-km, so the mode question usually
matters more than the distance one. On the clinic model A4 is 2.1% of A1–A3 by
road and 0.3% by rail. Concrete dominates it on mass alone despite travelling
the shortest distance.

Distances default per material family — earth 20 km, concrete 60, steel 500,
metal 600 — on the reasoning that heavy low-value materials are sourced near
site while steel and glass come from fewer, more distant plants. They are
scenario defaults, not measurements; one figure typed into the panel overrides
every family.

### Replacement and end of life (B4, C1–C4)

The softest numbers here, and labelled as such on screen. A1–A3 is a measured
property of a material; how long a component is kept and what is done with it
afterwards are not properties of the material at all. EN 15978 calls these
scenarios, and every input is adjustable.

```
                      A1–A3    A4     B4      C
clinic, 60 yr         81.1%   1.7%   11.2%   6.0%
office, 60 yr         64.3%   0.8%   32.9%   2.0%
warehouse, 60 yr      79.3%   1.6%   14.7%   4.4%
```

Those B-stage shares sit in the 15–30% band RICS reports for a 60-year study
period. **Structure is specified to outlast the building, so B4 never touches
the frame** — it falls on sealed glazing units (35 yr), membranes (30 yr),
profiled cladding (40 yr), linings and renders. The office is highest because
it is mostly envelope; the warehouse was 0.4% until profiled steel cladding
stopped inheriting the 60-year life of the structural steel behind it.

A replacement is costed as a full cycle, not just new material: production,
delivery, and the removal and disposal of what it displaces.

Every one of the 51 materials resolves a service life and a disposal route
through a family default, with overrides only where a product genuinely
differs. Nothing falls through.

#### Timber is a loan, not a gift

A CLT panel is credited −1.64 kgCO2e/kg of stored biogenic carbon at A1–A3.
That carbon does not stay stored: landfilled or burnt, it returns to
atmosphere, and EN 15804 accounts for it leaving the system at C. Reporting the
credit without the release would make timber look permanently negative.

So the release is stated explicitly, and **only reuse defers it** — of 21
bio-based materials, 20 hand the carbon back and reclaimed timber passes it to
the next building instead.

### The 20 materials without an EPD

Reclaimed steel and timber, basalt rebar, LC3, geopolymer and CO2-cured
concrete, mycelium composite, laminated bamboo, zinc, slate and limestone have
no usable Ökobaudat record. Their figures stay as industry estimates and are
labelled **Estimate** in the UI, against a **Verified EPD** badge for the rest.
The **EPD only** switch in the header — on by default — keeps unevidenced
materials out of the substitution lists entirely.

That gap is worth noticing rather than hiding: the materials with the best
carbon story are often the ones with the thinnest data behind them.

### Costs — why a currency conversion is the wrong fix

Converting a European rate into rupees keeps European wages inside it, and the
resulting error is neither uniform nor small:

```
                €-derived    Indian rate
brickwork       ₹26/kg       ₹3.11/kg     88% too high
cement plaster  ₹40/kg       ₹9/kg        77% too high
AAC block       ₹18/kg       ₹5.17/kg     71% too high
concrete        ₹4.93/kg     ₹3.39/kg     31% too high
rebar           ₹96.80/kg    ₹133.70/kg   38% too LOW
aluminium       ₹369.60/kg   ₹354/kg      about right
```

The pattern is the point. Globally-traded commodities — steel sections,
aluminium, glass — price much the same anywhere. Labour-heavy, locally-made
items do not, because the labour in a supply-and-fix rate is Indian labour.
Brick and block were overstated by three to eight times while reinforcement was
understated by nearly 40%, which is enough to reverse a cost conclusion.

Indian rates come from **CPWD DSR 2023**, the current civil edition and the
document Indian public works price against. DSR quotes items of work per m³ or
per quintal, so each per-kg figure records its derivation — `₹8,127.80/m³ ÷
2400 kg/m³` — and can be checked rather than taken on trust. Selecting the
India region switches the display to rupees, so a ₹133.70/kg schedule rate
reads back as exactly ₹133.70/kg.

These are **Delhi rates at a 2023 base**. Every state publishes its own
Schedule of Rates and they differ materially; CPWD issues a cost index to move
a base rate to a location and date. A real estimate uses the project's own SOR,
and the UI says so rather than implying a national price.

## How the quantities are produced

- **Geometry is the quantity take-off.** Each parametric element declares the
  boxes it draws; net volume is that box volume × the element's `solidity` ×
  each material's composition fraction. The same data draws the model and
  schedules it, so the figures cannot drift from what you are looking at.
- **`solidity`** is how much of the drawn envelope is real material. A 305×305
  UC drawn as a 360 mm box is 13.5% steel; a 90 mm window band is 15% glass and
  frame and the rest air.
- **Substitutions are compared at equal volume**, stated plainly on screen. An
  earlier version applied resize multipliers for equal structural duty; they
  were removed because they were the author's rules of thumb rather than
  measured data. If a substitute really needs a bigger section, the model's
  written review says so.

## Real IFC models — where the materials actually come from

`.glb` is a *rendering* format. It stores how a surface should look, not what
it is built from, and public GLB buildings prove it: Khronos' Virtual City has
materials named `VMtl01`, `_22jyj`, `Scrape04`.

**IFC is different.** It is the open BIM standard Revit exports to, and it
carries the material every element was specified with:

```
IFCMATERIAL('Concrete, Cast-in-Place gray')
IFCMATERIAL('Metal - Steel - 345 MPa')
IFCMATERIAL('Masonry - Brick')
IFCMATERIAL('Roofing - EPDM Membrane')
```

The app parses IFC with `web-ifc` (lazy-loaded, it is a few MB), reads each
element's `IfcRelAssociatesMaterial`, and measures volume from the file's own
geometry. So for an IFC model nothing about the material or the quantity is
invented here — both come out of the file.

The whole-life panel runs on an uploaded IFC too, not only the sample
buildings: `src/lib/ifcQuantities.ts` walks every mesh, measures its volume
from the file's own geometry and maps its material names, then feeds the same
A4/B4/C rollup. What it reports it also qualifies — how many elements were
costed, how many had geometry too open to measure honestly, and which material
names had no rule.

One assumption lives there, and only one. A parametric element declares what
fraction of it each material is; IFC does not — `IfcRelAssociatesMaterial`
names an element's materials without saying how much of each. So where an
element maps to several materials its volume is divided equally between them,
and the panel says how many elements that affected.

`src/lib/ifcMaterialMap.ts` maps those raw strings onto the carbon dataset by
ordered regex rules. The mapping is shown in the UI — raw IFC name above, the
matched dataset entry and its factor below — so a wrong match is visible rather
than buried. An unmatched name is reported as unmatched and gets no number.

**Generate** steps through the catalogue, which is listed live from the
web-ifc public test corpus at runtime (`src/lib/ifcCatalogue.ts`). Roughly 25
real buildings, smallest first. Nothing is bundled into this repo, so no
third-party licence rides along.

## Layout

```
server/insight.mjs   Groq handler, framework-free (no HTTP coupling)
server/http.mjs      request plumbing shared by dev middleware and prod server
server/index.mjs     production server: serves dist/ + /api
vite.config.ts       mounts the same /api handler in dev

src/data/materials.ts        carbon + cost database, with sources and hazards
src/data/swapRules.ts        swap pools, equal-duty resizing, thermal lambdas
src/data/buildings/*.ts      the parametric models — geometry + schedule
src/lib/quantities.ts        take-off, rollup, substitution deltas
src/lib/sceneBuilder.ts      one merged mesh per scheduled element
src/components/studio/*      viewer, library, panels
```

## Deploy

Any Node host:

```bash
npm run build
PORT=8080 OPENROUTER_API_KEY=sk-or-v1-... npm start
```

Serves the built SPA and `/api` from one process. Set the key as an environment
variable in the host's dashboard rather than shipping `.env`.

On Vercel there is no long-running process, so `/api` runs as two functions
instead — `api/insight.js` and `api/health.js`, thin wrappers over the same
`server/insight.mjs`. `vercel.json` builds `dist/` and rewrites every non-`/api`
path to `index.html` for the SPA.

```bash
vercel login
vercel --prod            # set OPENROUTER_API_KEY in the dashboard first
```

`vercel deploy --temporary` deploys with no account, but the resulting URL is
firewall-blocked until claimed, so it is only useful as a build check.
