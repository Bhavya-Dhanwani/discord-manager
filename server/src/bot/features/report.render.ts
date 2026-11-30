// Importing modules
import { Image, loadImage, PDFDocument, SKRSContext2D } from "@napi-rs/canvas";

export interface Section {
    title: string;
    // label and value pairs, or a table when there are column names
    columns?: string[];
    rows: string[][];
    empty?: string;
}

export interface Picture {
    label: string;
    url: string;
}

export interface Report {
    name: string;
    subtitle: string;
    avatar: string;
    badges: string[];
    pictures: Picture[];
    // start in white instead of dark
    white?: boolean;
    stats: [label: string, value: string][];
    sections: Section[];
    footer: string;
}

const escape = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const WHITE = "--bg:#f6f7f9;--panel:#fff;--ink:#14161a;--soft:#6b7280;--line:#e5e7eb;--accent:#4f46e5;color-scheme:light";
// dark unless the switch is on; the switch works without any script
const STYLE = `:root{--bg:#0e1015;--panel:#171a22;--ink:#e7e9ee;--soft:#9aa1b0;--line:#272b37;--accent:#8b93ff;color-scheme:dark}
:root:has(#white:checked){${WHITE}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.55 system-ui,"Segoe UI",sans-serif}
main{max-width:920px;margin:0 auto;padding:32px 16px 56px}header{display:flex;gap:18px;align-items:center;flex-wrap:wrap}
header img{width:76px;height:76px;border-radius:50%}header>div{flex:1;min-width:200px}h1{margin:0;font-size:24px;letter-spacing:-.01em}header p{margin:2px 0;color:var(--soft)}
.switch{display:flex;gap:8px;align-items:center;border:1px solid var(--line);background:var(--panel);border-radius:99px;padding:6px 14px;font-size:13px;font-weight:600;cursor:pointer}
.switch input{accent-color:var(--accent);margin:0}.badge{display:inline-block;border:1px solid var(--line);border-radius:99px;padding:1px 10px;margin:4px 6px 0 0;font-size:12px;font-weight:600}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:24px 0 0}dl div{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 14px}
dt{font-size:12px;color:var(--soft)}dd{margin:2px 0 0;font-size:22px;font-weight:700}
h2{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--accent);margin:32px 0 8px}
.pictures{display:flex;flex-wrap:wrap;gap:12px}figure{margin:0;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px;max-width:100%}
figure img{display:block;height:140px;max-width:100%;border-radius:8px;object-fit:cover}figcaption{margin-top:6px;font-size:12px;color:var(--soft)}
.box{background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden}table{width:100%;border-collapse:collapse}
th,td{text-align:left;vertical-align:top;padding:10px 14px;border-top:1px solid var(--line)}tr:first-child>*{border-top:0}th{font-size:12px;color:var(--soft);font-weight:600}
td{white-space:pre-wrap;overflow-wrap:anywhere}.pairs th{width:200px}
.grid th,.grid td:not(:last-child){white-space:nowrap}.grid td:last-child{width:100%;min-width:220px}
.none{margin:0;padding:12px 14px;color:var(--soft)}footer{margin-top:32px;color:var(--soft);font-size:12px}
@media(max-width:680px){.grid,.grid tbody,.grid tr,.grid td{display:block}.grid tr.head{display:none}.grid tr{border-top:1px solid var(--line);padding:8px 0}.grid tr.head+tr{border-top:0}
.grid td,.grid td:not(:last-child),.grid td:last-child{display:flex;gap:12px;width:auto;min-width:0;border:0;padding:3px 14px;white-space:pre-wrap}
.grid td:before{content:attr(data-label);flex:0 0 72px;color:var(--soft);font-size:12px;font-weight:600}
.pairs th,.pairs td{display:block;width:auto}.pairs th{padding-bottom:0}.pairs td{border:0;padding-top:2px}}`;

