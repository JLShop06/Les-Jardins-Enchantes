/* Genere dans cart.js la table des noms de produits traduits (affichage du
   panier) : nom FR (data-product-name) -> H1 de la fiche dans chaque langue.
   Le nom stocke dans le panier et envoye a Stripe reste le nom FR. */
const fs = require("fs"), path = require("path"), cheerio = require("cheerio");
const ROOT = path.join(__dirname, "..");
const LANGS = ["en", "de", "es", "it", "pt"];
const map = {};
for (const f of fs.readdirSync(ROOT).filter((x) => x.endsWith(".html"))) {
  const $ = cheerio.load(fs.readFileSync(path.join(ROOT, f), "utf8"));
  const names = new Set();
  $("[data-product-name]").each((i, e) => names.add($(e).attr("data-product-name")));
  if (names.size !== 1) continue;
  const fr = [...names][0];
  for (const l of LANGS) {
    const p = path.join(ROOT, l, f);
    if (!fs.existsSync(p)) continue;
    const $l = cheerio.load(fs.readFileSync(p, "utf8"));
    const h1 = $l("h1").first().text().replace(/\s+/g, " ").trim();
    if (h1) (map[l] = map[l] || {})[fr] = h1;
  }
}
const cartPath = path.join(ROOT, "cart.js");
let s = fs.readFileSync(cartPath, "utf8");
const block = "/* >>> noms produits (genere par tools/build-cart-names.js) >>> */\nvar __LJE_NAMES = " + JSON.stringify(map) + ";\n/* <<< noms produits <<< */";
if (s.includes("/* >>> noms produits")) s = s.replace(/\/\* >>> noms produits[\s\S]*?<<< noms produits <<< \*\//, block);
else s = block + "\n" + s;
fs.writeFileSync(cartPath, s);
console.log("noms produits :", Object.keys(map).map((l) => l + " " + Object.keys(map[l]).length).join(", "));
