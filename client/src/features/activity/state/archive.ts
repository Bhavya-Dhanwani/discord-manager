export interface ArchivedLog {
  category: string;
  message: string;
  createdAt: string;
}

export interface Archive {
  server: string;
  logs: ArchivedLog[];
}

/** The logs inside an exported JSON file, or null when the file is something else. */
export function readArchive(text: string): Archive | null {
  try {
    const data = JSON.parse(text) as Partial<Archive>;
    const valid = Array.isArray(data.logs) && data.logs.every((log) => typeof log?.message === "string" && typeof log.category === "string" && typeof log.createdAt === "string");
    return valid ? { server: String(data.server ?? ""), logs: data.logs! } : null;
  } catch {
    return null;
  }
}

const STYLE = `
:root{color-scheme:dark;--bg:#0f1115;--card:#181b22;--line:#2a2f3a;--text:#e8eaf0;--muted:#8d95a5}
@media(prefers-color-scheme:light){:root{color-scheme:light;--bg:#f6f7f9;--card:#fff;--line:#e1e4ea;--text:#16181d;--muted:#667085}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:14px/1.5 system-ui,sans-serif}
main{max-width:900px;margin:0 auto;padding:24px 16px}
h1{margin:0 0 4px;font-size:22px}p{margin:0 0 16px;color:var(--muted)}
nav{display:flex;gap:8px;flex-wrap:wrap;position:sticky;top:0;background:var(--bg);padding:10px 0}
input,select{background:var(--card);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:8px 10px;font:inherit}
input{flex:1;min-width:180px}
li{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:8px}
ul{list-style:none;padding:0;margin:0}
small{display:block;color:var(--muted);text-transform:capitalize}
span{white-space:pre-wrap;overflow-wrap:anywhere}`;

// runs inside the exported file; text is only ever set as text, never as markup
const SCRIPT = `
const data = JSON.parse(document.getElementById("data").textContent);
const search = document.querySelector("input"), kind = document.querySelector("select"), list = document.querySelector("ul"), count = document.querySelector("p");
for (const name of [...new Set(data.logs.map((log) => log.category))].sort()) kind.add(new Option(name, name));
function show() {
  const words = search.value.toLowerCase();
  const found = data.logs.filter((log) => (!kind.value || log.category === kind.value) && log.message.toLowerCase().includes(words)).reverse();
  count.textContent = found.length + " of " + data.logs.length + " entries" + (found.length > 2000 ? ", newest 2000 shown. Search to narrow them." : "");
  list.replaceChildren(...found.slice(0, 2000).map((log) => {
    const item = document.createElement("li"), when = document.createElement("small"), text = document.createElement("span");
    when.textContent = log.category + " · " + new Date(log.createdAt).toLocaleString();
    text.textContent = log.message;
    item.append(when, text);
    return item;
  }));
}
search.oninput = kind.onchange = show;
show();`;

const escape = (text: string) => text.replace(/[&<>"]/g, (mark) => `&#${mark.charCodeAt(0)};`);

/** One file that opens in any browser, with search and a filter by kind. */
export function archiveHtml(archive: Archive) {
  // a "<" inside the data could otherwise close the script tag early
  const data = JSON.stringify(archive).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(archive.server)} logs</title><style>${STYLE}</style></head><body><main><h1>${escape(archive.server)} logs</h1><p></p><nav><input type="search" placeholder="Search" aria-label="Search"><select aria-label="Kind"><option value="">Every kind</option></select></nav><ul></ul></main><script type="application/json" id="data">${data}</script><script>${SCRIPT}</script></body></html>`;
}
