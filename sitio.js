/* =====================================================================
   sitio.js — arma el index.html de rickelisoft.com a partir de sitio.json.
   Lo usa el panel (/admin) para la vista previa y para publicar.
   No hace falta editar este archivo para cambiar contenido: usá el panel.
   ===================================================================== */

/* Fuentes de Google que el panel ofrece. "spec" son los pesos que se cargan. */
export const FUENTES = {
  "Unbounded":        { spec: "wght@400;600;700;800" },
  "Lexend":           { spec: "wght@400;500;600;700" },
  "Fraunces":         { spec: "ital,wght@0,400;0,700;1,400;1,500" },
  "Montserrat":       { spec: "ital,wght@0,400;0,600;0,700;0,800;1,400;1,500" },
  "Poppins":          { spec: "ital,wght@0,400;0,600;0,700;0,800;1,400;1,500" },
  "Nunito":           { spec: "ital,wght@0,400;0,600;0,700;0,800;1,400;1,500" },
  "Raleway":          { spec: "ital,wght@0,400;0,600;0,700;0,800;1,400;1,500" },
  "Open Sans":        { spec: "ital,wght@0,400;0,600;0,700;0,800;1,400;1,500" },
  "Inter":            { spec: "wght@400;500;600;700;800" },
  "Roboto":           { spec: "ital,wght@0,400;0,500;0,700;0,900;1,400;1,500" },
  "Baloo 2":          { spec: "wght@400;600;700;800" },
  "Playfair Display": { spec: "ital,wght@0,400;0,600;0,700;0,800;1,400;1,500" },
  "Lora":             { spec: "ital,wght@0,400;0,600;0,700;1,400;1,500" },
  "Merriweather":     { spec: "ital,wght@0,400;0,700;0,900;1,400" },
  "Source Serif 4":   { spec: "ital,wght@0,400;0,600;0,700;1,400;1,500" },
  "Georgia":          { sistema: true, pila: "Georgia,'Times New Roman',serif" },
  "Sistema":          { sistema: true, pila: "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif" }
};

export const TIPOS = {
  catalogo:   "Tarjetas (apps, estudios, lecciones…)",
  libros:     "Libros (PDF)",
  invitacion: "Invitación destacada (como Halcones)",
  iglesia:    "Iglesia (logo, horarios y botones)",
  texto:      "Texto libre"
};

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const json = o => JSON.stringify(o).replace(/</g, "\\u003c");
const cssUrl = u => `url('${String(u ?? "").replace(/['\\\n]/g, "")}')`;
const color = (c, f) => /^#[0-9a-f]{3,8}$/i.test(c || "") ? c : f;
const mix = (v, pct) => `color-mix(in srgb,var(--${v}) ${pct}%,transparent)`;
const rgb = hex => { let h = (hex || "#000").replace("#", ""); if (h.length === 3) h = h.replace(/./g, "$&$&");
  const n = parseInt(h.slice(0, 6), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].join(","); };
const pilaFuente = (nombre, resto) => { const f = FUENTES[nombre]; if (f && f.sistema) return f.pila;
  return `"${String(nombre || "").replace(/"/g, "")}",${resto}`; };

function linkFuentes(f) {
  const nombres = [...new Set([f.titulo, f.texto, f.cita])].filter(n => n && !(FUENTES[n] && FUENTES[n].sistema));
  if (!nombres.length) return "";
  return `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
` + nombres.map(n => {
    const spec = FUENTES[n] ? ":" + FUENTES[n].spec : "";
    return `<link href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(n).replace(/%20/g, "+")}${spec}&display=swap" rel="stylesheet">`;
  }).join("\n");
}

/* ---------- Secciones ---------- */
function tarjeta(it) {
  const links = (it.links || []).filter(l => l && l.url);
  const botones = links.map((l, i) => `<a class="btn ${i ? "ghost" : "primary"}" href="${esc(l.url)}">${esc(l.texto)}${i ? "" : " →"}</a>`).join("");
  const fit = it.ajuste === "contain" ? "background-size:contain;background-color:var(--navy2);" : "";
  const img = it.img ? `background-image:${cssUrl(it.img)};` : "";
  const cab = links.length
    ? `<a class="img" href="${esc(links[0].url)}" style="${esc(img + fit)}" aria-label="${esc(it.titulo)}"></a>`
    : `<div class="img" style="${esc(img + fit)}"></div>`;
  return `<article class="card" data-txt="${esc(norm(it.titulo + " " + it.tag + " " + it.desc))}">
    ${cab}
    <div class="body">${it.tag ? `<span class="tag">${esc(it.tag)}</span>` : ""}<h3>${esc(it.titulo)}</h3><p>${esc(it.desc)}</p>
    <div class="actions">${botones}</div></div></article>`;
}

export function libroHTML(b, base) {
  const url = p => /^(https?:)?\/\//.test(p || "") || String(p || "").startsWith("/") ? p : (base || "") + p;
  return `<a class="book" href="${esc(url(b.archivo))}" target="_blank" rel="noopener"
          data-txt="${esc(norm(b.titulo + " " + (b.subtitulo || "") + " libro"))}">
          <div class="cover" style="background-image:${esc(cssUrl(url(b.portada)))}"></div>
          <b>${esc(b.titulo)}</b><small>${esc(b.subtitulo || "")}</small><span class="fmt">${esc((b.formato || "pdf").toUpperCase())}</span></a>`;
}

function cabeceraSeccion(s) {
  return `<header><div><h2>${esc(s.titulo)}</h2>${s.desc ? `<p>${esc(s.desc)}</p>` : ""}</div></header>`;
}

