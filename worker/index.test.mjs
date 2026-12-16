import { test } from "node:test";
import assert from "node:assert/strict";
import { collectIds, buildSystemPrompt, buildVagaPrompt, sanitizeCitations, handle, callGemini } from "./index.js";

const cv = {
  nome: "Fulano",
  titulo: "Dev",
  secoes: [
    { id: "perfil", titulo: "Perfil", texto: "Dev Python." },
    { id: "case-ecac", titulo: "RPA e-CAC", texto: "3 mil CNPJs/dia." },
  ],
};

test("collectIds devolve o conjunto de ids", () => {
  assert.deepEqual([...collectIds(cv)].sort(), ["case-ecac", "perfil"]);
});

test("buildSystemPrompt inclui todas as seções com id e as regras", () => {
  const p = buildSystemPrompt(cv);
  assert.match(p, /\[perfil\] Perfil: Dev Python\./);
  assert.match(p, /\[case-ecac\] RPA e-CAC: 3 mil CNPJs\/dia\./);
  assert.match(p, /não consta no currículo/);
});

test("sanitizeCitations separa citações agrupadas e remove colchetes que não são citação", () => {
  const ids = collectIds(cv);
  assert.equal(sanitizeCitations("Faz RPA [perfil, case-ecac, nada].", ids), "Faz RPA [perfil] [case-ecac].");
  assert.equal(sanitizeCitations("Go [curriculum não menciona].", ids), "Go.");
});

test("sanitizeCitations mantém ids válidos e remove inventados", () => {
  const ids = collectIds(cv);
  const out = sanitizeCitations("Faz RPA [case-ecac] e voa [inventado].", ids);
  assert.equal(out, "Faz RPA [case-ecac] e voa.");
  assert.equal(sanitizeCitations("Faz [Case-ECAC] e [case_x].", ids), "Faz e.");
});

const ORIGIN = "https://dutradev28.github.io";
const env = (limitOk = true, globalOk = true) => ({
  ALLOWED_ORIGINS: ORIGIN,
  GEMINI_API_KEY: "x",
  GEMINI_MODEL: "m",
  RATE_LIMITER: { limit: async () => ({ success: limitOk }) },
  GLOBAL_LIMITER: { limit: async () => ({ success: globalOk }) },
});
const req = (body, origin = ORIGIN, method = "POST") =>
  new Request("https://w.dev/chat", {
    method,
    headers: { "Content-Type": "application/json", Origin: origin, "CF-Connecting-IP": "1.2.3.4" },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
const fakeModel = async () => "Faz RPA [case-ecac] e voa [inventado].";

test("preflight OPTIONS de origem permitida → 204 com CORS", async () => {
  const r = await handle(req(null, ORIGIN, "OPTIONS"), env(), fakeModel);
  assert.equal(r.status, 204);
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), ORIGIN);
});

test("origem não permitida → 403", async () => {
  const r = await handle(req({ message: "oi" }, "https://evil.com"), env(), fakeModel);
  assert.equal(r.status, 403);
});

test("mensagem vazia ou > 500 caracteres → 400", async () => {
  assert.equal((await handle(req({ message: "" }), env(), fakeModel)).status, 400);
  assert.equal((await handle(req({ message: "a".repeat(501) }), env(), fakeModel)).status, 400);
});

test("rate limit estourado → 429", async () => {
  const r = await handle(req({ message: "oi" }), env(false), fakeModel);
  assert.equal(r.status, 429);
});

test("pergunta válida → 200 com citação inválida removida", async () => {
  const r = await handle(req({ message: "Tem RPA?" }), env(), fakeModel);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { answer: "Faz RPA [case-ecac] e voa." });
});

test("falha no modelo → 502 sem vazar detalhe", async () => {
  const r = await handle(req({ message: "oi" }), env(), async () => { throw new Error("segredo"); });
  assert.equal(r.status, 502);
  assert.doesNotMatch(await r.text(), /segredo/);
});

test("limite global estourado → 429", async () => {
  const r = await handle(req({ message: "oi" }), env(true, false), fakeModel);
  assert.equal(r.status, 429);
});