function table(section: Section) {
    if (!section.rows.length) return `<p class="none">${escape(section.empty ?? "Nothing recorded.")}</p>`;
    const { columns } = section;
    const cells = (row: string[]) => row.map((cell, index) => (!columns && index === 0 ? `<th>${escape(cell)}</th>`
        : `<td${columns ? ` data-label="${escape(columns[index])}"` : ""}>${escape(cell)}</td>`)).join("");
    const head = columns ? `<tr class="head">${columns.map((name) => `<th>${escape(name)}</th>`).join("")}</tr>` : "";
    return `<table class="${columns ? "grid" : "pairs"}">${head}${section.rows.map((row) => `<tr>${cells(row)}</tr>`).join("")}</table>`;
}

const web = (url: string) => /^https:\/\//.test(url);

// a page that opens in any browser; everything is escaped
function toHtml(report: Report) {
    const pictures = report.pictures.filter((item) => web(item.url));
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`
        + `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https:">`
        + `<title>${escape(report.name)} · member report</title><style>${STYLE}</style></head><body><main><header>`
        + (web(report.avatar) ? `<img src="${escape(report.avatar)}" alt="">` : "")
        + `<div><h1>${escape(report.name)}</h1><p>${escape(report.subtitle)}</p>${report.badges.map((badge) => `<span class="badge">${escape(badge)}</span>`).join("")}</div>`
        + `<label class="switch"><input type="checkbox" id="white"${report.white ? " checked" : ""}>White theme</label></header>`
        + `<dl>${report.stats.map(([label, value]) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join("")}</dl>`
        + (pictures.length ? `<h2>Pictures</h2><div class="pictures">${pictures.map((item) => `<figure><a href="${escape(item.url)}" rel="noreferrer"><img src="${escape(item.url)}" alt="${escape(item.label)}"></a><figcaption>${escape(item.label)}</figcaption></figure>`).join("")}</div>` : "")
        + report.sections.map((section) => `<h2>${escape(section.title)}</h2><div class="box">${table(section)}</div>`).join("")
        + `<footer>${escape(report.footer)}</footer></main></body></html>`;
}

// A4 in points
const [WIDTH, HEIGHT, MARGIN] = [595, 842, 40];
const INNER = WIDTH - MARGIN * 2;