function secCatalogo(s) {
  const items = (s.items || []).filter(i => i.visible !== false);
  return `<section class="grupo" id="${esc(s.id)}" data-sec="${esc(s.id)}"><div class="wrap">
      ${cabeceraSeccion(s)}
      <div class="grid">${items.map(tarjeta).join("")}</div></div></section>`;
}

function secLibros(s) {
  const items = (s.items || []).filter(i => i.visible !== false);
  return `<section class="grupo" id="${esc(s.id)}" data-sec="${esc(s.id)}"><div class="wrap">
      ${cabeceraSeccion(s)}
      <div class="books" data-libros="${esc(s.id)}">${items.map(b => libroHTML(b)).join("")}</div></div></section>`;
}

function secInvitacion(s) {
  const c = s.colores || {};
  const id = "#" + s.id;
  const fondo = color(c.fondo, "#06402b"), borde = color(c.borde, "#022116"), ac = color(c.acento, "#f5be1e"),
        ac2 = color(c.acentoClaro, "#ffd75e"), tx = color(c.texto, "#e3f1ea"), bt = color(c.botonTexto, "#2a1f05");
  const r = rgb(fondo);
  const bg = s.fondoImagen ? `${cssUrl(s.fondoImagen)} right center/cover no-repeat,` : "";
  const bgm = s.fondoImagen ? `${cssUrl(s.fondoImagen)} 70% center/cover no-repeat,` : "";
  const estilo = `<style>
${id} .caja{background:linear-gradient(90deg,${fondo} 0%,${fondo} 40%,rgba(${r},.80) 62%,rgba(${r},.30) 100%),${bg}${fondo};
  border:2px solid ${borde};box-shadow:5px 5px 0 ${borde};color:#fff}
${id} .t small{color:${ac2}}
${id} h2{color:#fff;text-shadow:3px 3px 0 ${borde}}
${id} p{color:${tx}}
${id} .chips2 span{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.35);color:#fff}
${id} .logo{box-shadow:0 0 0 5px ${ac},0 0 0 8px ${borde}}
${id} .btn.primary{background:${ac};color:${bt};border:2px solid ${borde};box-shadow:3px 3px 0 ${borde}}
${id} .btn.primary:hover{background:${ac2}}
@media (max-width:700px){${id} .caja{background:linear-gradient(180deg,rgba(${r},.82) 0%,rgba(${r},.93) 55%,${fondo} 100%),${bgm}${fondo}}}
</style>`;
  const url = s.boton && s.boton.url;
  const logo = s.logo
    ? `<a class="logo" ${url ? `href="${esc(url)}"` : ""} aria-label="${esc(s.titulo)}"><img src="${esc(s.logo)}" alt="${esc(s.logoAlt || s.titulo)}" data-emoji="${esc(s.logoEmoji || "")}"></a>`
    : "";
  return `${estilo}
<section class="wrap halcones-inv" id="${esc(s.id)}" aria-label="${esc(s.titulo)}">
  <div class="caja">
    ${s.halcon ? `<div class="mini-halcon" aria-hidden="true"><div class="ave"></div></div>` : ""}
    ${logo}
    <div class="t">
      ${s.etiqueta ? `<small>${esc(s.etiqueta)}</small>` : ""}
      <h2>${esc(s.titulo)}</h2>
      ${s.texto ? `<p>${esc(s.texto)}</p>` : ""}
      ${(s.chips || []).length ? `<div class="chips2">${s.chips.map(c => `<span>${esc(c)}</span>`).join("")}</div>` : ""}
    </div>
    ${url ? `<a class="btn primary" href="${esc(url)}">${esc(s.boton.texto)}</a>` : ""}
  </div>
</section>`;
}

function secIglesia(s) {
  const ext = u => /^https?:/.test(u || "") ? ` target="_blank" rel="noopener"` : "";
  return `<section class="iglesia" id="${esc(s.id)}" aria-label="${esc(s.titulo)}">
  <div class="wrap">
    ${s.logo ? `<div class="sello"><img src="${esc(s.logo)}" alt="${esc(s.logoAlt || "")}"></div>` : ""}
    <div class="info">
      <h2>${esc(s.titulo)}</h2>
      ${s.texto ? `<p>${esc(s.texto)}</p>` : ""}
      ${(s.horarios || []).length ? `<div class="horarios">${s.horarios.map(h => `<span><b>${esc(h.dia)}</b> · ${esc(h.hora)}</span>`).join("")}</div>` : ""}
      <div class="actions">${(s.botones || []).filter(b => b.url).map(b => `<a class="btn ${b.estilo === "ghost" ? "ghost" : "primary"}" href="${esc(b.url)}"${ext(b.url)}>${esc(b.texto)}</a>`).join("")}</div>
    </div>
  </div>
</section>`;
}

function secTexto(s) {
  const parrafos = String(s.texto || "").split(/\n\s*\n/).filter(p => p.trim()).map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  return `<section class="libre" id="${esc(s.id)}"><div class="wrap"><div class="libre-caja${s.imagen ? " con-img" : ""}">
    ${s.imagen ? `<img src="${esc(s.imagen)}" alt="">` : ""}
    <div>${s.titulo ? `<h2>${esc(s.titulo)}</h2>` : ""}${parrafos}
    ${s.boton && s.boton.url ? `<div class="actions"><a class="btn primary" href="${esc(s.boton.url)}">${esc(s.boton.texto || "Ver más")}</a></div>` : ""}</div>
  </div></div></section>`;
}

const RENDER = { catalogo: secCatalogo, libros: secLibros, invitacion: secInvitacion, iglesia: secIglesia, texto: secTexto };

