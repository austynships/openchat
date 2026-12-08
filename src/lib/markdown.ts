// A tiny, safe Markdown renderer: everything is HTML-escaped first,
// then only a handful of formatting patterns are turned into tags.

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function inline(s: string) {
  return s
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<i>$2</i>");
}

export function markdownToHtml(src: string): string {
  let html = "";
  esc(src)
    .split(/```/)
    .forEach((part, i) => {
      if (i % 2) {
        html += `<pre><code>${part.replace(/^[\w+-]*\n/, "")}</code></pre>`;
        return;
      }
      for (const b of part.split(/\n{2,}/)) {
        if (!b.trim()) continue;
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*[-*•]\s+/.test(l)))
          html += "<ul>" + lines.map((l) => `<li>${inline(l.replace(/^\s*[-*•]\s+/, ""))}</li>`).join("") + "</ul>";
        else if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l)))
          html += "<ol>" + lines.map((l) => `<li>${inline(l.replace(/^\s*\d+[.)]\s+/, ""))}</li>`).join("") + "</ol>";
        else if (/^#{1,6}\s/.test(b)) html += `<h4>${inline(b.replace(/^#+\s*/, ""))}</h4>`;
        else html += `<p>${inline(b).replace(/\n/g, "<br>")}</p>`;
      }
    });
  return html;
}

export function speakableText(text: string) {
  return text.replace(/```[\s\S]*?```/g, " code block ").replace(/[*#`]/g, "");
}
