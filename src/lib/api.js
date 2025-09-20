/*
  API helper functions. Use fetch and react-query for integration in components.
  All network calls return JSON serializable objects used in UI.
*/

const GEMINI_ENDPOINT = import.meta.env.VITE_GEMINI_ENDPOINT || 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
const GEMINI_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GOOGLE_KEY = import.meta.env.VITE_GOOGLE_CSE_API_KEY;
const GOOGLE_CX = import.meta.env.VITE_GOOGLE_CX;

function tryParseJsonLoose(text) {
  if (typeof text !== 'string') return null;
  const cleaned = text
    .replace(/^```[a-zA-Z]*\n?/, '')
    .replace(/```\s*$/, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first !== -1 && last !== -1 && last > first) {
      const candidate = cleaned.slice(first, last + 1);
      try { return JSON.parse(candidate); } catch (_) {}
    }
  }
  return null;
}

async function callGemini(prompt) {
  if (!GEMINI_KEY) throw new Error('Missing GEMINI key in env');
  const url = `${GEMINI_ENDPOINT}?key=${GEMINI_KEY}`;
  const body = {
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }]
      }
    ],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 800
    }
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error('Gemini API error: ' + text);
  }
  const json = await res.json();
  const parts = json?.candidates?.[0]?.content?.parts;
  const textOut = Array.isArray(parts) && parts.length > 0 ? (parts[0].text ?? JSON.stringify(parts[0])) : (json?.output ?? '');
  if (typeof textOut === 'string') {
    const parsed = tryParseJsonLoose(textOut);
    if (parsed !== null) return parsed;
    return { text: textOut, raw: json };
  }
  return textOut;
}

export async function classifyPrompt(prompt) {
  const classifierPrompt = `You are a classifier. Classify the user's prompt into 0 (AI-only), 1 (Google-only), or 2 (AI+Google).\nReturn EXACTLY ONE minified JSON object with keys: decision (0|1|2) and optional reason.\nSTRICT: No prose, no markdown, no code fences, no extra keys.\nExamples: {\"decision\":0} or {\"decision\":2,\"reason\":\"needs both\"}.\n\nUSER_PROMPT: ${prompt}`;
  const resp = await callGemini(classifierPrompt);
  if (typeof resp === 'object' && resp !== null && 'decision' in resp) return resp;
  if (typeof resp === 'string') {
    try { return JSON.parse(resp); } catch (e) { throw new Error('Invalid classifier output: ' + resp); }
  }
  throw new Error('Unexpected classifier response: ' + JSON.stringify(resp));
}

export async function convertToSearchQuery(prompt) {
  const p = `Convert the user's prompt into a short optimized Google search query string.\nReturn EXACTLY ONE minified JSON object: {\"search_query\":\"...\"}.\nSTRICT: No prose, no markdown, no code fences, no extra keys.\n\nUSER_PROMPT: ${prompt}`;
  const resp = await callGemini(p);
  if (resp && resp.search_query) return resp;
  if (typeof resp === 'string') {
    try { return JSON.parse(resp); } catch (e) { return { search_query: resp }; }
  }
  throw new Error('Invalid convertToSearchQuery response');
}

export async function getAIResponse(prompt) {
  const p = `Answer the user prompt as a conversational AI response.\nReturn EXACTLY ONE minified JSON object: {\"content\":\"...\"}.\nSTRICT: No prose, no markdown, no code fences, no extra keys.\n\nUSER_PROMPT: ${prompt}`;
  const resp = await callGemini(p);
  if (resp && resp.content) return resp;
  if (typeof resp === 'string') return { content: resp };
  return { content: typeof resp === 'string' ? resp : JSON.stringify(resp) };
}

export async function runGoogleSearch(query) {
  if (!GOOGLE_KEY || !GOOGLE_CX) throw new Error('Missing Google CSE key or CX');
  const url = `https://www.googleapis.com/customsearch/v1?key=${GOOGLE_KEY}&cx=${GOOGLE_CX}&q=${encodeURIComponent(query)}&num=5`;
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text();
    throw new Error('Google CSE error: ' + text);
  }
  const json = await res.json();
  const items = json.items || [];
  return items.slice(0,5).map(it => ({ title: it.title, snippet: it.snippet, link: it.link }));
}

export default { classifyPrompt, convertToSearchQuery, getAIResponse, runGoogleSearch };