/* ---------- CSS ---------- */
function css(d) {
  const c = d.diseno.colores, f = d.diseno.fuentes;
  const vars = Object.entries(c).map(([k, v]) => `--${k}:${color(v, "#000000")};`).join(" ");
  return `
:root{ ${vars}
  --f-titulo:${pilaFuente(f.titulo, '"Lexend",system-ui,sans-serif')};
  --f-texto:${pilaFuente(f.texto, 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif')};
  --f-cita:${pilaFuente(f.cita, "Georgia,serif")};
  --radius:${+d.diseno.redondeo || 18}px;
}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.6 var(--f-texto)}
h1,h2,h3{font-family:var(--f-titulo);font-weight:700;line-height:1.15;margin:0;letter-spacing:-.01em}
a{color:inherit}
.wrap{max-width:${+d.diseno.anchoMaximo || 1140}px;margin:0 auto;padding:0 20px}

/* Cabecera */
header.hero{background:
  linear-gradient(90deg,var(--navy) 0%,var(--navy) 40%,${mix("navy", 45)} 60%,${mix("navy", 0)} 80%),
  ${d.cabecera.imagen ? cssUrl(d.cabecera.imagen) + " right center/cover no-repeat," : ""}var(--navy);
  color:#fff;padding:64px 0 72px;position:relative;overflow:hidden}
.hero h1{font-size:clamp(30px,5.2vw,54px);font-weight:800;line-height:1.08;margin:0 0 16px;max-width:17ch;letter-spacing:-.02em}
.hero h1 em{font-style:normal;color:var(--gold)}
.hero p{max-width:56ch;font-size:clamp(16px,2.1vw,18px);color:#d6e6e8;margin:0}
.stats{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px;position:relative;z-index:1}
.stat{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:10px 16px}
.stat b{display:block;font-size:22px;font-family:var(--f-titulo);font-weight:700;color:var(--gold2)}
.stat span{font-size:13px;color:#cfe0e3}

/* Barra de filtros */
.bar{position:sticky;top:0;z-index:5;background:${mix("paper", 92)};backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
.bar .wrap{display:flex;gap:10px;align-items:center;padding-top:12px;padding-bottom:12px;flex-wrap:wrap}
.chips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;flex:1 1 auto}
.chips::-webkit-scrollbar{display:none}
.chip{border:1px solid var(--line);background:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-size:14px;cursor:pointer;white-space:nowrap;color:var(--ink)}
.chip[aria-pressed="true"]{background:var(--navy);border-color:var(--navy);color:#fff}
.search{flex:0 1 260px;min-width:180px;border:1px solid var(--line);border-radius:999px;padding:9px 16px;font:inherit;font-size:14px;background:#fff}

/* Secciones */
section.grupo{padding:40px 0 8px;scroll-margin-top:120px}
section.grupo header{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:18px}
section.grupo h2{font-size:clamp(22px,3.4vw,28px)}
section.grupo header p{margin:4px 0 0;color:var(--muted);font-size:15px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:20px}

.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;display:flex;flex-direction:column;
  box-shadow:0 1px 2px ${mix("navy", 4)};transition:transform .18s ease,box-shadow .18s ease}
.card:hover{transform:translateY(-3px);box-shadow:0 12px 28px ${mix("navy", 12)}}
.card .img{aspect-ratio:1200/630;background:#e9e4d8 center/cover no-repeat;display:block}
.card .body{padding:16px 18px 18px;display:flex;flex-direction:column;gap:8px;flex:1}
.tag{align-self:flex-start;font-size:12px;font-weight:600;letter-spacing:.02em;color:var(--tagTexto);background:var(--tagFondo);border-radius:999px;padding:3px 10px}
.card h3{font-size:19px}
.card p{margin:0;color:var(--muted);font-size:15px}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;padding-top:8px}
.btn{display:inline-flex;align-items:center;gap:6px;text-decoration:none;border-radius:10px;padding:9px 14px;font-size:14px;font-weight:600}
.btn.primary{background:var(--navy);color:#fff}
.btn.primary:hover{background:var(--navy2)}
.btn.ghost{border:1px solid var(--line);color:var(--ink);background:#fff}
.btn.ghost:hover{border-color:#c9c0aa}

/* Libros */
.books{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:22px}
.book{text-decoration:none;display:flex;flex-direction:column;gap:8px}
.book .cover{aspect-ratio:.707;border-radius:6px 10px 10px 6px;background:#ddd center/cover no-repeat;
  box-shadow:inset 6px 0 8px -4px rgba(0,0,0,.35),0 8px 18px ${mix("navy", 18)};transition:transform .18s ease}
.book:hover .cover{transform:translateY(-4px) rotate(-1deg)}
.book b{font-family:var(--f-texto);font-weight:600;font-size:15px;line-height:1.25}
.book small{color:var(--muted);font-size:13px;line-height:1.35}
.book .fmt{font-size:11px;font-weight:700;color:var(--tagTexto)}

.vacio{display:none;text-align:center;color:var(--muted);padding:40px 0}
.oculto{display:none!important}

/* Texto libre */
section.libre{padding:40px 0 8px}
.libre-caja{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:24px 26px;display:flex;gap:24px;align-items:center;flex-wrap:wrap}
.libre-caja img{width:min(280px,100%);border-radius:calc(var(--radius) - 6px);flex:none}
.libre-caja>div{flex:1 1 300px}
.libre-caja h2{font-size:clamp(22px,3.4vw,28px);margin-bottom:8px}
.libre-caja p{margin:0 0 10px;color:var(--muted)}

footer{margin-top:56px;background:var(--navy);color:#cfe0e3;padding:32px 0 96px;font-size:14px}
footer.pegado{margin-top:0}
footer .wrap{display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px}
footer a{color:var(--gold2)}
footer .firma{display:block;margin-top:6px;color:#9fb9be;font-size:13px}
@media (max-width:820px){
  header.hero{background:
    linear-gradient(180deg,${mix("navy", 82)} 0%,${mix("navy", 90)} 60%,var(--navy) 100%),
    ${d.cabecera.imagen ? cssUrl(d.cabecera.imagen) + " 70% center/cover no-repeat," : ""}var(--navy)}
}
@media (max-width:560px){
  .grid{grid-template-columns:1fr}
  .books{grid-template-columns:repeat(2,1fr);gap:16px}
  .search{flex:1 1 100%}
}

/* Iglesia */
.iglesia{margin-top:56px;color:#fff;background:
  radial-gradient(700px 260px at 15% 0%,${mix("gold", 18)},transparent 70%),var(--navy)}
.iglesia .wrap{display:flex;align-items:center;gap:40px;padding-top:40px;padding-bottom:32px;flex-wrap:wrap;
  border-bottom:1px solid rgba(255,255,255,.12)}
.sello{width:190px;height:190px;border-radius:50%;background:#fff;display:grid;place-items:center;flex:none;
  box-shadow:0 0 0 6px rgba(255,255,255,.12),0 0 0 7px ${mix("gold", 60)},0 14px 30px rgba(0,0,0,.35)}
.sello img{width:74%;height:auto;display:block}
.iglesia .info{flex:1 1 320px}
.iglesia h2{font-size:26px;margin-bottom:6px;color:#fff}
.iglesia p{margin:0;color:#cfe0e3}
.horarios{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0 18px}
.horarios span{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);border-radius:12px;padding:8px 14px;font-size:14px;color:#e2eef0}
.horarios b{color:var(--gold2)}
.iglesia .btn.primary{background:var(--gold);color:var(--navy)}
.iglesia .btn.primary:hover{background:var(--gold2)}
.iglesia .btn.ghost{background:transparent;color:#fff;border-color:rgba(255,255,255,.3)}
.iglesia .btn.ghost:hover{border-color:rgba(255,255,255,.6)}
@media (max-width:560px){.iglesia .wrap{flex-direction:column;align-items:flex-start;gap:18px}.sello{width:156px;height:156px}}

/* Invitación destacada */
.halcones-inv{margin-top:44px}
.halcones-inv .caja{display:flex;align-items:center;gap:26px;flex-wrap:wrap;background:#fff;border:1px solid var(--line);border-radius:22px;padding:22px 26px;
  box-shadow:0 1px 2px ${mix("navy", 4)};position:relative;overflow:hidden}
.halcones-inv .logo{width:112px;height:112px;border-radius:50%;background:#fff;display:grid;place-items:center;flex:none;overflow:hidden;text-decoration:none;
  transition:transform .18s ease}
.halcones-inv .logo:hover{transform:scale(1.05) rotate(-3deg)}
.halcones-inv .logo img{width:100%;height:100%;object-fit:cover}
.halcones-inv .logo .sin{font-size:54px}
.halcones-inv .t{flex:1 1 300px}
.halcones-inv .t small{font-weight:700;letter-spacing:.12em;text-transform:uppercase;font-size:12px}
.halcones-inv h2{font-size:clamp(22px,3.2vw,28px);margin:4px 0 6px}
.halcones-inv p{margin:0}
.halcones-inv .chips2{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.halcones-inv .chips2 span{font-size:13px;border:1px solid var(--line);border-radius:999px;padding:3px 10px}

/* Radio */
.radio{position:fixed;right:16px;bottom:16px;z-index:20;display:flex;align-items:center;gap:10px;
  background:#fff;border:1px solid var(--line);border-radius:999px;padding:6px 8px 6px 6px;
  box-shadow:0 10px 28px ${mix("navy", 22)};font-size:14px;max-width:calc(100vw - 32px)}
.radio .logo{width:52px;height:52px;object-fit:contain;flex:none}
.radio .logo.sin{border-radius:50%;background:var(--navy);display:grid;place-items:center;font-size:22px}
.radio .txt{display:flex;flex-direction:column;line-height:1.2;min-width:0}
.radio .txt b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.radio .txt small{color:var(--muted);display:flex;align-items:center;gap:6px}
.radio .vivo{width:8px;height:8px;border-radius:50%;background:#c9c0aa}
.radio.sonando .vivo{background:#e23b3b;animation:lat 1.2s infinite}
@keyframes lat{50%{opacity:.3}}
.radio button{width:40px;height:40px;border-radius:50%;border:0;background:var(--navy);color:#fff;font-size:16px;cursor:pointer;flex:none}
.radio button:disabled{opacity:.6;cursor:wait}

/* Animaciones */
#luz{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}
.versiculo{margin:28px 0 0;max-width:min(660px,100%);border-left:5px solid var(--gold);padding:6px 0 6px 22px;opacity:0;transform:translateY(8px);
  transition:opacity 1s ease .4s,transform 1s ease .4s}
.versiculo.ver{opacity:1;transform:none}
.versiculo q{display:block;font-family:var(--f-cita);font-style:italic;font-weight:400;font-size:clamp(23px,3.4vw,36px);line-height:1.28;color:#fff;quotes:"«" "»";
  font-variation-settings:"opsz" 120;text-wrap:balance}
.versiculo small{display:block;margin-top:12px;font-size:15px;color:var(--gold2);letter-spacing:.01em}
.versiculo small b{font-weight:600}
.versiculo small span{color:#a9c4c8}
.revelar{opacity:0;translate:0 26px;transition:opacity .7s ease,translate .7s ease}
.revelar.visible{opacity:1;translate:0 0}
.tilt{transform-style:preserve-3d;will-change:transform}
.card.tilt{transition:transform .15s ease,box-shadow .2s ease,opacity .7s ease,translate .7s ease}
.card .brillo,.book .brillo{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .25s ease;border-radius:inherit;
  background:radial-gradient(320px circle at var(--mx,50%) var(--my,50%),rgba(255,255,255,.35),transparent 45%)}
.card{position:relative}
.card:hover .brillo,.book:hover .brillo{opacity:1}
.book .cover{position:relative}
.book.tilt .cover{transition:transform .15s ease}
.radio .eq{display:none;align-items:flex-end;gap:2px;height:16px;margin-left:-2px}
.radio .eq i{width:3px;background:#e23b3b;border-radius:2px;animation:eq 1s ease-in-out infinite}
.radio .eq i:nth-child(2){animation-delay:-.4s;background:var(--gold)}.radio .eq i:nth-child(3){animation-delay:-.7s}.radio .eq i:nth-child(4){animation-delay:-.2s;background:var(--gold)}
.radio.sonando .eq{display:flex}
@keyframes eq{0%,100%{height:4px}50%{height:16px}}
.mini-halcon{position:absolute;left:0;top:0;width:64px;height:68px;pointer-events:none;opacity:0;z-index:2}
.mini-halcon .ave{width:100%;height:100%;background:0 0/800% 100% no-repeat;animation:aleteoMini .7s steps(8) infinite}
.mini-halcon.vino .ave{background-image:url('/img/halcon-vino.webp')}.mini-halcon.amarillo .ave{background-image:url('/img/halcon-amarillo.webp')}
.mini-halcon.izq .ave{transform:scaleX(-1)}
@keyframes aleteoMini{to{background-position:114.2857% 0}}
@media (prefers-reduced-motion:reduce){
  #luz,.mini-halcon{display:none}
  .revelar,.versiculo{opacity:1;transform:none;translate:none;transition:none}
  .radio .eq i{animation:none;height:10px}
  *{transition:none!important;scroll-behavior:auto!important}
}`;
}

