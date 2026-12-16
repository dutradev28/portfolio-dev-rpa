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
