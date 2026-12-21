/* Panel de administración de rickelisoft.com */
import { generarHTML, FUENTES, TIPOS } from "/sitio.js";

const API = "/api/admin/";
const MAX = 24 * 1024 * 1024;
let D = null;            // datos del sitio (sitio.json)
let HEAD = null;         // commit de GitHub sobre el que se trabaja
let EMAIL = "";
let sucio = false;
let tabActual = "secciones";
const pendientes = new Map();   // ruta → { file, url }
let archivosRepo = null;        // cache de la lista de archivos del repo

/* ---------------- utilidades ---------------- */
const $ = s => document.querySelector(s);
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k in el && k !== "list") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : document.createTextNode(k));
  return el;
}
const slug = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "item";
const clon = o => JSON.parse(JSON.stringify(o));
const tam = n => n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.round(n / 1024) + " KB";

async function api(ruta, opts = {}) {
  let r;
  try {
    r = await fetch(API + ruta, { credentials: "same-origin", redirect: "manual", ...opts,
      headers: { ...(opts.body && typeof opts.body === "string" ? { "content-type": "application/json" } : {}), ...(opts.headers || {}) } });
  } catch (e) { throw new Error("No hay conexión con el sitio. Revisá internet y probá de nuevo."); }
  if (r.type === "opaqueredirect" || r.status === 0) { const e = new Error("Tu sesión venció. Recargá la página (F5) e iniciá sesión otra vez; lo que no publicaste queda guardado."); e.status = 401; throw e; }
  let j = null; try { j = await r.json(); } catch (e) {}
  if (!r.ok) { const e = new Error((j && (j.mensaje || j.error)) || ("Error " + r.status)); e.status = r.status; e.datos = j; throw e; }
  return j;
}

/* ---------------- estado y vista previa ---------------- */
let timer = null;
function cambio() {
  sucio = true;
  actualizarEstado();
  try { localStorage.setItem("panel-borrador", JSON.stringify({ head: HEAD, datos: D })); } catch (e) {}
  clearTimeout(timer); timer = setTimeout(previa, 350);
}
function actualizarEstado() {
  const n = [...pendientes.keys()].filter(enUso).length;
  $("#estado").innerHTML = "";
  $("#estado").append(
    sucio ? h("b", {}, "Hay cambios sin publicar") : "Todo publicado",
    n ? ` · ${n} archivo${n > 1 ? "s" : ""} por subir` : "",
    EMAIL ? ` · ${EMAIL}` : "");
  $("#bPublicar").disabled = !sucio;
}
function enUso(ruta) { return JSON.stringify(D).includes(ruta); }

function htmlPrevia() {
  let html = generarHTML(D);
  for (const [ruta, p] of pendientes) html = html.split(ruta).join(p.url);
  return html;
}
function previa() {
  const fr = $("#previa");
  let y = 0; try { y = fr.contentWindow.scrollY; } catch (e) {}
  fr.onload = () => { try { fr.contentWindow.scrollTo(0, y); } catch (e) {} };
  fr.srcdoc = htmlPrevia();
}
/* Vista PC: se dibuja a 1280 px de ancho y se achica para que entre */
let modoVista = "pc";
function ajustarVista() {
  const fr = $("#previa"), m = $("#marco");
  if (modoVista === "pc") {
    const ancho = m.clientWidth - 20, alto = m.clientHeight - 10, k = Math.min(1, ancho / 1280);
    Object.assign(fr.style, { width: "1280px", height: (alto / k) + "px", transform: `scale(${k})`, transformOrigin: "top left", flex: "none" });
    m.style.justifyContent = "flex-start"; m.style.overflow = "hidden";
    $("#vInfo").textContent = k < 1 ? `PC (1280 px al ${Math.round(k * 100)} %)` : "PC";
  } else {
    Object.assign(fr.style, { width: "390px", height: "100%", transform: "", flex: "" });
    m.style.justifyContent = "center"; m.style.overflow = "auto"; $("#vInfo").textContent = "Celular (390 px)";
  }
}
$("#vPc").onclick = () => { modoVista = "pc"; $("#vPc").classList.add("activo"); $("#vCel").classList.remove("activo"); ajustarVista(); };
$("#vCel").onclick = () => { modoVista = "cel"; $("#vCel").classList.add("activo"); $("#vPc").classList.remove("activo"); ajustarVista(); };
addEventListener("resize", ajustarVista); ajustarVista();

/* ---------------- campos ---------------- */
function campo(etiqueta, obj, clave, o = {}) {
  const tipo = o.tipo || "text";
  if (tipo === "check") {
    const i = h("input", { type: "checkbox", checked: !!obj[clave], onchange: () => { obj[clave] = i.checked; cambio(); o.alCambiar && o.alCambiar(); } });
    return h("label", { class: "chk" }, i, etiqueta);
  }
  let i;
  if (tipo === "textarea") i = h("textarea", { value: obj[clave] ?? "", placeholder: o.placeholder || "" });
  else if (tipo === "select") {
    i = h("select", {}, Object.entries(o.opciones).map(([v, t]) => h("option", { value: v }, t)));
    i.value = obj[clave] ?? Object.keys(o.opciones)[0];
  } else i = h("input", { type: tipo === "number" ? "number" : "text", value: obj[clave] ?? "", placeholder: o.placeholder || "", step: o.step || "any" });
  const ev = tipo === "select" ? "change" : "input";
  i.addEventListener(ev, () => {
    obj[clave] = tipo === "number" ? (i.value === "" ? "" : +i.value) : i.value;
    cambio(); o.alCambiar && o.alCambiar(i.value);
  });
  return h("label", { class: "c" }, h("span", {}, etiqueta), i, o.ayuda ? h("div", { class: "ayuda", style: { margin: "3px 0 0" } }, o.ayuda) : null);
}