// the same report drawn onto pages, breaking lines and pages as needed
async function toPdf(report: Report): Promise<Buffer> {
    // a missing picture must not stop the report
    const load = (url: string): Promise<Image | null> => (url ? loadImage(url).catch(() => null) : Promise.resolve(null));
    const avatar = await load(report.avatar);
    const pictures = (await Promise.all(report.pictures.map(async (item) => ({ ...item, image: await load(item.url) })))).filter((item) => item.image);
    const theme = report.white
        ? { page: "#ffffff", panel: "#f6f7f9", ink: "#14161a", soft: "#6b7280", line: "#e5e7eb", accent: "#4f46e5" }
        : { page: "#0e1015", panel: "#171a22", ink: "#e7e9ee", soft: "#9aa1b0", line: "#272b37", accent: "#8b93ff" };
    const document = new PDFDocument({ title: `${report.name} member report` });
    // every page is painted before anything is written on it
    const newPage = () => {
        const page = document.beginPage(WIDTH, HEIGHT) as unknown as SKRSContext2D;
        page.fillStyle = theme.page;
        page.fillRect(0, 0, WIDTH, HEIGHT);
        return page;
    };
    let draw = newPage();
    let y = MARGIN;

    const room = (height: number) => {
        if (y + height <= HEIGHT - MARGIN) return false;
        document.endPage();
        draw = newPage();
        y = MARGIN;
        return true;
    };
    const style = (size: number, color = theme.ink, bold = false) => {
        draw.font = `${bold ? "bold " : ""}${size}px sans-serif`;
        draw.fillStyle = color;
    };
    // breaks text into lines that fit, splitting words longer than a line
    const wrap = (value: string, width: number) => value.split("\n").flatMap((paragraph) => {
        const lines = [""];
        for (const word of paragraph.split(" ")) {
            const last = lines[lines.length - 1];
            const joined = last ? `${last} ${word}` : word;
            if (draw.measureText(joined).width <= width) { lines[lines.length - 1] = joined; continue; }
            if (last) lines.push("");
            for (const char of word) {
                if (draw.measureText(lines[lines.length - 1] + char).width > width) lines.push("");
                lines[lines.length - 1] += char;
            }
        }
        return lines;
    });
    const rule = (color = theme.line) => { draw.fillStyle = color; draw.fillRect(MARGIN, y, INNER, 0.7); };

    const left = avatar ? MARGIN + 66 : MARGIN;
    if (avatar) {
        draw.save();
        draw.beginPath();
        draw.arc(MARGIN + 26, y + 26, 26, 0, Math.PI * 2);
        draw.clip();
        draw.drawImage(avatar, MARGIN, y, 52, 52);
        draw.restore();
    }
    style(20, theme.ink, true);
    draw.fillText(report.name, left, y + 20, WIDTH - MARGIN - left);
    style(10, theme.soft);
    draw.fillText(report.subtitle, left, y + 36, WIDTH - MARGIN - left);
    draw.fillText(report.badges.join("  ·  "), left, y + 51, WIDTH - MARGIN - left);
    y += 72;

    const perRow = 4;
    const tile = (INNER - (perRow - 1) * 8) / perRow;
    report.stats.forEach(([label, value], index) => {
        const column = index % perRow;
        if (!column) room(48);
        const x = MARGIN + column * (tile + 8);
        draw.fillStyle = theme.panel;
        draw.beginPath();
        draw.roundRect(x, y, tile, 42, 6);
        draw.fill();
        style(8, theme.soft);
        draw.fillText(label, x + 9, y + 15, tile - 18);
        style(15, theme.ink, true);
        draw.fillText(value, x + 9, y + 33, tile - 18);
        if (column === perRow - 1 || index === report.stats.length - 1) y += 50;
    });

    if (pictures.length) {
        room(110);
        y += 20;
        style(10, theme.accent, true);
        draw.fillText("PICTURES", MARGIN, y);
        y += 10;
        let x = MARGIN;
        for (const { label, image } of pictures) {
            const width = Math.min(INNER, (image!.width / image!.height) * 70);
            if (x + width > WIDTH - MARGIN) { x = MARGIN; y += 88; room(88); }
            draw.drawImage(image!, x, y, width, 70);
            style(8, theme.soft);
            draw.fillText(label, x, y + 80, width);
            x += width + 10;
        }
        y += 88;
    }

    for (const section of report.sections) {
        const count = section.columns?.length ?? 2;
        // the last column holds the long text, so it gets what the others leave
        const widths = section.columns
            ? Array.from({ length: count }, (_, index) => (index === count - 1 ? INNER - (count - 1) * 80 : 80))
            : [140, INNER - 140];
        const heading = () => {
            if (!section.columns) return;
            style(8, theme.soft, true);
            let x = MARGIN;
            section.columns.forEach((name, index) => { draw.fillText(name, x, y + 9, widths[index] - 8); x += widths[index]; });
            y += 14;
        };

        const measure = (row: string[]) => {
            style(9);
            const cells = row.map((cell, index) => wrap(cell, widths[index] - 8).slice(0, 40));
            return { cells, height: Math.max(...cells.map((lines) => lines.length)) * 12 + 8 };
        };
        // a heading never stays behind without its first row
        room(42 + (section.rows.length ? measure(section.rows[0]).height : 18));
        y += 20;
        style(10, theme.accent, true);
        draw.fillText(section.title.toUpperCase(), MARGIN, y);
        y += 8;
        if (!section.rows.length) {
            style(9, theme.soft);
            draw.fillText(section.empty ?? "Nothing recorded.", MARGIN, y + 12);
            y += 18;
            continue;
        }
        heading();
        for (const row of section.rows) {
            const { cells, height } = measure(row);
            if (room(height)) heading();
            rule();
            let x = MARGIN;
            cells.forEach((lines, index) => {
                style(9, !section.columns && index === 0 ? theme.soft : theme.ink);
                lines.forEach((line, at) => draw.fillText(line, x, y + 13 + at * 12));
                x += widths[index];
            });
            y += height;
        }
    }

    room(40);
    y += 22;
    style(8, theme.soft);
    for (const line of wrap(report.footer, INNER)) { draw.fillText(line, MARGIN, y); y += 11; }
    document.endPage();
    return document.close();
}

export { toHtml, toPdf };
