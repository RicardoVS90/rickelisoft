/* =====================================================================
   Worker de rickelisoft.com
   - Todo lo que no empieza con /api/ lo sirve Cloudflare directamente
     (los archivos del repositorio).
   - /api/admin/* es la API del panel. Solo responde si Cloudflare Access
     dejó pasar al usuario (se verifica la firma del token).
   Secretos (Cloudflare → Workers → rickelisoft → Settings → Variables and Secrets):
     GITHUB_TOKEN        token de GitHub con permiso de escritura en el repo
     ACCESS_TEAM_DOMAIN  ej.: rickelisoft.cloudflareaccess.com
     ACCESS_AUD          "Application Audience (AUD) Tag" de la app de Access
     ADMIN_EMAILS        (opcional) correos permitidos, separados por coma
   ===================================================================== */

const GH = "https://api.github.com";
const MAX_ARCHIVO = 24 * 1024 * 1024; // límite de Cloudflare: 25 MiB por archivo publicado

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    try {
      if (url.pathname.startsWith("/api/admin/")) return await admin(req, env, url);
      return resp({ error: "No existe" }, 404);
    } catch (e) {
      return resp({ error: e.message || String(e) }, e.status || 500);
    }
  }
};

/* ---------------- utilidades ---------------- */
function resp(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}
function fallo(msg, status) { const e = new Error(msg); e.status = status; return e; }
const repo = env => env.GITHUB_REPO || "RicardoVS90/rickelisoft";
const rama = env => env.GITHUB_BRANCH || "main";

async function gh(env, ruta, opts = {}) {
  if (!env.GITHUB_TOKEN) throw fallo("Falta el secreto GITHUB_TOKEN en el Worker.", 500);
  const r = await fetch(GH + ruta, {
    ...opts,
    headers: {
      "authorization": "Bearer " + env.GITHUB_TOKEN,
      "accept": "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "panel-rickelisoft",
      ...(opts.body ? { "content-type": "application/json" } : {}),
      ...(opts.headers || {})
    }
  });
  if (!r.ok) {
    let det = ""; try { det = (await r.json()).message || ""; } catch (e) {}
    throw fallo(`GitHub respondió ${r.status} en ${ruta}${det ? ": " + det : ""}`, r.status === 401 || r.status === 403 ? 502 : r.status);
  }
  return r.status === 204 ? null : r.json();
}

/* ---------------- Cloudflare Access ---------------- */
let certs = null, certsHasta = 0;
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), c => c.charCodeAt(0));

async function usuario(req, env) {
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD)
    throw fallo("Faltan los secretos ACCESS_TEAM_DOMAIN y ACCESS_AUD en el Worker.", 500);
  const token = req.headers.get("cf-access-jwt-assertion");
  if (!token) throw fallo("No iniciaste sesión (falta Cloudflare Access en /api/admin).", 401);
  const [h, p, s] = token.split(".");
  const head = JSON.parse(new TextDecoder().decode(b64u(h)));
  const pay = JSON.parse(new TextDecoder().decode(b64u(p)));
  const team = env.ACCESS_TEAM_DOMAIN.replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (!certs || Date.now() > certsHasta) {
    const r = await fetch(`https://${team}/cdn-cgi/access/certs`);
    if (!r.ok) throw fallo("No pude leer las claves de Cloudflare Access.", 502);
    certs = (await r.json()).keys; certsHasta = Date.now() + 3600e3;
  }
  const jwk = certs.find(k => k.kid === head.kid);
  if (!jwk) { certs = null; throw fallo("Sesión inválida (clave desconocida). Recargá la página.", 401); }
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64u(s), new TextEncoder().encode(h + "." + p));
  const aud = Array.isArray(pay.aud) ? pay.aud : [pay.aud];
  if (!ok || !aud.includes(env.ACCESS_AUD) || pay.iss !== `https://${team}` || pay.exp * 1000 < Date.now())
    throw fallo("Sesión inválida o vencida. Recargá la página.", 401);
  const permitidos = (env.ADMIN_EMAILS || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
  if (permitidos.length && !permitidos.includes(String(pay.email).toLowerCase()))
    throw fallo("Tu correo no tiene permiso para el panel.", 403);
  return pay.email;
}