function campoColor(etiqueta, obj, clave) {
  const valido = v => /^#[0-9a-f]{6}$/i.test(v);
  const pick = h("input", { type: "color", value: valido(obj[clave]) ? obj[clave] : "#000000" });
  const txt = h("input", { type: "text", value: obj[clave] || "" });
  pick.oninput = () => { obj[clave] = txt.value = pick.value; cambio(); };
  txt.oninput = () => { if (/^#[0-9a-f]{3,8}$/i.test(txt.value)) { obj[clave] = txt.value; if (valido(txt.value)) pick.value = txt.value; cambio(); } };
  return h("label", { class: "c" }, h("span", {}, etiqueta), h("div", { class: "color" }, pick, txt));
}

/* Campo de imagen o archivo: texto con la ruta, miniatura, Subir y Elegir */
function campoArchivo(etiqueta, obj, clave, o = {}) {
  const esPdf = o.tipo === "pdf";
  const mini = h("div", { class: "mini" });
  const txt = h("input", { type: "text", value: obj[clave] || "", placeholder: o.placeholder || "/img/… o https://…" });
  const pintar = () => {
    const v = obj[clave] || ""; const p = pendientes.get(v);
    if (esPdf) { mini.textContent = v ? "📄" : ""; mini.style.cssText = "display:grid;place-items:center;font-size:22px"; }
    else mini.style.backgroundImage = v ? `url("${(p ? p.url : v).replace(/"/g, "")}")` : "none";
  };
  txt.oninput = () => { obj[clave] = txt.value.trim(); pintar(); cambio(); };
  const file = h("input", { type: "file", accept: esPdf ? "application/pdf,.pdf,.epub" : "image/*", style: { display: "none" },
    onchange: async () => {
      const f = file.files[0]; file.value = ""; if (!f) return;
      try {
        const ruta = await agregarArchivo(f, o.carpeta ? o.carpeta() : (esPdf ? "libros" : "img"), o.nombre && o.nombre());
        obj[clave] = txt.value = ruta; pintar(); cambio(); o.alSubir && o.alSubir(f);
      } catch (e) { alert(e.message); }
    } });
  pintar();
  return h("label", { class: "c" }, h("span", {}, etiqueta),
    h("div", { class: "img-campo" }, mini, txt,
      h("button", { type: "button", class: "btn chico", onclick: e => { e.preventDefault(); file.click(); } }, "Subir"),
      h("button", { type: "button", class: "btn chico", onclick: e => { e.preventDefault();
        elegirArchivo(esPdf ? "pdf" : "img", ruta => { obj[clave] = txt.value = ruta; pintar(); cambio(); }); } }, "Elegir")),
    file, o.ayuda ? h("div", { class: "ayuda", style: { margin: "3px 0 0" } }, o.ayuda) : null);
}

async function agregarArchivo(f, carpeta, nombre) {
  let file = f;
  if (/^image\/(jpeg|png|webp)$/.test(f.type) && f.size > 400 * 1024) file = await comprimir(f);
  if (file.size > MAX) throw new Error(`«${f.name}» pesa ${tam(file.size)}. El máximo es 24 MB.`);
  const ext = (file.name.match(/\.([a-z0-9]+)$/i) || [, "bin"])[1].toLowerCase();
  const base = slug(nombre || f.name.replace(/\.[^.]+$/, ""));
  const existentes = new Set([...(archivosRepo || []).map(a => a.ruta), ...pendientes.keys()]);
  let ruta = `/${carpeta.replace(/^\/|\/$/g, "")}/${base}.${ext}`, n = 2;
  while (existentes.has(ruta)) ruta = `/${carpeta.replace(/^\/|\/$/g, "")}/${base}-${n++}.${ext}`;
  pendientes.set(ruta, { file, url: URL.createObjectURL(file) });
  return ruta;
}

/* Achica fotos grandes (máx. 1800 px, WebP) para que la página cargue rápido */
async function comprimir(f) {
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const c = h("canvas", { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(ok => c.toBlob(ok, "image/webp", 0.85));
    if (!blob || blob.size >= f.size) return f;
    return new File([blob], f.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
  } catch (e) { return f; }
}

/* Lista editable con agregar, mover, ocultar y eliminar */
function lista(arr, o) {
  const caja = h("div");
  const pintar = () => {
    caja.innerHTML = "";
    arr.forEach((it, i) => {
      const ojo = o.ocultable ? h("button", { class: "ico", title: it.visible === false ? "Mostrar" : "Ocultar",
        onclick: e => { e.preventDefault(); it.visible = it.visible === false; cambio(); pintar(); } }, it.visible === false ? "🙈" : "👁") : null;
      const d = h("details", { class: "item" + (o.sub ? " sub" : "") + (it.visible === false ? " oculta" : "") },
        h("summary", {},
          h("span", { class: "tit" }, o.titulo(it, i) || "(sin título)", o.detalle ? h("small", {}, o.detalle(it)) : null),
          ojo,
          h("button", { class: "ico", title: "Subir", disabled: i === 0, onclick: e => { e.preventDefault(); [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; cambio(); pintar(); } }, "↑"),
          h("button", { class: "ico", title: "Bajar", disabled: i === arr.length - 1, onclick: e => { e.preventDefault(); [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; cambio(); pintar(); } }, "↓"),
          h("button", { class: "ico", title: "Duplicar", onclick: e => { e.preventDefault(); arr.splice(i + 1, 0, o.duplicar ? o.duplicar(it) : clon(it)); cambio(); pintar(); } }, "⧉"),
          h("button", { class: "ico", title: "Eliminar", onclick: e => { e.preventDefault();
            if (confirm(`¿Eliminar «${o.titulo(it, i) || "este elemento"}»?`)) { arr.splice(i, 1); cambio(); pintar(); } } }, "✕")),
        h("div", { class: "cuerpo" }));
      d.addEventListener("toggle", () => { if (d.open && !d._listo) { d._listo = 1; d.lastChild.append(o.editor(it, () => {
        const t = d.querySelector(".tit"); t.firstChild.textContent = o.titulo(arr[i], i) || "(sin título)"; }, i)); } });
      if (o.abierto === it) { d.open = true; }
      caja.append(d);
    });
    o.abierto = null;
  };
  pintar();
  const botones = (o.nuevos || []).map(([texto, fn]) => h("button", { class: "btn chico", onclick: async () => {
    const nuevo = await fn(); if (!nuevo) return; arr.push(nuevo); o.abierto = nuevo; cambio(); pintar(); } }, texto));
  return h("div", {}, caja, botones.length ? h("div", { class: "agregar" }, botones) : null);
}

/* Lista simple de textos (chips, direcciones) */
function listaTextos(arr, etiqueta) {
  return lista(arr, {
    sub: true, titulo: (t, i) => arr[i],
    editor: (t, ref, i) => {
      const inp = h("input", { type: "text", value: arr[i], oninput: () => { arr[i] = inp.value; cambio(); ref(); } });
      return h("label", { class: "c" }, h("span", {}, etiqueta), inp); },
    nuevos: [["＋ Agregar", () => "Nuevo"]]
  });
}

/* ---------------- pestañas ---------------- */
const TABS = {
  secciones: ["Secciones", tabSecciones],
  cabecera: ["Cabecera", tabCabecera],
  diseno: ["Diseño", tabDiseno],
  versiculos: ["Versículos", tabVersiculos],
  radio: ["Radio", tabRadio],
  pie: ["Pie", tabPie],
  pagina: ["Página y copia", tabPagina],
  archivos: ["Archivos", tabArchivos]
};
function pintarTabs() {
  $("#tabs").innerHTML = "";
  for (const [k, [t]] of Object.entries(TABS))
    $("#tabs").append(h("button", { class: k === tabActual ? "activo" : "", onclick: () => { tabActual = k; pintarTabs(); pintarPanel(); } }, t));
}
function pintarPanel() {
  const p = $("#panel"); p.innerHTML = ""; p.scrollTop = 0;
  p.append(TABS[tabActual][1]());
}

/* ---- Secciones ---- */
function tabSecciones() {
  const sel = h("select", {}, Object.entries(TIPOS).map(([k, t]) => h("option", { value: k }, t)));
  const l = lista(D.secciones, {
    ocultable: true,
    titulo: s => s.titulo || s.id,
    detalle: s => TIPOS[s.tipo] ? TIPOS[s.tipo].split(" (")[0] : s.tipo,
    duplicar: s => { const c = clon(s); c.id = idUnico(s.id); return c; },
    editor: editorSeccion
  });
  const agregar = h("div", { class: "agregar" }, sel, h("button", { class: "btn pri chico", onclick: () => {
    const s = nuevaSeccion(sel.value); D.secciones.push(s); cambio(); pintarPanel();
    setTimeout(() => { const ds = $("#panel").querySelectorAll("details.item"); const d = ds[ds.length - 1]; if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth" }); } }, 50);
  } }, "＋ Agregar sección"));
  return h("div", {}, h("h2", {}, "Secciones de la página"),
    h("div", { class: "ayuda" }, "Tocá una sección para editarla. Con ↑ ↓ cambiás el orden, con 👁 la ocultás sin borrarla. La cabecera, la barra de filtros y el pie están siempre; se editan en sus pestañas."),
    l, agregar);
}
function idUnico(base) {
  const usados = new Set(D.secciones.map(s => s.id)); let id = slug(base), n = 2;
  while (usados.has(id)) id = slug(base) + "-" + n++; return id;
}
function nuevaSeccion(tipo) {
  const base = { id: idUnico({ catalogo: "proyectos", libros: "libros", invitacion: "invitacion", iglesia: "iglesia", texto: "texto" }[tipo]), tipo, visible: true };
  if (tipo === "catalogo") return { ...base, titulo: "Nueva sección", desc: "", enFiltros: true, items: [] };
  if (tipo === "libros") return { ...base, titulo: "Libros", desc: "", enFiltros: true, biblioteca: { usar: false, url: "", autor: "" }, items: [], respaldo: [] };
  if (tipo === "invitacion") return { ...base, etiqueta: "", titulo: "Nueva invitación", texto: "", chips: [], boton: { texto: "Ver más →", url: "" }, logo: "", logoAlt: "", logoEmoji: "", fondoImagen: "", halcon: false,
    colores: { fondo: "#0f3d4a", borde: "#08232b", acento: "#ff7a59", acentoClaro: "#ffb59c", texto: "#e2eef0", botonTexto: "#20140f" } };
  if (tipo === "iglesia") return { ...base, titulo: "Te esperamos", texto: "", logo: "", logoAlt: "", horarios: [], botones: [] };
  return { ...base, titulo: "Nuevo texto", texto: "", imagen: "", boton: { texto: "", url: "" } };
}

function editorSeccion(s, refrescar) {
  const box = h("div");
  box.append(campo("Título", s, "titulo", { alCambiar: refrescar }));
  if (s.tipo === "catalogo" || s.tipo === "libros") {
    box.append(campo("Subtítulo", s, "desc"), campo("Mostrar en la barra de filtros", s, "enFiltros", { tipo: "check" }));
  }
  if (s.tipo === "catalogo") {
    box.append(h("h3", {}, "Tarjetas"), lista(s.items, {
      sub: true, ocultable: true, titulo: it => it.titulo, detalle: it => it.tag,
      editor: editorTarjeta,
      nuevos: [
        ["＋ Tarjeta vacía", () => ({ titulo: "Nuevo proyecto", tag: "Web", desc: "", img: "", ajuste: "cover", links: [{ texto: "Abrir", url: "" }], visible: true })],
        ["＋ Desde un repositorio de GitHub", () => elegirRepo(s)]
      ]
    }));
  }
  if (s.tipo === "libros") {
    s.biblioteca = s.biblioteca || { usar: false, url: "", autor: "" };
    box.append(h("h3", {}, "Libros de la biblioteca de BookTube7"),
      campo("Traer los libros de la biblioteca automáticamente", s.biblioteca, "usar", { tipo: "check" }),
      h("div", { class: "fila" }, campo("Dirección de la biblioteca", s.biblioteca, "url"), campo("Solo libros del autor", s.biblioteca, "autor")),
      h("div", { class: "ayuda" }, "Los libros que publicás en booktube7-biblioteca aparecen solos. Abajo podés agregar libros propios del sitio, que no van a la app."),
      h("h3", {}, "Libros propios (PDF subidos acá)"),
      lista(s.items, {
        sub: true, ocultable: true, titulo: b => b.titulo, detalle: b => b.subtitulo,
        editor: (b, ref) => editorLibro(b, ref),
        nuevos: [["＋ Agregar libro", () => ({ titulo: "Nuevo libro", subtitulo: "", archivo: "", portada: "", formato: "pdf", visible: true })]]
      }));
  }
  if (s.tipo === "invitacion") {
    s.boton = s.boton || { texto: "", url: "" }; s.colores = s.colores || {}; s.chips = s.chips || [];
    box.append(campo("Etiqueta chica (arriba del título)", s, "etiqueta"), campo("Texto", s, "texto", { tipo: "textarea" }),
      h("h3", {}, "Chips"), listaTextos(s.chips, "Texto del chip"),
      h("h3", {}, "Botón"), h("div", { class: "fila" }, campo("Texto", s.boton, "texto"), campo("Enlace", s.boton, "url")),
      h("h3", {}, "Imágenes"),
      campoArchivo("Logo (círculo)", s, "logo"), h("div", { class: "fila" }, campo("Descripción del logo", s, "logoAlt"), campo("Emoji si el logo no carga", s, "logoEmoji")),
      campoArchivo("Imagen de fondo (a la derecha)", s, "fondoImagen"),
      campo("Halcón animado que cruza la tarjeta", s, "halcon", { tipo: "check" }),
      h("h3", {}, "Colores"),
      h("div", { class: "fila" }, campoColor("Fondo", s.colores, "fondo"), campoColor("Borde y sombras", s.colores, "borde")),
      h("div", { class: "fila" }, campoColor("Acento (botón, aro del logo)", s.colores, "acento"), campoColor("Acento claro (etiqueta)", s.colores, "acentoClaro")),
      h("div", { class: "fila" }, campoColor("Texto", s.colores, "texto"), campoColor("Texto del botón", s.colores, "botonTexto")));
  }
  if (s.tipo === "iglesia") {
    s.horarios = s.horarios || []; s.botones = s.botones || [];
    box.append(campo("Texto", s, "texto"), campoArchivo("Logo (sello blanco)", s, "logo"), campo("Descripción del logo", s, "logoAlt"),
      h("h3", {}, "Horarios"), lista(s.horarios, { sub: true, titulo: x => `${x.dia} · ${x.hora}`,
        editor: (x, ref) => h("div", { class: "fila" }, campo("Día", x, "dia", { alCambiar: ref }), campo("Horario", x, "hora", { alCambiar: ref })),
        nuevos: [["＋ Horario", () => ({ dia: "Viernes", hora: "19:00 a 20:00" })]] }),
      h("h3", {}, "Botones"), lista(s.botones, { sub: true, titulo: x => x.texto,
        editor: (x, ref) => h("div", {}, campo("Texto", x, "texto", { alCambiar: ref }), campo("Enlace", x, "url"),
          campo("Estilo", x, "estilo", { tipo: "select", opciones: { primary: "Relleno (destacado)", ghost: "Con borde" } })),
        nuevos: [["＋ Botón", () => ({ texto: "Nuevo botón", url: "", estilo: "ghost" })]] }));
  }
  if (s.tipo === "texto") {
    s.boton = s.boton || { texto: "", url: "" };
    box.append(campo("Texto", s, "texto", { tipo: "textarea", ayuda: "Dejá una línea en blanco para separar párrafos." }),
      campoArchivo("Imagen (opcional)", s, "imagen"),
      h("div", { class: "fila" }, campo("Texto del botón", s.boton, "texto"), campo("Enlace del botón", s.boton, "url")));
  }
  box.append(h("details", {}, h("summary", { style: { cursor: "pointer", color: "var(--gris)", fontSize: "12.5px" } }, "Avanzado"),
    campo("Identificador (para enlaces como rickelisoft.com/#" + s.id + ")", s, "id", { ayuda: "Solo minúsculas, números y guiones." })));
  return box;
}

function editorTarjeta(it, ref) {
  it.links = it.links || [];
  return h("div", {},
    h("div", { class: "fila" }, campo("Título", it, "titulo", { alCambiar: ref }), campo("Etiqueta", it, "tag", { alCambiar: ref, placeholder: "Niños · Web" })),
    campo("Descripción", it, "desc", { tipo: "textarea" }),
    campoArchivo("Imagen (1200 × 630 queda ideal)", it, "img", { nombre: () => it.titulo }),
    campo("Cómo se ajusta la imagen", it, "ajuste", { tipo: "select", opciones: { cover: "Llenar el recuadro (recorta)", contain: "Entera, con fondo de color" } }),
    h("h3", {}, "Botones"),
    h("div", { class: "ayuda" }, "El primero es el principal y también se abre al tocar la imagen."),
    lista(it.links, { sub: true, titulo: l => l.texto,
      editor: (l, r2) => h("div", { class: "fila" }, campo("Texto", l, "texto", { alCambiar: r2 }), campo("Enlace", l, "url")),
      nuevos: [["＋ Botón", () => ({ texto: "Abrir", url: "" })]] }));
}

function editorLibro(b, ref) {
  const carpeta = () => "libros/" + slug(b.titulo);
  return h("div", {},
    campo("Título", b, "titulo", { alCambiar: ref }), campo("Subtítulo", b, "subtitulo"),
    campoArchivo("Archivo PDF", b, "archivo", { tipo: "pdf", carpeta, nombre: () => b.titulo, placeholder: "/libros/…/libro.pdf",
      ayuda: "Máximo 24 MB. Si es más grande, subilo a booktube7-biblioteca.",
      alSubir: f => { if (/\.epub$/i.test(f.name)) b.formato = "epub"; } }),
    campoArchivo("Portada", b, "portada", { carpeta, nombre: () => "portada" }),
    campo("Formato", b, "formato", { tipo: "select", opciones: { pdf: "PDF", epub: "EPUB" } }));
}

/* ---- Repositorios de GitHub ---- */
function elegirRepo(seccion) {
  return new Promise(resolve => {
    const cont = h("div", { class: "cont" }, h("div", { class: "cargando" }, "Buscando tus repositorios…"));
    const filtro = h("input", { type: "text", placeholder: "Filtrar…", style: { width: "100%", padding: "7px 9px", border: "1px solid var(--borde)", borderRadius: "8px", marginBottom: "8px" } });
    const conBoton = h("input", { type: "checkbox", checked: true });
    const m = modal("Agregar un repositorio de GitHub", cont, [h("label", { class: "chk", style: { margin: 0, marginRight: "auto" } }, conBoton, "Agregar botón «Código» a GitHub"),
      h("button", { class: "btn", onclick: () => { m.cerrar(); resolve(null); } }, "Cancelar")]);
    const enUsoUrl = JSON.stringify(D.secciones);
    api("repos").then(({ repos, pages }) => {
      const pintar = () => {
        const q = filtro.value.toLowerCase();
        lista.innerHTML = "";
        repos.filter(r => !q || (r.nombre + " " + r.descripcion).toLowerCase().includes(q)).forEach(r => {
          const web = r.pages ? pages + r.nombre + "/" : (r.web || "");
          const ya = web && enUsoUrl.includes(web);
          lista.append(h("div", { class: "repo" },
            h("div", { class: "n" }, h("b", {}, r.nombre, r.privado ? " 🔒" : ""), h("small", {}, r.descripcion || "Sin descripción"),
              h("div", {}, h("small", {}, web ? (r.pages ? "Página publicada" : "Sitio: " + web) : "Sin página web", ya ? " · ya está en el sitio" : ""))),
            h("button", { class: "btn chico" + (ya ? "" : " pri"), onclick: async ev => {
              ev.target.disabled = true; ev.target.textContent = "Leyendo…";
              let info = {};
              if (web) { try { info = await api("repo-info?nombre=" + encodeURIComponent(r.nombre) + "&web=" + encodeURIComponent(web)); } catch (e) {} }
              const links = [];
              if (web) links.push({ texto: "Abrir", url: web });
              if (conBoton.checked || !web) links.push({ texto: "Código", url: r.url });
              const titulo = (info.titulo || "").split(/\s[|·–—-]\s/)[0].trim() || r.nombre.replace(/[-_]+/g, " ").replace(/\b\w/, c => c.toUpperCase());
              m.cerrar();
              resolve({ titulo, tag: seccion.items[0] ? seccion.items[0].tag.split("·")[0].trim() + " · Web" : "Web",
                desc: info.descripcion || r.descripcion || "", img: info.imagen || "", ajuste: "cover", links, visible: true });
            } }, ya ? "Agregar otra vez" : "Agregar")));
        });
      };
      const lista = h("div");
      cont.innerHTML = ""; cont.append(filtro, lista); filtro.oninput = pintar; pintar(); filtro.focus();
    }).catch(e => { cont.innerHTML = ""; cont.append(h("div", { class: "aviso mal" }, e.message)); });
  });
}

/* ---- Cabecera ---- */
function tabCabecera() {
  const c = D.cabecera; c.estadisticas = c.estadisticas || {}; c.luz = c.luz || { x: .5, y: .4, ancho: .2, anchoImagen: 1344, altoImagen: 756 };
  return h("div", {}, h("h2", {}, "Cabecera"),
    campo("Título", c, "titulo"), campo("Parte resaltada del título (en color)", c, "resaltado"),
    campo("Texto", c, "texto", { tipo: "textarea" }),
    campoArchivo("Imagen de fondo (se funde a la izquierda con el color principal)", c, "imagen", { ayuda: "Ideal: 1344 × 756 o más ancha, con el motivo a la derecha." }),
    campo("Mostrar el versículo del día", c, "versiculo", { tipo: "check" }),
    h("h3", {}, "Contadores"),
    campo("Mostrar contadores", c.estadisticas, "mostrar", { tipo: "check" }),
    h("div", { class: "fila" }, campo("Texto del contador de apps", c.estadisticas, "apps"), campo("Texto del contador de libros", c.estadisticas, "libros")),
    h("div", { class: "fila" }, campo("Tercer contador: valor", c.estadisticas, "extraValor"), campo("Tercer contador: texto", c.estadisticas, "extraTexto")),
    h("div", { class: "ayuda" }, "Los números de apps y libros se cuentan solos. Dejá vacío el tercer contador para ocultarlo."),
    h("h3", {}, "Luz que sale de la imagen"),
    h("div", { class: "ayuda" }, "Las partículas salen de un punto de la imagen. 0 es el borde izquierdo o de arriba y 1 el derecho o de abajo. Solo se ven en pantallas de más de 820 px."),
    h("div", { class: "fila" }, campo("Posición horizontal (0 a 1)", c.luz, "x", { tipo: "number", step: .01 }), campo("Posición vertical (0 a 1)", c.luz, "y", { tipo: "number", step: .01 }), campo("Ancho de la zona (0 a 1)", c.luz, "ancho", { tipo: "number", step: .01 })),
    h("div", { class: "fila" }, campo("Ancho original de la imagen (px)", c.luz, "anchoImagen", { tipo: "number" }), campo("Alto original (px)", c.luz, "altoImagen", { tipo: "number" })));
}

/* ---- Diseño ---- */
function tabDiseno() {
  const z = D.diseno, c = z.colores, f = z.fuentes; z.animaciones = z.animaciones || {};
  const opciones = Object.fromEntries(Object.keys(FUENTES).map(n => [n, n]));
  const selFuente = (etq, clave) => {
    const o = { ...opciones }; if (f[clave] && !o[f[clave]]) o[f[clave]] = f[clave] + " (personalizada)";
    o["__otra"] = "Otra de Google Fonts…";
    return campo(etq, f, clave, { tipo: "select", opciones: o, alCambiar: v => {
      if (v === "__otra") { const n = prompt("Nombre exacto de la fuente en fonts.google.com (ej.: Quicksand)"); f[clave] = n ? n.trim() : "Lexend"; cambio(); pintarPanel(); }
    } });
  };
  const temas = {
    "Petróleo y coral (actual)": { navy: "#0f3d4a", navy2: "#16535f", gold: "#ff7a59", gold2: "#ffb59c", paper: "#f6efe6", card: "#ffffff", ink: "#172427", muted: "#56646a", line: "#e6dacb", tagTexto: "#a33a20", tagFondo: "#ffe6dc" },
    "Azul marino y dorado (anterior)": { navy: "#14213d", navy2: "#1f3360", gold: "#e0a72e", gold2: "#f4d58d", paper: "#faf7f0", card: "#ffffff", ink: "#1b2333", muted: "#5b6478", line: "#e7e0cf", tagTexto: "#7a5200", tagFondo: "#fbefd0" },
    "Verde bosque": { navy: "#1f3d2b", navy2: "#2d5a3f", gold: "#e9b949", gold2: "#f5d98b", paper: "#f4f1e8", card: "#ffffff", ink: "#1c2a21", muted: "#59675e", line: "#e1dccb", tagTexto: "#6b4e00", tagFondo: "#f8ecc6" },
    "Vino y crema": { navy: "#4a1a2c", navy2: "#64243b", gold: "#e8a33d", gold2: "#f3cd8a", paper: "#f8f2ea", card: "#ffffff", ink: "#2a1b20", muted: "#6c5a60", line: "#eadccd", tagTexto: "#7a3d00", tagFondo: "#fbe8cc" }
  };
  return h("div", {}, h("h2", {}, "Diseño"),
    h("h3", {}, "Temas listos"),
    h("div", { class: "agregar" }, Object.entries(temas).map(([n, t]) => h("button", { class: "btn chico", onclick: () => { Object.assign(c, t); cambio(); pintarPanel(); } }, n))),
    h("h3", {}, "Colores"),
    h("div", { class: "fila" }, campoColor("Principal (cabecera, botones, pie)", c, "navy"), campoColor("Principal al pasar el mouse", c, "navy2")),
    h("div", { class: "fila" }, campoColor("Acento (título resaltado, detalles)", c, "gold"), campoColor("Acento claro (números, enlaces del pie)", c, "gold2")),
    h("div", { class: "fila" }, campoColor("Fondo de la página", c, "paper"), campoColor("Fondo de las tarjetas", c, "card")),
    h("div", { class: "fila" }, campoColor("Texto", c, "ink"), campoColor("Texto secundario", c, "muted")),
    h("div", { class: "fila" }, campoColor("Bordes", c, "line"), campoColor("Etiquetas: texto", c, "tagTexto")),
    h("div", { class: "fila" }, campoColor("Etiquetas: fondo", c, "tagFondo"), h("div")),
    h("h3", {}, "Fuentes de letra"),
    selFuente("Títulos", "titulo"), selFuente("Texto", "texto"), selFuente("Versículo", "cita"),
    h("h3", {}, "Formas"),
    h("div", { class: "fila" }, campo("Redondeo de las tarjetas (px)", z, "redondeo", { tipo: "number" }), campo("Ancho máximo del contenido (px)", z, "anchoMaximo", { tipo: "number" })),
    h("h3", {}, "Animaciones"),
    campo("Partículas de luz en la cabecera", z.animaciones, "particulas", { tipo: "check" }),
    campo("Tarjetas que aparecen al bajar", z.animaciones, "aparecer", { tipo: "check" }),
    campo("Contadores que suben", z.animaciones, "contadores", { tipo: "check" }),
    campo("Inclinación 3D con el mouse", z.animaciones, "inclinacion", { tipo: "check" }));
}

/* ---- Versículos ---- */
function tabVersiculos() {
  const v = D.versiculos; v.lista = v.lista || [];
  return h("div", {}, h("h2", {}, "Versículo del día"),
    h("div", { class: "ayuda" }, "Cada día se muestra uno de la lista, igual para todos los visitantes (hora de Paraguay)."),
    h("div", { class: "fila" }, campo("Versión", v, "version"), campo("Etiqueta", v, "etiqueta")),
    h("h3", {}, `Lista (${v.lista.length})`),
    lista(v.lista, { sub: true, titulo: x => x.cita, detalle: x => x.texto.slice(0, 50) + (x.texto.length > 50 ? "…" : ""),
      editor: (x, ref) => h("div", {}, campo("Texto", x, "texto", { tipo: "textarea" }), campo("Cita", x, "cita", { alCambiar: ref })),
      nuevos: [["＋ Versículo", () => ({ texto: "", cita: "" })]] }));
}

/* ---- Radio ---- */
function tabRadio() {
  const r = D.radio; r.stream = r.stream || [];
  return h("div", {}, h("h2", {}, "Radio"),
    campo("Mostrar el reproductor de radio", r, "mostrar", { tipo: "check" }),
    campo("Usar la radio configurada en booktube7-biblioteca (si existe)", r, "usarBiblioteca", { tipo: "check" }),
    h("div", { class: "fila" }, campo("Nombre", r, "nombre"), campo("Frecuencia", r, "frecuencia")),
    campoArchivo("Logo", r, "logo"),
    campo("Página de la radio", r, "pagina"),
    h("h3", {}, "Direcciones del audio (se prueban en orden)"),
    listaTextos(r.stream, "Dirección HLS (.m3u8) o MP3"));
}

/* ---- Pie ---- */
function tabPie() {
  const p = D.pie; p.enlaces = p.enlaces || [];
  return h("div", {}, h("h2", {}, "Pie de página"),
    h("div", { class: "fila" }, campo("Marca (en negrita)", p, "marca"), campo("Línea", p, "linea")),
    h("div", { class: "fila" }, campo("Correo", p, "correo"), campo("Teléfono", p, "telefono")),
    campo("WhatsApp (solo números, con 595)", p, "whatsapp"),
    campo("Firma", p, "firma"),
    h("h3", {}, "Enlaces de la derecha"),
    lista(p.enlaces, { sub: true, titulo: x => x.texto,
      editor: (x, ref) => h("div", { class: "fila" }, campo("Texto", x, "texto", { alCambiar: ref }), campo("Enlace", x, "url")),
      nuevos: [["＋ Enlace", () => ({ texto: "Nuevo enlace", url: "" })]] }));
}

/* ---- Página ---- */
function tabPagina() {
  const m = D.meta, b = D.buscador = D.buscador || {};
  const archivoCopia = h("input", { type: "file", accept: ".json,application/json", style: { display: "none" }, onchange: async () => {
    const f = archivoCopia.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!d.secciones || !d.diseno) throw new Error("No parece un sitio.json.");
      if (confirm("¿Reemplazar todo el contenido del panel por esta copia? Después tenés que publicar.")) { D = d; cambio(); pintarPanel(); } }
    catch (e) { alert("No pude leer la copia: " + e.message); }
  } });
  return h("div", {}, h("h2", {}, "Página"),
    campo("Título de la pestaña", m, "titulo"),
    campo("Descripción para Google", m, "descripcion", { tipo: "textarea" }),
    h("h3", {}, "Al compartir en WhatsApp o Facebook"),
    campo("Título", m, "ogTitulo"), campo("Descripción", m, "ogDescripcion", { tipo: "textarea" }),
    campoArchivo("Imagen (1200 × 630)", m, "ogImagen", { ayuda: "Si la cambiás, WhatsApp puede tardar en mostrar la nueva." }),
    campoArchivo("Ícono de la pestaña", m, "favicon"),
    campo("Dirección del sitio", m, "url"),
    h("h3", {}, "Barra de filtros y buscador"),
    campo("Mostrar la barra", b, "mostrar", { tipo: "check" }),
    h("div", { class: "fila" }, campo("Texto del filtro «Todo»", b, "todo"), campo("Texto del buscador", b, "placeholder")),
    campo("Mensaje cuando no hay resultados", b, "vacio"),
    h("h3", {}, "Copia de seguridad"),
    h("div", { class: "ayuda" }, "Bajá todo el contenido en un archivo para guardarlo, o cargá una copia anterior."),
    h("div", { class: "agregar" },
      h("button", { class: "btn chico", onclick: () => {
        const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(D, null, 1)], { type: "application/json" })), download: "sitio-" + new Date().toISOString().slice(0, 10) + ".json" });
        document.body.append(a); a.click(); a.remove(); } }, "Bajar copia"),
      h("button", { class: "btn chico", onclick: () => archivoCopia.click() }, "Cargar copia"), archivoCopia));
}

/* ---- Archivos ---- */
async function cargarArchivos(forzar) {
  if (!archivosRepo || forzar) archivosRepo = (await api("archivos")).archivos;
  return archivosRepo;
}
function tarjetaArchivo(a, alElegir) {
  const pend = pendientes.get(a.ruta);
  const esImg = /\.(jpe?g|png|webp|gif|svg|avif)$/i.test(a.ruta);
  const vis = h("div", { class: "vis" }, esImg ? "" : "📄");
  if (esImg) vis.style.backgroundImage = `url("${pend ? pend.url : a.ruta}")`;
  return h("div", { class: "archivo" + (alElegir ? " elegible" : ""), title: a.ruta, onclick: alElegir ? () => alElegir(a.ruta) : null },
    vis, h("div", { class: "r" }, a.ruta, h("br"), h("small", {}, (pend ? "por subir · " : "") + tam(a.tam || (pend && pend.file.size) || 0))));
}
function tabArchivos() {
  const cont = h("div", {}, h("div", { class: "cargando" }, "Cargando…"));
  const pintar = forzar => cargarArchivos(forzar).then(lista => {
    cont.innerHTML = "";
    const pend = [...pendientes].map(([ruta, p]) => ({ ruta, tam: p.file.size }));
    if (pend.length) cont.append(h("h3", {}, "Por subir al publicar"), h("div", { class: "archivos" }, pend.map(a => tarjetaArchivo(a))));
    cont.append(h("h3", {}, `En el sitio (${lista.length})`), h("div", { class: "archivos" }, lista.map(a => tarjetaArchivo(a))));
  }).catch(e => { cont.innerHTML = ""; cont.append(h("div", { class: "aviso mal" }, e.message)); });
  pintar();
  return h("div", {}, h("h2", {}, "Archivos"),
    h("div", { class: "ayuda" }, "Imágenes y PDF que están en el repositorio. Para usarlos, tocá «Elegir» en cualquier campo de imagen. Las fotos grandes se achican solas al subirlas."),
    h("button", { class: "btn chico", onclick: () => pintar(true) }, "Actualizar"), cont);
}
function elegirArchivo(tipo, alElegir) {
  const cont = h("div", { class: "cont" }, h("div", { class: "cargando" }, "Cargando…"));
  const m = modal(tipo === "pdf" ? "Elegir un PDF del sitio" : "Elegir una imagen del sitio", cont, [h("button", { class: "btn", onclick: () => m.cerrar() }, "Cancelar")]);
  const re = tipo === "pdf" ? /\.(pdf|epub)$/i : /\.(jpe?g|png|webp|gif|svg|avif)$/i;
  cargarArchivos().then(l => {
    const todos = [...[...pendientes].map(([ruta, p]) => ({ ruta, tam: p.file.size })), ...l].filter(a => re.test(a.ruta));
    cont.innerHTML = "";
    cont.append(todos.length ? h("div", { class: "archivos" }, todos.map(a => tarjetaArchivo(a, r => { m.cerrar(); alElegir(r); })))
      : h("div", { class: "ayuda" }, "No hay archivos todavía. Usá «Subir»."));
  }).catch(e => { cont.innerHTML = ""; cont.append(h("div", { class: "aviso mal" }, e.message)); });
}

/* ---------------- modal ---------------- */
function modal(titulo, contenido, pie = []) {
  const fondo = h("div", { class: "modal" });
  const caja = h("div", { class: "caja" }, h("header", {}, h("h2", {}, titulo), h("button", { class: "btn chico", onclick: () => cerrar() }, "✕")),
    contenido.classList && contenido.classList.contains("cont") ? contenido : h("div", { class: "cont" }, contenido),
    pie.length ? h("footer", {}, pie) : null);
  fondo.append(caja); document.body.append(fondo);
  const cerrar = () => fondo.remove();
  return { cerrar, caja };
}

/* ---------------- publicar ---------------- */
const aBase64 = f => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = mal; r.readAsDataURL(f); });

