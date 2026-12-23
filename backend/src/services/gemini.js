// Gemini is used for three jobs: turning meal text into structured items, wording chatbot answers
// from data we retrieve, and answering common WhatsApp questions from the gym info. It never
// supplies calories or macros.
import { z } from 'zod';
import { env } from '../config/env.js';
import { AiCallLog } from '../models/index.js';
import { checkSupportAnswer } from './supportGuard.js';

export class AiUnavailableError extends Error {
  constructor(message) {
    super(message);
    this.status = 503;
  }
}

const UNITS = ['serving', 'piece', 'plate', 'cup', 'bowl', 'glass', 'gram'];
const parsedSchema = z.object({
  items: z
    .array(
      z.object({
        name: z.string().min(1).max(80),
        quantity: z.number().positive().max(5000),
        unit: z.enum(UNITS),
      }),
    )
    .max(20),
});

const PARSE_INSTRUCTION = `You read meal descriptions written by gym members in Pakistan, in English or Roman Urdu.
Return ONLY JSON of the form {"items":[{"name":string,"quantity":number,"unit":string}]}.
Rules:
- unit is one of: serving, piece, plate, cup, bowl, glass, gram.
- name is the food in simple English or common Roman Urdu (for example "roti", "daal chawal", "chicken karahi", "chai").
- Keep common combined dishes together, for example "daal chawal" is one item.
- "aur", "and", "ke saath", "with" separate items. "ek" = 1, "do" = 2, "teen" = 3, "aadha" = 0.5, "half" = 0.5.
- If no quantity is given use 1. If grams are given use unit "gram".
- Never include calories, macros, prices or any nutrition numbers.
- If the text contains no food return {"items":[]}.`;

const CHAT_INSTRUCTION = `You are the PrimeFit nutrition helper for a gym member in Pakistan.
Answer ONLY from the DATA block you are given. If the data does not contain the answer, say you do not know and suggest asking their coach.
Never give a medical diagnosis. Never suggest extreme dieting, fasting for weight loss, or going below the given calorie target.
Only mention foods that appear in DATA.candidateFoods or DATA.todayPlan. Use the nutrition numbers exactly as given.
Reply in the same language style as the question: English, or Roman Urdu if the question is in Roman Urdu.
Keep the answer under 80 words.
Return ONLY JSON: {"answer": string, "foodsUsed": [exact food names from DATA that you mentioned]}.`;

async function logCall(userId, kind, success, tokens, error) {
  try {
    await AiCallLog.create({ userId, kind, success, tokens, error: error ? String(error).slice(0, 300) : undefined });
  } catch {
    /* logging must never break the request */
  }
}

