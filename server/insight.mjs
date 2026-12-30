/**
 * Framework-free AI handler.
 *
 * Deliberately knows nothing about HTTP so the same code can run behind the
 * Vite dev middleware, the standalone Node server, or a serverless wrapper.
 *
 * Division of labour:
 *   - Quantities (volume, mass) come from the model geometry in the browser.
 *   - The current material's name comes from the building or the IFC file.
 *   - Everything else here — the descriptions, the disadvantages, the list of
 *     alternatives and their carbon and cost estimates — is written by the
 *     model. Those percentages are informed estimates, not measured values,
 *     and the UI labels them as such.
 */

/**
 * Providers, in preference order. OpenRouter is used when a key for it is
 * present; Groq is the fallback.
 *
 * Both speak the OpenAI chat-completions shape, so only the endpoint, the
 * default model and the token-limit parameter name differ.
 */
const PROVIDERS = {
  openrouter: {
    url: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'google/gemini-3.8-flash',
    maxTokensField: 'max_tokens',
    headers: (key) => ({
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      // OpenRouter attributes usage to these; harmless if the app is local.
      'HTTP-Referer': 'http://localhost:5173',
      'X-Title': 'Material Studio',
    }),
  },
  groq: {
    url: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'openai/gpt-oss-120b',
    maxTokensField: 'max_completion_tokens',
    headers: (key) => ({
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    }),
  },
};

const TIMEOUT_MS = 90_000;
const MAX_OUTPUT_TOKENS = 4000;

/**
 * Decide which provider to talk to from whatever keys are configured.
 * @param {{openrouterKey?: string, groqKey?: string, model?: string}} config
 */
export function resolveProvider(config = {}) {
  if (config.openrouterKey) {
    return {
      name: 'openrouter',
      key: config.openrouterKey,
      model: config.model || PROVIDERS.openrouter.defaultModel,
      ...PROVIDERS.openrouter,
    };
  }
  if (config.groqKey) {
    return {
      name: 'groq',
      key: config.groqKey,
      model: config.model || PROVIDERS.groq.defaultModel,
      ...PROVIDERS.groq,
    };
  }
  return null;
}

const SYSTEM_PROMPT = `You are a chartered structural and materials engineer advising on embodied-carbon reduction for a building project.

Rules you must follow:
- Be specific to the element described. A foundation, a transfer beam and a partition wall have completely different constraints.
- Base your carbon and cost estimates on published LCA data you know, such as the ICE database and EN 15804 EPDs. Give realistic percentages, not round guesses, and keep them consistent with the relative ordering those sources would give.
- Fire resistance, durability in ground contact, moisture exposure, span and axial capacity, acoustic separation and code acceptance are all legitimate reasons to rule an option out. Do not propose something that fails one of them.
- Write for a competent engineer. No marketing language, no hedging filler, no restating the question.
- Keep every string under 220 characters. Plain sentences.
- Reply with valid JSON only, matching the requested shape exactly.`;

/** @param {string} s @param {number} n */
function clampText(s, n) {
  const t = String(s ?? '').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

/** @param {unknown} v @param {number} max @param {number} len */
function clampList(v, max, len) {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x) => typeof x === 'string' && x.trim())
    .slice(0, max)
    .map((x) => clampText(x, len));
}

/** Describe the element in the words an engineer would use. */
function describeElement(p) {
  const q = p.quantities ?? {};
  const bits = [
    `Element: ${p.elementName || 'unnamed element'}`,
    `Structural role: ${p.role || 'unknown'}`,
    `Current material: ${p.material || 'unknown'}`,
  ];
  if (q.volumeM3) bits.push(`Volume: ${Number(q.volumeM3).toFixed(2)} m3`);
  if (q.massKg) bits.push(`Mass: ${Math.round(Number(q.massKg)).toLocaleString('en-GB')} kg`);
  if (q.count && q.count > 1) bits.push(`Instances in model: ${q.count}`);
  if (p.span) bits.push(`Governing span: ${p.span}`);
  if (p.exposure) bits.push(`Exposure: ${p.exposure}`);
  if (p.building) bits.push(`Building context: ${p.building}`);
  const lc = p.lifecycle;
  if (lc) {
    bits.push(
      `Project scenario: delivered ${lc.distanceKm} km by ${lc.mode}; assessed over ${lc.studyPeriodYears} years; this material's end-of-life route is ${lc.endOfLife}.`,
    );
  }
  return bits.join('\n');
}

