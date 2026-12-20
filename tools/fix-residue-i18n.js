/* Passe de nettoyage finale des pages traduites (/de /en /es /it /pt).
   1. Elements data-i18n dont le contenu est encore le texte francais :
      remplaces par la traduction du dictionnaire (utile pour les pages
      ecrites a la main, que le build ne regenere pas).
   2. Textes et attributs (alt, title, aria-label, placeholder) restes en
      francais : remplaces d'apres tools/residue-i18n.json.
   Les pages francaises ne sont jamais modifiees.
   A lancer apres build-static-i18n.js. */
const fs = require("fs"), path = require("path");
const cheerio = require("cheerio");
const ROOT = path.join(__dirname, "..");
const LANGS = ["pt", "it", "es", "de", "en"];
const B = require("./build-static-i18n.js");
const T = B.loadTranslations();
const RES = JSON.parse(fs.readFileSync(path.join(__dirname, "residue-i18n.json"), "utf8"));
const norm = (s) => String(s || "").replace(/\s+/g, " ").replace(/[\u2019]/g, "'").trim();
const ATTRS = ["alt", "title", "aria-label", "placeholder"];

function run() {
  let pages = 0, edits = 0;
  for (const lang of LANGS) {
    const dir = path.join(ROOT, lang);
    if (!fs.existsSync(dir)) continue;
    const dict = T[lang] || {}, fr = T.fr || {};
    const res = new Map();
    for (const k of Object.keys(RES)) if (k !== "_readme" && RES[k][lang]) res.set(norm(k), RES[k][lang]);
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".html"))) {
      const p = path.join(dir, f);
      const src = fs.readFileSync(p, "utf8");
      const $ = cheerio.load(src, { decodeEntities: false });
      let n = 0;
      $("body [data-i18n]").each((i, el) => {
        const k = $(el).attr("data-i18n");
        if (dict[k] == null || fr[k] == null) return;
        if (norm($(el).html()) === norm(fr[k]) && norm(fr[k]) !== norm(dict[k])) { $(el).html(dict[k]); n++; }
      });
      /* Liens internes restes vers la version francaise -> meme page dans la langue */
      $("body a[href]").each((i, el) => {
        if ($(el).closest(".lang-switch").length || $(el).attr("hreflang")) return;
        const href = $(el).attr("href");
        const m = href.match(/^(\/?)([A-Za-z0-9_\-\u00C0-\u017F%]+?)(\.html)?(#.*)?$/);
        if (!m || /^(de|en|es|it|pt)$/.test(m[2])) return;
        let name = m[2];
        try { name = decodeURIComponent(name); } catch (e) {}
        if (!fs.existsSync(path.join(dir, name + ".html"))) return;
        $(el).attr("href", "/" + lang + "/" + m[2] + (m[4] || "")); n++;
      });
      $("body *").contents().each((i, node) => {
        if (node.type !== "text") return;
        if ($(node).closest("script,style").length) return;
        const t = norm(node.data);
        if (!t || !res.has(t)) return;
        const lead = node.data.match(/^\s*/)[0], trail = node.data.match(/\s*$/)[0];
        node.data = lead + res.get(t) + trail; n++;
      });
      $("[alt],[title],[aria-label],[placeholder]").each((i, el) => {
        if (el.name === "title" || $(el).closest("head").length) return;
        for (const a of ATTRS) {
          const v = $(el).attr(a);
          if (v && res.has(norm(v))) { $(el).attr(a, res.get(norm(v)).replace(/"/g, "&quot;")); n++; }
        }
      });
      if (n) { fs.writeFileSync(p, $.html()); pages++; edits += n; }
    }
  }
  console.log("fix-residue-i18n :", edits, "remplacements dans", pages, "pages");
}
if (require.main === module) run();
module.exports = { run };
