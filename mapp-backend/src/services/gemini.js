const { GoogleGenAI } = require('@google/genai');
const { gemini } = require('../config/env');

// The app gives up on a request after 15 s, so the fallback has to be ready before that.
const TIMEOUT_MS = 10_000;
const MAX_PICKS = 3;

const client = gemini.apiKey ? new GoogleGenAI({ apiKey: gemini.apiKey }) : null;

const SYSTEM = `Ti si savjetnik za parfeme u bosanskoj prodavnici dekanata DEKANTCE.
Od ponuđenih parfema izaberi najviše ${MAX_PICKS} koja najbolje odgovaraju kupcu, od najboljeg prema slabijem.
Gledaj omiljene note, priliku, godišnje doba i cijeli sastav parfema.
Za svaki napiši objašnjenje na bosanskom jeziku (ijekavica, latinica), jedna do dvije kratke rečenice, obraćaj se sa "ti".
Objasni zašto odgovara baš toj prilici i sezoni. Oslanjaj se samo na date podatke, ne izmišljaj note ni osobine.
Ne spominji cijenu, količinu ni zalihe.
"match" je tvoja procjena podudaranja od 50 do 98.`;

const schemaFor = (ids) => ({
  type: 'object',
  properties: {
    picks: {
      type: 'array',
      minItems: 1,
      maxItems: MAX_PICKS,
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', enum: ids },
          match: { type: 'integer' },
          reason: { type: 'string' },
        },
        required: ['id', 'match', 'reason'],
      },
    },
  },
  required: ['picks'],
});

/** Keeps only valid, distinct picks from the given products, best match first. */
function readPicks(text, products) {
  const seen = new Set();
  return (JSON.parse(text).picks || []).flatMap((pick) => {
    const product = products[Number(String(pick.id).slice(1)) - 1];
    const reason = typeof pick.reason === 'string' ? pick.reason.trim() : '';
    if (!product || !reason || !Number.isFinite(pick.match) || seen.has(product.id)) return [];
    seen.add(product.id);
    return [{ productId: product.id, match: Math.round(Math.min(98, Math.max(50, pick.match))), reason }];
  }).sort((a, b) => b.match - a.match).slice(0, MAX_PICKS);
}

/** Google's own message (bad key, limit reached...) instead of the SDK's generic one. */
function describe(error) {
  try {
    return `${error.statusCode} ${[JSON.parse(error.body)].flat()[0].error.message}`.slice(0, 300);
  } catch {
    return String(error.message).slice(0, 300);
  }
}

/**
 * Asks Gemini to choose among `products`. Returns null when there is no key, or when Gemini
 * fails, is too slow or answers with nothing usable; the caller then uses its own ranking.
 * Only questionnaire answers and catalog data are sent, never anything about the user.
 */
async function pickPerfumes(answers, products) {
  if (!client || !products.length) return null;
  let timer;
  try {
    const request = client.interactions.create({
      model: gemini.model,
      store: false,
      system_instruction: SYSTEM,
      input: JSON.stringify({
        kupac: answers,
        parfemi: products.map((p, i) => ({
          id: `p${i + 1}`, naziv: p.name, brend: p.brand.name, opis: p.description, porodica: p.fragrance_family,
          za: p.gender, koncentracija: p.concentration, gornje_note: p.top_notes, srednje_note: p.heart_notes, bazne_note: p.base_notes,
        })),
      }),
      response_format: { type: 'text', mime_type: 'application/json', schema: schemaFor(products.map((_, i) => `p${i + 1}`)) },
      generation_config: { thinking_level: 'low' },
    }, { timeout: TIMEOUT_MS, maxRetries: 0 });
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no answer in ${TIMEOUT_MS} ms`)), TIMEOUT_MS);
    });
    const { output_text: text } = await Promise.race([request, timeout]);
    const picks = readPicks(text, products);
    return picks.length ? picks : null;
  } catch (error) {
    console.error(`Gemini unavailable, using rule-based recommendations: ${describe(error)}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { pickPerfumes };