/* ---------- JavaScript de la página ---------- */
const SCRIPT = `
(function(){
var C=window.SITIO, $=function(s){return document.querySelector(s)};
var norm=function(s){return String(s).normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase()};
var esc=function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})};
var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
var conMouse = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
var A=C.anim||{};

/* Filtros y buscador */
function filtrar(){
  var b=document.querySelector('.chip[aria-pressed="true"]'), f=b?b.dataset.f:"todo";
  var q=$("#q")?norm($("#q").value.trim()):"", total=0;
  document.querySelectorAll("section.grupo").forEach(function(sec){
    var vis=f==="todo"||sec.dataset.sec===f, n=0;
    sec.querySelectorAll("[data-txt]").forEach(function(el){
      var ok=vis&&(!q||el.dataset.txt.indexOf(q)>=0); el.classList.toggle("oculto",!ok); if(ok)n++;
    });
    sec.classList.toggle("oculto",n===0); total+=n;
  });
  if($("#vacio")) $("#vacio").style.display=total?"none":"block";
}
if($("#chips")) $("#chips").onclick=function(e){
  var b=e.target.closest(".chip"); if(!b) return;
  document.querySelectorAll(".chip").forEach(function(c){c.setAttribute("aria-pressed",c===b)}); filtrar();
};
if($("#q")) $("#q").oninput=filtrar;

/* Libros de la biblioteca de BookTube7 */
function urlLibro(p,base){ return /^(https?:)?\\/\\//.test(p||"")||String(p||"").charAt(0)==="/" ? p : base+p; }
function libro(b,base){
  return '<a class="book" href="'+esc(urlLibro(b.archivo,base))+'" target="_blank" rel="noopener" data-txt="'+esc(norm(b.titulo+" "+(b.subtitulo||"")+" libro"))+'">'+
    '<div class="cover" style="background-image:url(\\''+esc(urlLibro(b.portada,base)).replace(/'/g,"")+'\\')"></div>'+
    '<b>'+esc(b.titulo)+'</b><small>'+esc(b.subtitulo||"")+'</small><span class="fmt">'+esc((b.formato||"pdf").toUpperCase())+'</span></a>';
}
function cantLibros(){ return document.querySelectorAll(".book").length; }
function ponerStats(){ var el=$("#nLibros"); if(el) el.textContent=cantLibros(); }

var pendiente=[], radioCfg=null;
(C.libros||[]).forEach(function(L){
  var caja=document.querySelector('[data-libros="'+L.id+'"]'); if(!caja) return;
  var poner=function(lista){ caja.insertAdjacentHTML("beforeend", lista.map(function(b){return libro(b,L.url)}).join("")); };
  pendiente.push(fetch(L.url+"index.json",{cache:"no-cache"}).then(function(r){return r.ok?r.json():Promise.reject()})
    .then(function(d){ var l=(d.libros||[]).filter(function(b){return !L.autor||b.autor===L.autor});
      poner(l.length?l:L.respaldo); if(!radioCfg&&d.radio) radioCfg=d.radio; })
    .catch(function(){ poner(L.respaldo); }));
});
Promise.all(pendiente).then(function(){ ponerStats(); filtrar(); iniciarRadio(); darVida(); });

/* Versículo del día */
var V=C.versiculos||[];
if(V.length && $("#vTexto")){
  var py=new Date(Date.now()-3*3600e3), inicio=Date.UTC(py.getUTCFullYear(),0,1);
  var dia=Math.floor((py-inicio)/864e5), v=V[(dia+py.getUTCFullYear())%V.length];
  $("#vTexto").textContent=v.texto; $("#vCita").textContent=v.cita;
  requestAnimationFrame(function(){ $("#versiculo").classList.add("ver"); });
}

/* Logos que no cargan */
document.querySelectorAll(".halcones-inv .logo img").forEach(function(img){
  function sin(){ var d=document.createElement("div"); d.className="sin"; d.textContent=img.dataset.emoji||""; img.replaceWith(d); }
  if(img.complete && !img.naturalWidth) sin(); else img.onerror=sin;
});

/* Radio */
function iniciarRadio(){
  var R=C.radio; if(!R) return;
  var cfg=(R.usarBiblioteca && radioCfg && (radioCfg.stream||radioCfg.pagina)) ? radioCfg : R;
  var caja=$("#radio"), btn=$("#radioBtn"), audio=$("#radioAudio"), estado=$("#radioEstado"), logo=$("#radioLogo");
  if(!caja) return;
  $("#radioNombre").textContent = cfg.nombre || R.nombre || "Radio";
  var FREC = cfg.frecuencia || R.frecuencia || "";
  var enVivo = (FREC? FREC+" · ":"")+"En vivo";
  estado.textContent = enVivo;
  var sinLogo=function(){ var d=document.createElement("div"); d.className="logo sin"; d.textContent="📻"; logo.replaceWith(d); };
  if(logo){ if(logo.complete && !logo.naturalWidth) sinLogo(); else logo.onerror=sinLogo; }
  caja.hidden=false;
  var hls=null, sonando=false;
  var fuentes=(cfg.stream||R.stream||[]).filter(Boolean);
  var nativo=!!audio.canPlayType("application/vnd.apple.mpegurl");
  function cargarHls(){ return window.Hls ? Promise.resolve() : new Promise(function(ok,mal){
    var s=document.createElement("script"); s.src="https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js";
    s.onload=ok; s.onerror=mal; document.head.appendChild(s); }); }
  function parar(){ audio.pause(); if(hls){hls.destroy();hls=null;} audio.removeAttribute("src"); audio.load();
    sonando=false; caja.classList.remove("sonando"); btn.textContent="▶"; btn.setAttribute("aria-label","Escuchar la radio"); estado.textContent=enVivo; btn.disabled=false; }
  function probar(url){ return new Promise(function(ok,mal){
    var t; var fin=function(e){ clearTimeout(t); audio.onplaying=null; audio.onerror=null; e?mal(e):ok(); };
    t=setTimeout(function(){fin(new Error("tiempo"))},12000);
    audio.onplaying=function(){fin()}; audio.onerror=function(){fin(new Error("error"))};
    if(nativo || !window.Hls || !Hls.isSupported()){ audio.src=url; audio.play().catch(fin); }
    else { hls=new Hls(); hls.on(Hls.Events.ERROR,function(_,d){ if(d.fatal) fin(new Error("hls")); });
      hls.loadSource(url); hls.attachMedia(audio); audio.play().catch(function(){}); }
  }); }
  async function escuchar(){
    btn.disabled=true; estado.textContent="Conectando…";
    if(!nativo){ try{ await cargarHls(); }catch(e){} }
    for(var i=0;i<fuentes.length;i++){
      try{ await probar(fuentes[i]); sonando=true; caja.classList.add("sonando"); btn.textContent="❚❚";
        btn.setAttribute("aria-label","Pausar la radio"); estado.textContent=(FREC?FREC+" · ":"")+"Sonando"; btn.disabled=false; return; }
      catch(e){ if(hls){hls.destroy();hls=null;} }
    }
    parar(); estado.textContent="Sin conexión · tocá ▶ otra vez";
  }
  btn.onclick=function(){ sonando ? parar() : escuchar(); };
}

/* Luz que brota de la imagen de la cabecera */
var cv=$("#luz"), hd=document.querySelector("header.hero"), L=C.luz;
if(cv && L && !quieto){
  var cx=cv.getContext("2d"), W=0,H=0,dpr=Math.min(window.devicePixelRatio||1,2), bx=0,by=0,ba=0,es=1, ps=[], ult=0;
  function medir(){
    W=hd.clientWidth; H=hd.clientHeight; cv.width=W*dpr; cv.height=H*dpr; cx.setTransform(dpr,0,0,dpr,0,0);
    es=Math.max(W/L.anchoImagen,H/L.altoImagen); var iw=L.anchoImagen*es, ih=L.altoImagen*es;
    bx=(W-iw)+L.x*iw; by=(H-ih)/2+L.y*ih; ba=L.ancho*iw;
  }
  function cuadro(t){
    requestAnimationFrame(cuadro);
    if(document.hidden || t-ult<16) return; ult=t;
    cx.clearRect(0,0,W,H);
    if(W<=820) return;
    if(Math.random()<.35) ps.push({x:bx+(Math.random()-.5)*ba, y:by+(Math.random()-.5)*20*es, vx:(Math.random()-.5)*.25,
      vy:-(.25+Math.random()*.55), r:(.6+Math.random()*1.6)*Math.max(es,.8), v:0, max:160+Math.random()*200, f:Math.random()*6});
    for(var i=ps.length-1;i>=0;i--){
      var p=ps[i]; p.v++; p.x+=p.vx+Math.sin(p.f+p.v*.03)*.25; p.y+=p.vy;
      var k=p.v/p.max, a=k<.15? k/.15 : 1-(k-.15)/.85; if(k>=1){ps.splice(i,1);continue;}
      var g=cx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r*4);
      g.addColorStop(0,"rgba("+L.c1+","+(.9*a)+")"); g.addColorStop(1,"rgba("+L.c2+",0)");
      cx.fillStyle=g; cx.beginPath(); cx.arc(p.x,p.y,p.r*4,0,7); cx.fill();
    }
  }
  medir(); addEventListener("resize",medir); requestAnimationFrame(cuadro);
}

/* Halcón que cruza las invitaciones */
if(!quieto) document.querySelectorAll(".mini-halcon").forEach(function(mh){
  if(!mh.animate) return;
  var caja=mh.parentElement, cual=0;
  function pasar(){
    var W=caja.clientWidth, H=caja.clientHeight, dir=Math.random()<.5?1:-1;
    mh.className="mini-halcon "+(cual++%2?"vino":"amarillo")+(dir<0?" izq":"");
    var x0=dir>0?-70:W+10, x1=dir>0?W+10:-70, y0=Math.random()*(H-70), y1=Math.random()*(H-70);
    var an=mh.animate([{transform:"translate("+x0+"px,"+y0+"px)",opacity:1},{transform:"translate("+((x0+x1)/2)+"px,"+Math.max(0,(y0+y1)/2-20)+"px)",opacity:1},{transform:"translate("+x1+"px,"+y1+"px)",opacity:1}],
                      {duration:4200+Math.random()*1800,easing:"ease-in-out"});
    an.onfinish=function(){ mh.style.opacity=0; setTimeout(pasar, 7000+Math.random()*8000); };
  }
  setTimeout(pasar, 2500);
});

/* Aparición al bajar, contadores e inclinación 3D */
var io=(A.aparecer && "IntersectionObserver" in window && !quieto) ? new IntersectionObserver(function(es){
  es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add("visible"); io.unobserve(e.target); } });
},{threshold:.08}) : null;
function revelar(lista){ if(!io) return;
  lista.forEach(function(el,i){ if(el.classList.contains("revelar")) return;
    el.classList.add("revelar"); el.style.transitionDelay=((i%4)*80)+"ms"; io.observe(el); }); }
function contar(){
  if(!A.contadores || quieto) return;
  document.querySelectorAll("#stats .stat b").forEach(function(b){
    var m=b.textContent.match(/^(\\d+)(.*)$/); if(!m) return;
    var fin=+m[1], suf=m[2], t0=null, dur=1300;
    (function paso(t){ if(!t0) t0=t; var k=Math.min(1,(t-t0)/dur), e=1-Math.pow(1-k,3);
      b.textContent=Math.round(fin*e)+suf; if(k<1) requestAnimationFrame(paso); })(performance.now());
  });
}
function inclinar(){
  if(!A.inclinacion || !conMouse || quieto) return;
  document.querySelectorAll(".card, .book").forEach(function(el){
    if(el.dataset.tilt) return; el.dataset.tilt=1; el.classList.add("tilt");
    var blanco=el.classList.contains("book") ? el.querySelector(".cover") : el;
    var br=document.createElement("span"); br.className="brillo"; blanco.appendChild(br);
    el.addEventListener("pointermove",function(e){
      var r=blanco.getBoundingClientRect(), x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
      var g=el.classList.contains("book") ? 10 : 6;
      blanco.style.transform="perspective(800px) rotateX("+((.5-y)*g)+"deg) rotateY("+((x-.5)*g)+"deg) translateY(-4px)";
      blanco.style.setProperty("--mx",(x*100)+"%"); blanco.style.setProperty("--my",(y*100)+"%");
    });
    el.addEventListener("pointerleave",function(){ blanco.style.transform=""; });
  });
}
function darVida(){
  revelar(Array.prototype.slice.call(document.querySelectorAll("main .card, main .book")));
  contar(); inclinar();
}
revelar(Array.prototype.slice.call(document.querySelectorAll(".halcones-inv .caja, .iglesia .wrap, .libre-caja")));
})();`;

