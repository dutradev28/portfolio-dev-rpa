import { test } from "node:test";
import assert from "node:assert/strict";
import { renderAnswer } from "../assets/chat-render.js";

const titles = { "case-ecac": "RPA do e-CAC" };

test("citação conhecida vira link para a seção", () => {
  assert.equal(
    renderAnswer("Faz RPA [case-ecac].", titles),
    'Faz RPA <a class="cite" href="#case-ecac">RPA do e-CAC</a>.'
  );
});

test("HTML do modelo é escapado", () => {
  assert.equal(renderAnswer("<img src=x onerror=alert(1)>", titles), "&lt;img src=x onerror=alert(1)&gt;");
});

test("citação desconhecida é removida e quebras viram <br>", () => {
  assert.equal(renderAnswer("A [nada]\nB", titles), "A<br>B");
});

test("título com HTML também é escapado", () => {
  assert.equal(renderAnswer("x [a]", { a: "<b>" }), 'x <a class="cite" href="#a">&lt;b&gt;</a>');
});

test("citação de chave do prototype é removida", () => {
  assert.equal(renderAnswer("x [constructor]", titles), "x");
});

import { renderWithChips } from "../assets/chat-render.js";

test("renderWithChips junta citações em chips no fim, sem repetir", () => {
  const t = { "case-ecac": "e-CAC", perfil: "Perfil" };
  assert.equal(
    renderWithChips("Faz RPA [case-ecac]. Também [perfil] e de novo [case-ecac] e [nada].\nFim", t),
    'Faz RPA. Também e de novo e.<br>Fim<span class="cites"><a class="cite" href="#case-ecac">e-CAC</a><a class="cite" href="#perfil">Perfil</a></span>'
  );
});

test("renderWithChips escapa HTML e funciona sem citações", () => {
  assert.equal(renderWithChips("<b>oi</b>", {}), "&lt;b&gt;oi&lt;/b&gt;");
});
