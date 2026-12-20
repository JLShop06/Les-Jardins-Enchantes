/* Traduit les textes FR restants dans les blocs JSON-LD des pages traduites
   ecrites a la main (jamais regenerees par build-static-i18n.js).
   Seul le contenu des <script type="application/ld+json"> est modifie, par
   remplacement exact des chaines listees dans tools/ld-i18n.json. */
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const LD = JSON.parse(fs.readFileSync(path.join(__dirname, "ld-i18n.json"), "utf8"));
const LANGS = ["pt", "it", "es", "de", "en"];
let changed = 0;
for (const lang of LANGS) {
  const dir = path.join(ROOT, lang);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".html"))) {
    const p = path.join(dir, f);
    const src = fs.readFileSync(p, "utf8");
    const out = src.replace(/(<script[^>]*application\/ld\+json[^>]*>)([\s\S]*?)(<\/script>)/gi, (m, a, body, c) => {
      for (const fr of Object.keys(LD)) {
        if (fr === "_readme" || !LD[fr][lang]) continue;
        const from = JSON.stringify(fr), to = JSON.stringify(LD[fr][lang]);
        body = body.split(from).join(to);
      }
      return a + body + c;
    });
    if (out !== src) { fs.writeFileSync(p, out); changed++; }
  }
}
console.log("pages JSON-LD mises a jour :", changed);