$("#bPublicar").onclick = () => {
  const usados = [...pendientes.keys()].filter(enUso);
  const msg = h("input", { type: "text", value: "Cambios desde el panel", style: { width: "100%", padding: "7px 9px", border: "1px solid var(--borde)", borderRadius: "8px" } });
  const log = h("div", { class: "log" }, `Se van a subir: sitio.json, index.html${usados.length ? " y " + usados.length + " archivo(s)" : ""}.`);
  const bOk = h("button", { class: "btn pri" }, "Publicar ahora");
  const bNo = h("button", { class: "btn" }, "Cancelar");
  const m = modal("Publicar cambios", h("div", {}, h("label", { class: "c" }, h("span", {}, "Qué cambiaste (queda en el historial de GitHub)"), msg), log), [bNo, bOk]);
  bNo.onclick = () => m.cerrar();
  const escribir = t => { log.textContent += "\n" + t; log.scrollTop = 1e9; };
  const hacer = async forzar => {
    bOk.disabled = bNo.disabled = true;
    try {
      const blobs = [];
      for (const ruta of usados) {
        const p = pendientes.get(ruta);
        escribir(`Subiendo ${ruta} (${tam(p.file.size)})…`);
        const b64 = await aBase64(p.file);
        const r = await api("blob", { method: "POST", body: JSON.stringify({ content: b64, encoding: "base64" }) });
        blobs.push({ ruta, sha: r.sha });
      }
      escribir("Guardando sitio.json e index.html…");
      const r = await api("publicar", { method: "POST", body: JSON.stringify({
        mensaje: msg.value || "Cambios desde el panel", base: HEAD, forzar: !!forzar, blobs,
        textos: [{ ruta: "sitio.json", contenido: JSON.stringify(D, null, 1) + "\n" }, { ruta: "index.html", contenido: generarHTML(D) }] }) });
      HEAD = r.commit;
      for (const ruta of usados) { const p = pendientes.get(ruta); archivosRepo && archivosRepo.push({ ruta, tam: p.file.size }); }
      pendientes.clear(); sucio = false;
      try { localStorage.removeItem("panel-borrador"); } catch (e) {}
      actualizarEstado(); previa();
      escribir("¡Listo! En 1 o 2 minutos se ve en rickelisoft.com.");
      log.append(h("div", {}, h("a", { href: r.url, target: "_blank", rel: "noopener" }, "Ver el cambio en GitHub ↗")));
      bOk.remove(); bNo.disabled = false; bNo.textContent = "Cerrar";
    } catch (e) {
      bOk.disabled = bNo.disabled = false;
      if (e.status === 409) {
        escribir("⚠ " + e.message + "\nPodés recargar el panel (perdés lo que no publicaste) o publicar igual: lo tuyo reemplaza sitio.json e index.html; los demás archivos que se subieron por git no se tocan.");
        bOk.textContent = "Publicar igual"; bOk.onclick = () => hacer(true);
      } else escribir("✕ " + e.message);
    }
  };
  bOk.onclick = () => hacer(false);
};