/* ---------------- API del panel ---------------- */
async function admin(req, env, url) {
  const email = await usuario(req, env);
  const ruta = url.pathname.replace("/api/admin/", "");
  const R = repo(env), B = rama(env);

  if (ruta === "yo") return resp({ email, repo: R, rama: B });

  if (ruta === "sitio" && req.method === "GET") {
    const ref = await gh(env, `/repos/${R}/git/ref/heads/${B}`);
    const head = ref.object.sha;
    const f = await gh(env, `/repos/${R}/contents/sitio.json?ref=${head}`, { headers: { accept: "application/vnd.github.raw+json" } })
      .catch(e => { if (e.status === 404) return null; throw e; });
    return resp({ head, sitio: f });
  }

  if (ruta === "archivos" && req.method === "GET") {
    const ref = await gh(env, `/repos/${R}/git/ref/heads/${B}`);
    const t = await gh(env, `/repos/${R}/git/trees/${ref.object.sha}?recursive=1`);
    const archivos = t.tree.filter(x => x.type === "blob" && /\.(jpe?g|png|webp|gif|svg|avif|pdf|epub)$/i.test(x.path))
      .map(x => ({ ruta: "/" + x.path, tam: x.size }));
    return resp({ archivos, truncado: !!t.truncated });
  }

  if (ruta === "repos" && req.method === "GET") {
    const dueno = R.split("/")[0];
    const lista = await gh(env, `/users/${dueno}/repos?per_page=100&sort=updated`);
    return resp({
      pages: `https://${dueno.toLowerCase()}.github.io/`,
      repos: lista.map(r => ({
        nombre: r.name, descripcion: r.description || "", web: r.homepage || "", pages: !!r.has_pages,
        url: r.html_url, actualizado: r.pushed_at, privado: r.private
      }))
    });
  }

  if (ruta === "repo-info" && req.method === "GET") {
    const nombre = url.searchParams.get("nombre") || "";
    if (!/^[\w.-]+$/.test(nombre)) throw fallo("Nombre de repositorio inválido.", 400);
    const dueno = R.split("/")[0].toLowerCase();
    const web = url.searchParams.get("web") || `https://${dueno}.github.io/${nombre}/`;
    if (!/^https:\/\//.test(web)) throw fallo("Dirección inválida.", 400);
    const info = { web, titulo: "", descripcion: "", imagen: "" };
    try {
      const r = await fetch(web, { headers: { "user-agent": "panel-rickelisoft" }, redirect: "follow" });
      if (r.ok && (r.headers.get("content-type") || "").includes("html")) {
        const html = (await r.text()).slice(0, 200000);
        const meta = (prop) => {
          const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*>`, "i");
          const tag = html.match(re); if (!tag) return "";
          const c = tag[0].match(/content=["']([^"']*)["']/i); return c ? c[1] : "";
        };
        const dec = s => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
        info.titulo = dec(meta("og:title") || (html.match(/<title>([^<]*)<\/title>/i) || [])[1] || "");
        info.descripcion = dec(meta("og:description") || meta("description"));
        const img = meta("og:image") || meta("twitter:image");
        if (img) info.imagen = new URL(dec(img), r.url || web).href;
      } else info.error = "La página respondió " + r.status;
    } catch (e) { info.error = "No pude abrir la página del proyecto."; }
    return resp(info);
  }

  if (ruta === "blob" && req.method === "POST") {
    const largo = +(req.headers.get("content-length") || 0);
    if (largo > MAX_ARCHIVO * 1.37 + 1000) throw fallo("El archivo es muy grande: el máximo es 24 MB.", 413);
    // El panel manda {"content":"<base64>","encoding":"base64"}; se pasa tal cual a GitHub.
    const cuerpo = await req.text();
    if (cuerpo.length > MAX_ARCHIVO * 1.37 + 1000) throw fallo("El archivo es muy grande: el máximo es 24 MB.", 413);
    const j = await gh(env, `/repos/${R}/git/blobs`, { method: "POST", body: cuerpo });
    return resp({ sha: j.sha });
  }

  if (ruta === "publicar" && req.method === "POST") {
    const b = await req.json();
    const ref = await gh(env, `/repos/${R}/git/ref/heads/${B}`);
    const head = ref.object.sha;
    if (b.base && b.base !== head && !b.forzar)
      return resp({ error: "conflicto", mensaje: "Hubo cambios en el repositorio desde que abriste el panel (por ejemplo, un git push desde R2-D2).", head }, 409);
    const commit = await gh(env, `/repos/${R}/git/commits/${head}`);
    const limpio = p => String(p || "").replace(/^\/+/, "");
    const valido = p => p && !p.includes("..") && !/^(\.git|worker\/|wrangler\.jsonc$|\.assetsignore$)/.test(p);
    const tree = [];
    for (const t of b.textos || []) { const p = limpio(t.ruta); if (valido(p)) tree.push({ path: p, mode: "100644", type: "blob", content: String(t.contenido) }); }
    for (const f of b.blobs || []) { const p = limpio(f.ruta); if (valido(p) && /^[0-9a-f]{40}$/.test(f.sha)) tree.push({ path: p, mode: "100644", type: "blob", sha: f.sha }); }
    for (const x of b.borrar || []) { const p = limpio(x); if (valido(p)) tree.push({ path: p, mode: "100644", type: "blob", sha: null }); }
    if (!tree.length) throw fallo("No hay cambios para publicar.", 400);
    const nt = await gh(env, `/repos/${R}/git/trees`, { method: "POST", body: JSON.stringify({ base_tree: commit.tree.sha, tree }) });
    const msg = (String(b.mensaje || "Cambios desde el panel").slice(0, 200)) + `\n\nPublicado desde el panel por ${email}`;
    const nc = await gh(env, `/repos/${R}/git/commits`, { method: "POST", body: JSON.stringify({ message: msg, tree: nt.sha, parents: [head] }) });
    await gh(env, `/repos/${R}/git/refs/heads/${B}`, { method: "PATCH", body: JSON.stringify({ sha: nc.sha }) });
    return resp({ ok: true, commit: nc.sha, url: `https://github.com/${R}/commit/${nc.sha}` });
  }

  throw fallo("No existe", 404);
}
