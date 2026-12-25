// api/avis/index.js — avis clients vérifiés.
//   GET  ?action=liste[&fiche=slug | &prix=id,id]  avis publiés (public)
//   GET  ?action=moderer&id=&t=                    page Publier / Refuser (lien signé du marchand)
//   POST { action:"commande", s, t }               produits de la commande (lien signé du client)
//   POST { action:"deposer", s, t, prenom, avis }  dépôt, en attente de lecture
//   POST action=decision (formulaire du marchand)  publication ou refus motivé
const A = require("../../lib/avis");

const MOTIFS = {
  hors_sujet: "Le texte ne concerne pas le produit (livraison, autre sujet, texte illisible).",
  donnees: "Le texte contient des informations personnelles (nom complet, adresse, téléphone).",
  illicite: "Le texte contient des propos injurieux, explicites ou contraires à la loi.",
  sante: "Le texte attribue au produit un effet médical, ce que la loi interdit de publier.",
};

// Conservation limitée à 3 ans à partir de la date de l'avis (promesse de /avis-clients).
const CONSERVATION_S = 3 * 365 * 86400;
const expireDans = (r) => Math.floor((Date.parse(r.dateAvis) + CONSERVATION_S * 1000 - Date.now()) / 1000);

let kvCache;
function getKV() {
  if (kvCache === undefined) {
    kvCache = process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN ? require("@vercel/kv").kv : null;
  }
  return kvCache;
}

const texteCourt = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, max);

function lireCorps(req) {
  const b = req.body;
  if (typeof b !== "string") return b || {};
  try { return JSON.parse(b); } catch (e) { return Object.fromEntries(new URLSearchParams(b)); }
}

// Relit la commande chez Stripe : la preuve d'achat vient toujours de là.
async function lireCommande(sessionId) {
  const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.payment_status !== "paid") return null;
  const lignes = await stripe.checkout.sessions.listLineItems(sessionId, { limit: 100 });
  const fiches = [];
  for (const l of lignes.data) {
    const slug = l.price && A.produits.prix[l.price.id];
    if (slug && !fiches.includes(slug)) fiches.push(slug);
  }
  return { session, fiches };
}

function lienValide(body) {
  return /^cs_[A-Za-z0-9_]{10,200}$/.test(String(body.s || "")) && A.verifier("depot:" + body.s, body.t);
}

const idAvis = (sessionId, slug) => A.signer("avis:" + sessionId + ":" + slug).slice(0, 24);

function versionPublique(r) {
  return { fiche: r.fiche, produit: A.produits.fiches[r.fiche] || r.produit, note: r.note, texte: r.texte,
    prenom: r.prenom, dateAvis: r.dateAvis, dateAchat: r.dateAchat };
}

async function liste(req, res, kv) {
  const enregistres = Object.values((await kv.hgetall("avis:publies")) || {});
  const perimes = enregistres.filter((r) => expireDans(r) <= 0);
  if (perimes.length) await kv.hdel("avis:publies", ...perimes.map((r) => r.id));
  const tous = enregistres.filter((r) => expireDans(r) > 0);
  let avis = tous;
  if (req.query.fiche) {
    const f = String(req.query.fiche).normalize("NFC");
    avis = tous.filter((r) => r.fiche === f);
  } else if (req.query.prix) {
    const f = new Set(String(req.query.prix).split(",").slice(0, 60).map((p) => A.produits.prix[p]));
    avis = tous.filter((r) => f.has(r.fiche));
  }
  // Ordre unique et neutre : du plus récent au plus ancien, sans tri par note.
  avis.sort((a, b) => (a.dateAvis < b.dateAvis ? 1 : -1));
  const total = avis.length;
  const moyenne = total ? Math.round((avis.reduce((s, r) => s + r.note, 0) / total) * 10) / 10 : null;
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  res.setHeader("X-Robots-Tag", "noindex");
  return res.status(200).json({ total, moyenne, avis: avis.slice(0, 100).map(versionPublique) });
}

async function commande(body, res, kv) {
  if (!lienValide(body)) return res.status(403).json({ error: "Ce lien n'est pas valide." });
  const c = await lireCommande(body.s);
  if (!c) return res.status(403).json({ error: "Cette commande n'est pas payée." });
  const restants = [];
  for (const slug of c.fiches) {
    if (!(await kv.exists("avis:item:" + idAvis(body.s, slug)))) restants.push({ fiche: slug, nom: A.produits.fiches[slug] });
  }
  return res.status(200).json({ produits: restants, dejaDeposes: c.fiches.length - restants.length });
}

