#!/usr/bin/env node
/* Génère lib/avis-produits.json : prix Stripe -> fiche produit (adresse + nom).
   À relancer après l'ajout d'un produit : node tools/build-avis-produits.js */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const EXCLUS = new Set(["index.html", "gel-lubrifiant.html"]);
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const prix = {};
const fiches = {};
for (const f of fs.readdirSync(ROOT).filter((n) => n.endsWith(".html") && !EXCLUS.has(n)).sort()) {
  const html = fs.readFileSync(path.join(ROOT, f), "utf8");
  if (!/"@type":\s*"Product"/.test(html)) continue;
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  const ids = [...new Set(html.match(/price_[A-Za-z0-9]+/g) || [])];
  if (!h1 || !ids.length) continue;
  const slug = f.slice(0, -5).normalize("NFC");
  fiches[slug] = decode(h1[1].replace(/<[^>]+>/g, " "));
  for (const id of ids) {
    if (prix[id] && prix[id] !== slug) console.warn("Prix partagé :", id, prix[id], slug);
    else prix[id] = slug;
  }
}
const traductions = {};
for (const l of ["en", "de", "es", "it", "pt"]) {
  traductions[l] = {};
  for (const slug of Object.keys(fiches)) {
    const p = [path.join(ROOT, l, slug + ".html"), path.join(ROOT, l, slug.normalize("NFD") + ".html")].find(fs.existsSync);
    const h1 = p && fs.readFileSync(p, "utf8").match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
    if (h1) traductions[l][slug] = decode(h1[1].replace(/<[^>]+>/g, " "));
    else console.warn("Fiche non traduite :", l, slug);
  }
}
fs.writeFileSync(path.join(ROOT, "lib/avis-produits.json"), JSON.stringify({ prix, fiches, traductions }, null, 2) + "\n");
console.log(Object.keys(fiches).length + " fiches, " + Object.keys(prix).length + " prix");
