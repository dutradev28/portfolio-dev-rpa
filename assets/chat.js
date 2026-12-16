import { renderWithChips } from "./chat-render.js";

const WORKER_URL = "https://portfolio-chat.luiscarlosdutrajunior23.workers.dev/chat";
const FALLBACK = "O chat está indisponível agora. Tudo está nesta página, e o caminho mais rápido é o WhatsApp.";
const OPENING = {
  q: "Só trabalha com o domínio fiscal?",
  a: "Não. Já automatizou operação de TI, dados com mainframe e Oracle, documentos no OneDrive via Microsoft Graph e atendimento e campanhas de WhatsApp. O fiscal é onde mais aplicou, mas a mesma engenharia serve a qualquer processo repetitivo. [perfil] [exp-tahto-analista]",
};

const log = document.getElementById("chat-log");
const forms = { pergunta: document.getElementById("chat-form"), vaga: document.getElementById("vaga-form") };
const input = document.getElementById("chat-input");
const vaga = document.getElementById("vaga-input");
const count = document.getElementById("vaga-count");
const label = document.getElementById("chat-mode-label");
const tabs = [...document.querySelectorAll("[data-mode]")];
let titles = {};

const loaded = fetch("curriculo.json")
  .then((r) => r.json())
  // títulos curtos para os chips: sem o período entre parênteses
  .then((cv) => { titles = Object.fromEntries(cv.secoes.map((s) => [s.id, s.titulo.replace(/\s*\(.*\)$/, "")])); })
  .catch(() => {});

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (s) => s.replace(/[&<>"']/g, (c) => ESC[c]);
const add = (cls, html) => {
  const p = document.createElement("p");
  p.className = cls;
  p.innerHTML = html;
  log.append(p);
  log.scrollTop = log.scrollHeight;
  return p;
};
const busy = (on) => document.querySelectorAll("#chat button[type=submit], .sugs button").forEach((b) => { b.disabled = on; });

async function send(echo, body) {
  add("msg-user", escape(echo));
  const bot = add("msg-bot is-loading", "Pensando…");
  busy(true);
  try {
    const r = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(body.vaga ? 40000 : 20000),
    });
    const data = await r.json().catch(() => ({}));
    await loaded;
    if (r.ok && data.answer) bot.innerHTML = renderWithChips(data.answer, titles);
    else bot.textContent = data.error && r.status !== 502 ? data.error : FALLBACK;
  } catch {
    bot.textContent = FALLBACK;
  } finally {
    bot.classList.remove("is-loading");
    busy(false);
  }
}

function setMode(mode) {
  tabs.forEach((t) => { const on = t.dataset.mode === mode; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
  Object.entries(forms).forEach(([m, f]) => { f.hidden = m !== mode; });
  label.textContent = mode === "vaga" ? "modo vaga" : "modo pergunta";
}
tabs.forEach((t) => {
  t.addEventListener("click", () => setMode(t.dataset.mode));
  t.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const next = tabs[(tabs.indexOf(t) + 1) % tabs.length];
    setMode(next.dataset.mode);
    next.focus();
  });
});

const ask = (q) => { q = q.trim(); if (q) send(q, { message: q }); };
forms.pergunta.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); input.value = ""; });
forms.vaga.addEventListener("submit", (e) => {
  e.preventDefault();
  const v = vaga.value.trim();
  if (!v) { vaga.focus(); return; }
  send("Vaga colada: " + (v.length > 120 ? v.slice(0, 120) + "…" : v), { vaga: v });
});
vaga.addEventListener("input", () => { count.textContent = `${vaga.value.length}/4000`; });

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
document.querySelectorAll("[data-q]").forEach((b) => b.addEventListener("click", () => {
  setMode("pergunta");
  if (!b.closest("#chat")) document.getElementById("chat").scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" });
  ask(b.dataset.q);
}));

log.addEventListener("click", (e) => {
  const a = e.target.closest("a.cite");
  if (!a) return;
  const el = document.querySelector(a.getAttribute("href"));
  if (el) { el.classList.add("is-cited"); setTimeout(() => el.classList.remove("is-cited"), 2000); }
});

// abre com uma troca de exemplo, para o console nunca aparecer vazio
loaded.then(() => {
  log.innerHTML = `<p class="msg-user">${escape(OPENING.q)}</p><p class="msg-bot">${renderWithChips(OPENING.a, titles)}</p>`;
});