/* ---------- Documento completo ---------- */
export function generarHTML(d) {
  const secs = (d.secciones || []).filter(s => s.visible !== false && RENDER[s.tipo]);
  const filtrables = secs.filter(s => (s.tipo === "catalogo" || s.tipo === "libros") && s.enFiltros !== false);
  const c = d.diseno.colores, m = d.meta, cab = d.cabecera, an = d.diseno.animaciones || {};
  const nApps = secs.filter(s => s.tipo === "catalogo").reduce((n, s) => n + (s.items || []).filter(i => i.visible !== false).length, 0);
  const librosSecs = secs.filter(s => s.tipo === "libros");
  const nLibrosFijos = librosSecs.reduce((n, s) => n + (s.items || []).filter(i => i.visible !== false).length, 0);
  const st = cab.estadisticas || {};
  const stats = st.mostrar === false ? "" : `<div class="stats" id="stats">` +
    `<div class="stat"><b>${nApps}</b><span>${esc(st.apps || "apps")}</span></div>` +
    (librosSecs.length ? `<div class="stat"><b id="nLibros">${nLibrosFijos}</b><span>${esc(st.libros || "libros")}</span></div>` : "") +
    (st.extraValor ? `<div class="stat"><b>${esc(st.extraValor)}</b><span>${esc(st.extraTexto || "")}</span></div>` : "") + `</div>`;
  const B = d.buscador || {};
  const barra = B.mostrar === false || !filtrables.length ? "" : `
<nav class="bar" aria-label="Filtrar">
  <div class="wrap">
    <div class="chips" id="chips" role="toolbar">${[["todo", B.todo || "Todo"], ...filtrables.map(s => [s.id, s.titulo])]
      .map(([id, t], i) => `<button class="chip" data-f="${esc(id)}" aria-pressed="${i === 0}">${esc(t)}</button>`).join("")}</div>
    <input class="search" id="q" type="search" placeholder="${esc(B.placeholder || "Buscar…")}" aria-label="Buscar en el catálogo">
  </div>
</nav>`;
  let cuerpo = "", ultimoFiltrable = -1;
  secs.forEach((s, i) => { if (s.tipo === "catalogo" || s.tipo === "libros") ultimoFiltrable = i; });
  secs.forEach((s, i) => {
    cuerpo += RENDER[s.tipo](s) + "\n";
    if (i === ultimoFiltrable) cuerpo += `<p class="vacio wrap" id="vacio">${esc(B.vacio || "No encontré nada con esa búsqueda.")}</p>\n`;
  });
  const ultimo = secs[secs.length - 1];
  const vers = d.versiculos || {};
  const listaV = (vers.lista || []).filter(v => v.texto && v.cita);
  const verso = cab.versiculo && listaV.length
    ? `<blockquote class="versiculo" id="versiculo"><q id="vTexto"></q><small><b id="vCita"></b> <span>· ${esc(vers.etiqueta || "Versículo del día")}${vers.version ? " · " + esc(vers.version) : ""}</span></small></blockquote>` : "";
  const p = d.pie || {};
  const R = d.radio || {};
  const cfg = {
    anim: { aparecer: an.aparecer !== false, contadores: an.contadores !== false, inclinacion: an.inclinacion !== false },
    versiculos: cab.versiculo ? listaV : [],
    luz: an.particulas !== false && cab.luz ? Object.assign({}, cab.luz, { c1: rgb(c.gold2), c2: rgb(c.gold) }) : null,
    libros: librosSecs.filter(s => s.biblioteca && s.biblioteca.usar && s.biblioteca.url)
      .map(s => ({ id: s.id, url: s.biblioteca.url.replace(/\/?$/, "/"), autor: s.biblioteca.autor || "", respaldo: s.respaldo || [] })),
    radio: R.mostrar ? { usarBiblioteca: !!R.usarBiblioteca, nombre: R.nombre, frecuencia: R.frecuencia, pagina: R.pagina, stream: R.stream || [] } : null
  };
  const enlacesPie = (p.enlaces || []).filter(e => e.url).map(e => `<a href="${esc(e.url)}">${esc(e.texto)}</a>`).join(" ·\n      ");
  return `<!DOCTYPE html>
<html lang="${esc(m.idioma || "es")}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(m.titulo)}</title>
${m.url ? `<link rel="canonical" href="${esc(m.url)}">` : ""}
<meta name="description" content="${esc(m.descripcion)}">
<meta property="og:type" content="website">
${m.url ? `<meta property="og:url" content="${esc(m.url)}">` : ""}
<meta property="og:title" content="${esc(m.ogTitulo || m.titulo)}">
<meta property="og:description" content="${esc(m.ogDescripcion || m.descripcion)}">
${m.ogImagen ? `<meta property="og:image" content="${esc(m.ogImagen)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">` : ""}
<meta name="theme-color" content="${esc(color(c.navy, "#0f3d4a"))}">
<meta name="generator" content="Panel Rickelisoft">
${linkFuentes(d.diseno.fuentes)}
${m.favicon ? `<link rel="icon" href="${esc(m.favicon)}">` : ""}
<style>${css(d)}
</style>
</head>
<body>

<header class="hero">
  ${cfg.luz ? `<canvas id="luz" aria-hidden="true"></canvas>` : ""}
  <div class="wrap" style="position:relative;z-index:1">
    <h1>${esc(cab.titulo)}${cab.resaltado ? ` <em>${esc(cab.resaltado)}</em>` : ""}</h1>
    ${cab.texto ? `<p>${esc(cab.texto)}</p>` : ""}
    ${verso}
    ${stats}
  </div>
</header>
${barra}
<main id="main">
${cuerpo}</main>

<footer${ultimo && ultimo.tipo === "iglesia" ? ` class="pegado"` : ""}>
  <div class="wrap">
    <div>${p.marca ? `<b style="color:#fff">${esc(p.marca)}</b>` : ""}${p.marca && p.linea ? " · " : ""}${esc(p.linea || "")}
      ${p.correo ? `<br><a href="mailto:${esc(p.correo)}">${esc(p.correo)}</a>` : ""}
      ${p.telefono || p.whatsapp ? "<br>" : ""}${p.telefono ? `<a href="tel:${esc(String(p.telefono).replace(/[^\d+]/g, ""))}">${esc(p.telefono)}</a>` : ""}${p.telefono && p.whatsapp ? " · " : ""}${p.whatsapp ? `<a href="https://wa.me/${esc(String(p.whatsapp).replace(/\D/g, ""))}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
      ${p.firma ? `<span class="firma">${esc(p.firma)}</span>` : ""}</div>
    <div>${enlacesPie}</div>
  </div>
</footer>
${cfg.radio ? `
<div class="radio" id="radio" hidden>
  ${R.logo ? `<img class="logo" id="radioLogo" src="${esc(R.logo)}" alt="${esc(R.nombre)}">` : `<div class="logo sin" id="radioLogo">📻</div>`}
  <div class="txt"><b id="radioNombre">${esc(R.nombre || "Radio")}</b><small><span class="vivo"></span><span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span id="radioEstado">${esc(R.frecuencia || "")}</span></small></div>
  <button id="radioBtn" aria-label="Escuchar la radio">▶</button>
  <audio id="radioAudio" preload="none"></audio>
</div>` : ""}
<script>window.SITIO=${json(cfg)};</script>
<script>${SCRIPT}
</script>
</body>
</html>
`;
}