async function deposer(body, res, kv) {
  if (!lienValide(body)) return res.status(403).json({ error: "Ce lien n'est pas valide." });
  const saisis = Array.isArray(body.avis) ? body.avis.slice(0, 50) : [];
  const prenom = texteCourt(body.prenom, 30);
  if (!prenom) return res.status(400).json({ error: "Indiquez un prénom ou un pseudonyme." });
  if (body.accord !== true) return res.status(400).json({ error: "Votre accord est nécessaire pour publier l'avis." });
  if (!saisis.length) return res.status(400).json({ error: "Notez au moins un produit." });
  for (const a of saisis) {
    if (!a || !Number.isInteger(a.note) || a.note < 1 || a.note > 5) return res.status(400).json({ error: "Choisissez une note de 1 à 5." });
    if (texteCourt(a.texte, 1500).length < 10) return res.status(400).json({ error: "Écrivez au moins 10 caractères par avis." });
  }
  const c = await lireCommande(body.s);
  if (!c) return res.status(403).json({ error: "Cette commande n'est pas payée." });
  if (saisis.some((a) => !c.fiches.includes(a.fiche))) return res.status(400).json({ error: "Ce produit ne fait pas partie de votre commande." });

  let recus = 0;
  let notifies = 0;
  for (const a of saisis) {
    const id = idAvis(body.s, a.fiche);
    const r = {
      id, fiche: a.fiche, produit: A.produits.fiches[a.fiche], note: a.note, texte: texteCourt(a.texte, 1500), prenom,
      dateAvis: new Date().toISOString(), dateAchat: new Date(c.session.created * 1000).toISOString(),
      session: body.s, statut: "attente",
    };
    // nx : un seul avis par produit et par commande.
    if (!(await kv.set("avis:item:" + id, r, { nx: true, ex: CONSERVATION_S }))) continue;
    recus++;
    await kv.sadd("avis:attente", id);
    const lien = A.SITE + "/api/avis?action=moderer&id=" + id + "&t=" + A.signer("moderer:" + id);
    const mail = await A.envoyerEmail({
      to: A.MARCHAND_EMAIL,
      subject: "Nouvel avis client à relire (" + r.note + "/5)",
      html: A.gabarit("Nouvel avis à relire",
        "<p>" + A.escapeHtml(r.produit) + "<br>" + r.note + "/5, par " + A.escapeHtml(r.prenom) + "</p><blockquote>" +
        A.escapeHtml(r.texte).replace(/\n/g, "<br>") + "</blockquote>" + A.bouton(lien, "Publier ou refuser")),
    });
    if (mail.sent) notifies++;
    else console.error("Avis en attente sans notification:", id, mail.reason);
  }
  return res.status(200).json({ ok: true, recus, notifies });
}

function pageHtml(res, statut, titre, corps) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  return res.status(statut).send('<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>' +
    A.escapeHtml(titre) + "</title><style>body{margin:0;background:#0c0a06;color:#ecdcb0;font:17px/1.6 Georgia,serif}main{max-width:620px;margin:auto;padding:40px 20px}h1{font-weight:400;font-size:28px}blockquote{margin:20px 0;padding:18px;border-left:2px solid #c9a961;background:#17140f;white-space:pre-wrap;overflow-wrap:anywhere}button,select{font:inherit;width:100%;box-sizing:border-box;padding:14px;margin:8px 0;background:#17140f;color:#ecdcb0;border:1px solid #c9a961;cursor:pointer}.ok{background:#c9a961;color:#0c0a06}form{margin:0 0 28px}</style></head><body><main><h1>" +
    A.escapeHtml(titre) + "</h1>" + corps + "</main></body></html>");
}

