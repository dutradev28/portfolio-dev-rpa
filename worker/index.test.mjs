import { test } from "node:test";
import assert from "node:assert/strict";
import { collectIds, buildSystemPrompt, sanitizeCitations, handle } from "./index.js";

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

test("sanitizeCitations mantém ids válidos e remove inventados", () => {
  const ids = collectIds(cv);
  const out = sanitizeCitations("Faz RPA [case-ecac] e voa [inventado].", ids);
  assert.equal(out, "Faz RPA [case-ecac] e voa.");
});

const ORIGIN = "https://dutradev28.github.io";
const env = (limitOk = true) => ({
  ALLOWED_ORIGINS: ORIGIN,
  GEMINI_API_KEY: "x",
  GEMINI_MODEL: "m",
  RATE_LIMITER: { limit: async () => ({ success: limitOk }) },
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
