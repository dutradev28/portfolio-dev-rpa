const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (s) => s.replace(/[&<>"']/g, (c) => ESC[c]);

export function renderAnswer(text, titles) {
  return escape(text)
    .replace(/[ \t]*\[([\w-]+)\]/g, (m, id) =>
      Object.hasOwn(titles, id) ? ` <a class="cite" href="#${id}">${escape(titles[id])}</a>` : ""
    )
    .replace(/\n/g, "<br>")
    .trim();
}

// Citações viram chips únicos no fim da resposta, em vez de links no meio do texto.
export function renderWithChips(text, titles) {
  const ids = [];
  const body = escape(text)
    .replace(/[ \t]*\[([\w-]+)\]/g, (m, id) => {
      if (Object.hasOwn(titles, id) && !ids.includes(id)) ids.push(id);
      return "";
    })
    .replace(/\n/g, "<br>")
    .trim();
  const chips = ids.map((id) => `<a class="cite" href="#${id}">${escape(titles[id])}</a>`).join("");
  return body + (chips ? `<span class="cites">${chips}</span>` : "");
}