const PROFILE_SHAPE = `{
  "description": string,                   // 4-6 sentences: what this material is, how it is made, and why it ends up in THIS element. Write it as flowing prose, not a list.
  "disadvantages": [string]                // 4-5 items: environmental, health and practical downsides. One full sentence each.
}`;

/**
 * Material triage. Deliberately gated in the order a person would ask:
 * is it a material at all, does it carry embodied carbon, and only then what
 * is it nearest to. The model never supplies a number — the figure comes from
 * whichever dataset entry it points at, so the answer stays reproducible.
 */
const CLASSIFY_SHAPE = `{
  "isMaterial": boolean,                   // false for placeholders ("Default New Material"), colours ("light pink"), layer names, modelling aids
  "carbonBearing": boolean,                // false for paint films, air gaps, site fill and other things with no meaningful embodied carbon in a building take-off
  "nearestMaterialId": string,             // the id from the supplied list this name most likely denotes, or "" if genuinely unclear
  "confidence": "high" | "medium" | "low",
  "reasoning": string                      // one sentence, plain, saying what you think the name denotes and why
}`;

const REVIEW_SHAPE = `{
  "options": [
    {
      "name": string,                      // the alternative material, e.g. "Cross-laminated timber (CLT)"
      "description": string,               // 3-5 sentences: what it is, how it is made, and how it would work in THIS element. Flowing prose.
      "advantages": [string],              // 3-4 items, one full sentence each
      "carbonDeltaPct": number,            // your best estimate of the change in embodied carbon vs the current material, as a percentage. Negative means lower.
      "costDeltaPct": number,              // same for cost. Negative means cheaper.
      "caution": string                    // one sentence: the main thing that could stop this working here. Empty string if nothing significant.
    }
  ]
}`;

function buildPrompt(kind, payload) {
  const element = describeElement(payload);

  if (kind === 'classify') {
    const ids = Array.isArray(payload.candidates) ? payload.candidates.slice(0, 200) : [];
    return `An IFC building model labels one of its elements with this material name:

  "${payload.material}"

${payload.role ? `The element's structural role is: ${payload.role}\n` : ''}Work through three questions in order and stop being generous at the first one that fails.

1. Is this the name of a real construction material at all? Model authors frequently leave placeholders ("Default New Material", "Default Wall"), colours ("light pink", "black tile"), or layer and modelling-aid names. Those are not materials. Say so rather than inventing a construction for them.
2. If it is a material, does it carry embodied carbon worth counting in a building take-off? A paint film, an air cavity, site fill or a thin applied coating does not.
3. Only if both hold, say which of these dataset ids it most likely denotes. Pick the nearest honest match, and return "" rather than forcing one.

Dataset ids available:
${ids.join(', ')}

Return JSON of exactly this shape:
${CLASSIFY_SHAPE}`;
  }

  if (kind === 'profile') {
    return `${element}

Profile the current material as used in this element. Return JSON of exactly this shape:
${PROFILE_SHAPE}`;
  }

  return `${element}

Propose 4 to 6 lower-impact materials that could replace the current material in this element. Choose them yourself from the full range of construction materials — conventional low-carbon options, bio-based materials and emerging products all count.

Rules for this list:
- Every option must be able to do this element's actual job. Do not offer a non-structural material for a structural element, or an unprotected combustible where fire resistance governs.
- Order them best first on WHOLE-LIFE carbon under the project scenario above, not on the factory-gate figure alone. A material with a low product-stage figure can lose its advantage once delivery, replacement over the study period and its end-of-life route are counted — timber's stored carbon returns to atmosphere unless the route is reuse.
- If an option only wins under a different scenario — a shorter haul, a longer service life, a commitment to reuse — say so in "caution" rather than silently assuming it.
- Give your honest best estimate of the carbon and cost change as percentages. If an option is more expensive, say so with a positive number.
- Say in "caution" what would most likely stop it being used here.

Return JSON of exactly this shape:
${REVIEW_SHAPE}`;
}

function normaliseProfile(raw) {
  return {
    description: clampText(raw.description || '', 1200),
    disadvantages: clampList(raw.disadvantages, 5, 300),
  };
}

/** Keep a percentage believable without silently rewriting the model's answer. */
function clampPct(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.max(-99, Math.min(500, Math.round(n)));
}

function normaliseClassification(raw, candidates) {
  const allowed = new Set(Array.isArray(candidates) ? candidates : []);
  const id = typeof raw.nearestMaterialId === 'string' ? raw.nearestMaterialId.trim() : '';
  const conf = ['high', 'medium', 'low'].includes(raw.confidence) ? raw.confidence : 'low';
  return {
    isMaterial: raw.isMaterial === true,
    carbonBearing: raw.carbonBearing === true,
    // An id the app does not have is worse than no id: it would silently
    // resolve to nothing. Only ids from the supplied list survive.
    nearestMaterialId: allowed.has(id) ? id : '',
    confidence: conf,
    reasoning: clampText(raw.reasoning || '', 240),
  };
}

function normaliseReview(raw) {
  return {
    options: (Array.isArray(raw.options) ? raw.options : [])
      .filter((o) => o && typeof o.name === 'string' && o.name.trim())
      .slice(0, 6)
      .map((o, i) => ({
        id: `${i}-${String(o.name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: clampText(o.name, 80),
        description: clampText(o.description || '', 900),
        advantages: clampList(o.advantages, 4, 300),
        carbonDeltaPct: clampPct(o.carbonDeltaPct),
        costDeltaPct: clampPct(o.costDeltaPct),
        caution: clampText(o.caution || '', 300),
      })),
  };
}