async function moderer(req, res, kv) {
  const id = String(req.query.id || "");
  const t = String(req.query.t || "");
  if (!A.verifier("moderer:" + id, t)) return pageHtml(res, 403, "Lien non valide", "");
  const r = await kv.get("avis:item:" + id);
  if (!r) return pageHtml(res, 404, "Avis introuvable", "");
  const caches = '<input type="hidden" name="action" value="decision"><input type="hidden" name="id" value="' + A.escapeHtml(id) + '"><input type="hidden" name="t" value="' + A.escapeHtml(t) + '">';
  const etat = { attente: "En attente", publie: "Déjà en ligne", refuse: "Refusé" }[r.statut];
  return pageHtml(res, 200, "Avis client",
    "<p>" + A.escapeHtml(r.produit) + "<br>" + r.note + "/5, par " + A.escapeHtml(r.prenom) + "<br>" + etat + "</p><blockquote>" + A.escapeHtml(r.texte) + "</blockquote>" +
    (r.statut === "publie" ? "" : '<form method="post" action="/api/avis">' + caches + '<input type="hidden" name="choix" value="publier"><button class="ok">Publier cet avis</button></form>') +
    (r.statut === "refuse" ? "" : '<form method="post" action="/api/avis">' + caches + '<input type="hidden" name="choix" value="refuser"><label for="motif">Refuser, pour ce motif :</label><select id="motif" name="motif">' +
      Object.entries(MOTIFS).map(([k, v]) => '<option value="' + k + '">' + A.escapeHtml(v) + "</option>").join("") +
      "</select><button>Refuser cet avis</button></form>") +
    "<p>Une mauvaise note n'est pas un motif de refus : la loi interdit de cacher les avis négatifs.</p>");
}

async function decision(body, res, kv) {
  const id = String(body.id || "");
  if (!A.verifier("moderer:" + id, body.t)) return pageHtml(res, 403, "Lien non valide", "");
  const r = await kv.get("avis:item:" + id);
  if (!r) return pageHtml(res, 404, "Avis introuvable", "");
  if (body.choix === "publier") {
    r.statut = "publie";
    await kv.hset("avis:publies", { [id]: r });
    await kv.set("avis:item:" + id, r, { ex: Math.max(1, expireDans(r)) });
    await kv.srem("avis:attente", id);
    return pageHtml(res, 200, "Avis publié", "<p>Il apparaîtra sur la fiche produit d'ici quelques minutes.</p>");
  }
  if (body.choix !== "refuser" || !Object.hasOwn(MOTIFS, body.motif)) return pageHtml(res, 400, "Choix non valide", "");
  r.statut = "refuse";
  r.motif = body.motif;
  await kv.hdel("avis:publies", id);
  await kv.set("avis:item:" + id, r, { ex: Math.max(1, expireDans(r)) });
  await kv.srem("avis:attente", id);
  // Le client doit connaître le motif du refus (Code de la consommation).
  let prevenu = false;
  try {
    const c = await lireCommande(r.session);
    const email = c && c.session.customer_details && c.session.customer_details.email;
    if (email) prevenu = (await A.envoyerEmail({
      to: email, subject: "Votre avis n'a pas été publié",
      html: A.gabarit("Votre avis n'a pas été publié", "<p>Bonjour,</p><p>Motif : " + A.escapeHtml(MOTIFS[body.motif]) + "</p><p>Vous pouvez répondre à cet e-mail pour nous écrire.</p>"),
    })).sent;
  } catch (e) { console.error("Refus avis, e-mail:", e.message); }
  return pageHtml(res, 200, "Avis refusé", prevenu ? "<p>Le client a été prévenu du motif.</p>" : "<p>Le client n'a pas pu être prévenu automatiquement. Écrivez-lui pour lui donner le motif.</p>");
}

module.exports = async (req, res) => {
  try {
    const body = req.method === "POST" ? lireCorps(req) : {};
    const action = req.method === "POST" ? body.action : (req.query.action || "liste");
    const table = req.method === "POST"
      ? { commande, deposer, decision }
      : req.method === "GET" ? { liste, moderer } : {};
    if (!Object.hasOwn(table, action)) return res.status(405).json({ error: "Action non autorisée" });
    const kv = getKV();
    if (!kv) return res.status(503).json({ error: "Les avis sont momentanément indisponibles." });
    if (action !== "liste") res.setHeader("Cache-Control", "no-store");
    return await (req.method === "POST" ? table[action](body, res, kv) : table[action](req, res, kv));
  } catch (e) {
    console.error("Erreur avis:", e);
    return res.status(500).json({ error: "Une erreur est survenue. Réessayez dans un instant." });
  }
};
