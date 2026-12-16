import { test } from "node:test";
import assert from "node:assert/strict";
import { collectIds, buildSystemPrompt, sanitizeCitations } from "./index.js";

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