$("#bDescartar").onclick = async () => {
  if (sucio && !confirm("¿Descartar todo lo que no publicaste y volver a lo que está en el sitio?")) return;
  try { localStorage.removeItem("panel-borrador"); } catch (e) {}
  pendientes.clear(); sucio = false; await cargar(); 
};
addEventListener("beforeunload", e => { if (sucio) { e.preventDefault(); e.returnValue = ""; } });

/* ---------------- inicio ---------------- */
async function cargar() {
  const r = await api("sitio");
  HEAD = r.head;
  if (!r.sitio) {
    const res = await fetch("/sitio.json", { cache: "no-store" });
    if (!res.ok) throw new Error("No encontré sitio.json en el repositorio.");
    D = await res.json();
  } else D = r.sitio;
  let borrador = null; try { borrador = JSON.parse(localStorage.getItem("panel-borrador") || "null"); } catch (e) {}
  if (borrador && borrador.datos && JSON.stringify(borrador.datos) !== JSON.stringify(D)) {
    if (confirm("Hay cambios sin publicar de la última vez que usaste el panel. ¿Los recupero?\n(Los archivos que habías elegido para subir hay que volver a subirlos.)")) {
      D = borrador.datos; sucio = true;
    } else { try { localStorage.removeItem("panel-borrador"); } catch (e) {} }
  }
  actualizarEstado(); pintarTabs(); pintarPanel(); previa();
}

(async () => {
  try {
    const yo = await api("yo"); EMAIL = yo.email;
    await cargar();
  } catch (e) {
    $("#estado").textContent = "No se pudo abrir el panel";
    $("#panel").innerHTML = "";
    $("#panel").append(h("div", { class: "aviso mal" }, h("b", {}, "No se pudo abrir el panel. "), e.message,
      e.status === 401 ? h("div", {}, "Entrá por rickelisoft.com/admin para iniciar sesión con el código de tu correo.") : null));
  }
})();