async function callGemini(systemText, userText) {
  if (!env.gemini.apiKey || !env.gemini.model) {
    throw new AiUnavailableError('AI is not configured on the server.');
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.gemini.model)}:generateContent`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.gemini.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents: [{ role: 'user', parts: [{ text: userText }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
      signal: controller.signal,
    });
  } catch (e) {
    throw new AiUnavailableError(e.name === 'AbortError' ? 'AI took too long to answer.' : 'Could not reach the AI service.');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 429) throw new AiUnavailableError('The AI quota is used up for now.');
  if (!res.ok) throw new AiUnavailableError(`The AI service returned an error (${res.status}).`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  return { text, tokens: data?.usageMetadata?.totalTokenCount };
}

function extractJson(text) {
  const cleaned = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  return JSON.parse(cleaned);
}

// ---- Local development mock (GEMINI_MOCK=true). Never enable in production. ----
const NUMBER_WORDS = { ek: 1, aik: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4, aadha: 0.5, adha: 0.5, half: 0.5 };
const UNIT_WORDS = { plate: 'plate', plates: 'plate', cup: 'cup', cups: 'cup', bowl: 'bowl', glass: 'glass', piece: 'piece', pieces: 'piece', slice: 'piece', slices: 'piece', g: 'gram', gram: 'gram', grams: 'gram', gm: 'gram' };
function mockParse(text) {
  const parts = text.toLowerCase().replace(/[.,]/g, ' ').split(/\b(?:aur|and|with|ke saath|ky sath|plus)\b/);
  const items = [];
  for (const raw of parts) {
    const words = raw.split(/\s+/).filter(Boolean).filter((w) => !['ki', 'ka', 'ke', 'of', 'a', 'an', 'mein', 'main', 'khaya', 'khayi', 'had', 'ate', 'i', 'my'].includes(w));
    let quantity = 1;
    let unit = 'serving';
    const nameWords = [];
    for (const w of words) {
      const num = /^\d+(\.\d+)?g?$/.test(w) ? Number(w.replace(/g$/, '')) : Number.NaN;
      if (!Number.isNaN(num)) {
        quantity = num;
        if (/g$/.test(w)) unit = 'gram';
      } else if (NUMBER_WORDS[w] !== undefined) quantity = NUMBER_WORDS[w];
      else if (UNIT_WORDS[w]) unit = UNIT_WORDS[w];
      else nameWords.push(w);
    }
    if (nameWords.length) items.push({ name: nameWords.join(' '), quantity, unit: unit === 'serving' && quantity >= 1 && Number.isInteger(quantity) ? 'piece' : unit });
  }
  return { items };
}

export async function parseMealText(userId, text) {
  if (process.env.GEMINI_MOCK === 'true') {
    await logCall(userId, 'parse', true, 0);
    return mockParse(text);
  }
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const { text: out, tokens } = await callGemini(PARSE_INSTRUCTION, text);
      const parsed = parsedSchema.parse(extractJson(out));
      await logCall(userId, 'parse', true, tokens);
      return parsed;
    } catch (e) {
      lastError = e;
      if (e instanceof AiUnavailableError) break; // do not retry quota or network failures
    }
  }
  await logCall(userId, 'parse', false, undefined, lastError?.message);
  if (lastError instanceof AiUnavailableError) throw lastError;
  throw new AiUnavailableError('The AI could not read that meal. Add the foods with search instead.');
}

const chatSchema = z.object({ answer: z.string().min(1).max(1500), foodsUsed: z.array(z.string()).default([]) });

function mockChat(data) {
  const foods = data.candidateFoods.slice(0, 3);
  if (!foods.length) return { answer: 'I do not have enough data to answer that. Ask your coach.', foodsUsed: [] };
  const list = foods.map((f) => `${f.name} (${f.servingDescription}, ${f.calories} kcal, ${f.protein} g protein)`).join('; ');
  return {
    answer: `${data.remaining.calories >= 0 ? `You have about ${Math.round(data.remaining.calories)} kcal and ${Math.max(0, Math.round(data.remaining.protein))} g protein left today.` : `You are about ${Math.round(-data.remaining.calories)} kcal over today's target, so keep anything else light.`} Good options: ${list}.`,
    foodsUsed: foods.map((f) => f.name),
  };
}

export async function answerFromData(userId, question, data) {
  if (process.env.GEMINI_MOCK === 'true') {
    await logCall(userId, 'chat', true, 0);
    return mockChat(data);
  }
  const prompt = `DATA:\n${JSON.stringify(data)}\n\nQUESTION:\n${question}`;
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const { text, tokens } = await callGemini(CHAT_INSTRUCTION, prompt);
      const parsed = chatSchema.parse(extractJson(text));
      await logCall(userId, 'chat', true, tokens);
      return parsed;
    } catch (e) {
      lastError = e;
      if (e instanceof AiUnavailableError) break;
    }
  }
  await logCall(userId, 'chat', false, undefined, lastError?.message);
  if (lastError instanceof AiUnavailableError) throw lastError;
  throw new AiUnavailableError('The assistant could not answer right now. Try again in a minute.');
}

// ---- Common WhatsApp questions (workflow 07 through POST /api/automation/support-answer) ----

const SUPPORT_INSTRUCTION = `You answer WhatsApp messages sent to a gym in Pakistan. Use ONLY the facts in GYM INFO.
You may answer: a greeting, opening hours, location, membership plans and their prices, how to join, how check-in works, what the app does, and password help.
Hand off to a coach for everything else: diet, food, calories, workouts, injuries or health, the person's own account, membership or payment, complaints, bookings, or anything GYM INFO does not answer.
Never give calories, macros or any nutrition numbers. Never make up a fact, price, time or phone number.
For a greeting alone, welcome them in one line and say you can help with timings, fees, location and joining, and a coach will reply to anything else.
Reply in the same language style as the message: English, or Roman Urdu if they wrote in Roman Urdu. Friendly, plain text, under 60 words.
Return ONLY JSON: {"handoff": boolean, "answer": string}. When handoff is true, answer is "".`;

const supportSchema = z.object({ handoff: z.boolean(), answer: z.string().max(1500).default('') });

// Local development mock (GEMINI_MOCK=true): keyword answers, so the flow can be tested without Gemini.
function mockSupport(question, facts) {
  const q = question.toLowerCase();
  const plans = (facts.membershipPlans || []).map((p) => `${p.name}: Rs ${p.pricePKR} for ${p.days} days`).join('; ');
  if (/calor|protein|diet|khana|workout|injur|dard/.test(q)) return { handoff: true, answer: '' };
  if (/fee|fees|price|plan|charges|kitni/.test(q)) return plans ? { handoff: false, answer: `Our plans: ${plans}.` } : { handoff: true, answer: '' };
  if (/timing|time|open|khul|band/.test(q)) return { handoff: false, answer: `We are open ${facts.hours}.` };
  if (/address|location|kahan|where/.test(q)) return { handoff: false, answer: `We are at ${facts.location}.` };
  if (/join|sign ?up|register|admission/.test(q)) return { handoff: false, answer: facts.joining };
  if (/^(hi|hello|hey|salam|aoa|assalam)/.test(q.trim())) return { handoff: false, answer: `Welcome to ${facts.name}! Ask about timings, fees, location or joining. A coach will reply to anything else.` };
  return { handoff: true, answer: '' };
}

// Returns { handoff: false, answer } when the message can be answered from the gym info, otherwise
// { handoff: true, reason }. The answer is checked again in code before it is returned.
export async function answerSupportQuestion(question, facts) {
  let result;
  if (process.env.GEMINI_MOCK === 'true') {
    result = mockSupport(question, facts);
    await logCall(undefined, 'support', true, 0);
  } else {
    try {
      const { text, tokens } = await callGemini(SUPPORT_INSTRUCTION, `GYM INFO:\n${JSON.stringify(facts)}\n\nMESSAGE:\n${question}`);
      result = supportSchema.parse(extractJson(text));
      await logCall(undefined, 'support', true, tokens);
    } catch (e) {
      // No retry: a coach answers instead, and the AI quota is kept for members' meal logs.
      await logCall(undefined, 'support', false, undefined, e.message);
      return { handoff: true, reason: e instanceof AiUnavailableError ? e.message : 'The AI answer could not be read.' };
    }
  }
  if (result.handoff) return { handoff: true, reason: 'Not a common question.' };
  const check = checkSupportAnswer(result.answer, facts);
  if (!check.ok) return { handoff: true, reason: `Answer held back: ${check.why}.` };
  return { handoff: false, answer: result.answer.trim() };
}