/**
 * @param {{kind: string} & Record<string, unknown>} body
 * @param {{openrouterKey?: string, groqKey?: string, model?: string}} config
 * @returns {Promise<{status: number, body: unknown}>}
 */
export async function handleInsight(body, config) {
  const kind = body?.kind;
  if (kind !== 'profile' && kind !== 'review' && kind !== 'classify') {
    return { status: 400, body: { error: 'kind must be "profile", "review" or "classify".' } };
  }
  if (kind === 'classify' && !body?.material) {
    return { status: 400, body: { error: 'material is required.' } };
  }
  if (kind !== 'classify' && (!body?.material || !body?.role)) {
    return { status: 400, body: { error: 'material and role are required.' } };
  }
  const provider = resolveProvider(config);
  if (!provider) {
    return {
      status: 503,
      body: {
        error:
          'No AI key on the server. Set OPENROUTER_API_KEY (or GROQ_API_KEY) in the server environment — .env locally, the host\'s dashboard when deployed — then reload this page.',
      },
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(provider.url, {
      method: 'POST',
      headers: provider.headers(provider.key),
      body: JSON.stringify({
        model: provider.model,
        temperature: 0.25,
        [provider.maxTokensField]: MAX_OUTPUT_TOKENS,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildPrompt(kind, body) },
        ],
      }),
      signal: controller.signal,
    });

    const text = await res.text();

    if (!res.ok) {
      let detail = '';
      try {
        detail = JSON.parse(text)?.error?.message ?? '';
      } catch {
        detail = '';
      }
      if (res.status === 401) {
        return { status: 502, body: { error: `${provider.name} rejected the API key. Check your key in .env.` } };
      }
      if (res.status === 429) {
        return { status: 502, body: { error: `${provider.name} rate limit reached. Wait a few seconds and retry.` } };
      }
      return {
        status: 502,
        body: { error: clampText(detail || `${provider.name} returned HTTP ${res.status}.`, 240) },
      };
    }

    const completion = JSON.parse(text);
    const content = completion?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      return { status: 502, body: { error: `${provider.name} returned an empty answer. Retry.` } };
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      return { status: 502, body: { error: `${provider.name} returned malformed JSON. Retry.` } };
    }

    const result =
      kind === 'profile'
        ? normaliseProfile(parsed)
        : kind === 'classify'
          ? normaliseClassification(parsed, body.candidates)
          : normaliseReview(parsed);
    return { status: 200, body: { ...result, model: provider.model } };
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { status: 504, body: { error: 'The AI request timed out. Retry.' } };
    }
    return { status: 502, body: { error: clampText(err?.message || `Could not reach ${provider.name}.`, 240) } };
  } finally {
    clearTimeout(timer);
  }
}