test("preflight tem Max-Age", async () => {
  const r = await handle(req(null, ORIGIN, "OPTIONS"), env(), fakeModel);
  assert.equal(r.headers.get("Access-Control-Max-Age"), "86400");
});

test("caminho errado → 404", async () => {
  const q = new Request("https://w.dev/x", { method: "POST", headers: { Origin: ORIGIN }, body: "{}" });
  assert.equal((await handle(q, env(), fakeModel)).status, 404);
});

test("JSON inválido → 400", async () => {
  const q = new Request("https://w.dev/chat", { method: "POST", headers: { Origin: ORIGIN }, body: "{" });
  assert.equal((await handle(q, env(), fakeModel)).status, 400);
});

test("sem Origin → 403", async () => {
  const q = new Request("https://w.dev/chat", { method: "POST", body: "{}" });
  assert.equal((await handle(q, env(), fakeModel)).status, 403);
});

test("buildVagaPrompt pede comparação com a vaga e citações", () => {
  const p = buildVagaPrompt(cv);
  assert.match(p, /\[case-ecac\] RPA e-CAC/);
  assert.match(p, /vaga/i);
  assert.match(p, /não atende|lacunas/i);
});

test("vaga válida → 200 e o modelo recebe o modo vaga", async () => {
  let seen;
  const model = async (text, _env, mode) => { seen = { text, mode }; return "Atende Python [case-ecac] [x]."; };
  const r = await handle(req({ vaga: "Dev Python com RPA" }), env(), model);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { answer: "Atende Python [case-ecac]." });
  assert.deepEqual(seen, { text: "Dev Python com RPA", mode: "vaga" });
});

test("pergunta comum usa o modo chat", async () => {
  let mode;
  await handle(req({ message: "oi" }), env(), async (_t, _e, m) => { mode = m; return "ok"; });
  assert.equal(mode, "chat");
});

test("vaga vazia ou > 4000 caracteres → 400", async () => {
  assert.equal((await handle(req({ vaga: " " }), env(), fakeModel)).status, 400);
  assert.equal((await handle(req({ vaga: "a".repeat(4001) }), env(), fakeModel)).status, 400);
  assert.equal((await handle(req({ vaga: "a".repeat(4000) }), env(), fakeModel)).status, 200);
});

test("Content-Length > 16384 → 413; vaga de 4000 caracteres cabe", async () => {
  const q = req({ vaga: "oi" });
  q.headers.set("Content-Length", "17000");
  assert.equal((await handle(q, env(), fakeModel)).status, 413);
});

const genv = { GEMINI_MODEL: "m", GEMINI_API_KEY: "x" };
async function withFetch(stub, fn) {
  const orig = globalThis.fetch;
  globalThis.fetch = stub;
  try { return await fn(); } finally { globalThis.fetch = orig; }
}
const ok = (data, status = 200) => async () => new Response(JSON.stringify(data), { status });

test("callGemini monta a requisição corretamente", async () => {
  let seen;
  const stub = async (url, init) => { seen = { url, init }; return ok({ candidates: [{ content: { parts: [{ text: "r" }] } }] })(); };
  assert.equal(await withFetch(stub, () => callGemini("pergunta", genv)), "r");
  assert.match(seen.url, /\/v1beta\/models\/m:generateContent/);
  assert.equal(seen.init.headers["x-goog-api-key"], "x");
  const b = JSON.parse(seen.init.body);
  assert.match(b.systemInstruction.parts[0].text, /CURRÍCULO/);
  assert.equal(b.contents[0].parts[0].text, "pergunta");
});

test("callGemini concatena partes, ignorando parte sem texto", async () => {
  const d = { candidates: [{ content: { parts: [{ text: "a" }, {}, { text: "b" }] } }] };
  assert.equal(await withFetch(ok(d), () => callGemini("q", genv)), "ab");
});

test("callGemini lança em resposta vazia e em status não-ok", async () => {
  await assert.rejects(withFetch(ok({ candidates: [] }), () => callGemini("q", genv)));
  await assert.rejects(withFetch(ok({}, 500), () => callGemini("q", genv)));
});
