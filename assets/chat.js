import { renderAnswer } from "./chat-render.js";

const WORKER_URL = "https://portfolio-chat.luiscarlosdutrajunior23.workers.dev/chat"; // trocado no deploy do Worker
const FALLBACK = "O chat está indisponível agora — tudo está nesta página e no meu LinkedIn.";

const form = document.getElementById("chat-form");
const input = document.getElementById("chat-input");
const log = document.getElementById("chat-log");
let titles = {};

fetch("curriculo.json")
  .then((r) => r.json())
  .then((cv) => { titles = Object.fromEntries(cv.secoes.map((s) => [s.id, s.titulo])); })
  .catch(() => {});

function add(cls, html) {
  const p = document.createElement("p");
  p.className = cls;
  p.innerHTML = html;
  log.append(p);
  p.scrollIntoView({ block: "nearest", behavior: "smooth" });
  return p;
}

async function ask(q) {
  q = q.trim();
  if (!q) return;
  add("msg-user", renderAnswer(q, {}));
  const bot = add("msg-bot is-loading", "Pensando…");
  form.querySelector("button[type=submit]").disabled = true;
  try {
    const r = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: q }),
      signal: AbortSignal.timeout(20000),
    });
    const data = await r.json().catch(() => ({}));
    bot.innerHTML = r.ok && data.answer ? renderAnswer(data.answer, titles) : (data.error && r.status !== 502 ? renderAnswer(data.error, {}) : FALLBACK);
  } catch {
    bot.textContent = FALLBACK;
  } finally {
    bot.classList.remove("is-loading");
    form.querySelector("button[type=submit]").disabled = false;
  }
}

form.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); input.value = ""; });
document.querySelectorAll("[data-q]").forEach((b) => b.addEventListener("click", () => ask(b.dataset.q)));

log.addEventListener("click", (e) => {
  const a = e.target.closest("a.cite");
  if (!a) return;
  const el = document.querySelector(a.getAttribute("href"));
  if (el) { el.classList.add("is-cited"); setTimeout(() => el.classList.remove("is-cited"), 2000); }
});
