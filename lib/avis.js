// lib/avis.js — outils communs du système d'avis clients vérifiés.
// Seul un acheteur (session Stripe payée) reçoit un lien signé pour déposer un avis.
const crypto = require("crypto");
const produits = require("./avis-produits.json");
const { TEXTES, NOMS, langueValide } = require("./avis-textes");

const SITE = "https://les-jardins-enchantes.com";
const MARCHAND_EMAIL = "lesjardinsenchantes06@gmail.com";
const DELAI_INVITATION_JOURS = 14;

// Signature dérivée de la clé Stripe : aucune variable à ajouter dans Vercel.
function signer(texte) {
  const cle = process.env.STRIPE_SECRET_KEY;
  if (!cle) throw new Error("STRIPE_SECRET_KEY manquante");
  return crypto.createHmac("sha256", "avis-clients:" + cle).update(texte).digest("hex").slice(0, 40);
}

function verifier(texte, signature) {
  const attendu = Buffer.from(signer(texte));
  const recu = Buffer.from(String(signature || ""));
  return attendu.length === recu.length && crypto.timingSafeEqual(attendu, recu);
}

function lienDepot(sessionId, langue) {
  // Partie après # : jamais envoyée au serveur ni aux sites tiers.
  return SITE + (langue && langue !== "fr" ? "/" + langue : "") + "/avis-clients#s=" + sessionId + "&t=" + signer("depot:" + sessionId);
}

function nomProduit(slug, langue) {
  return (produits.traductions[langue] || {})[slug] || produits.fiches[slug];
}

function escapeHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

async function envoyerEmail({ to, subject, html, scheduledAt, cleUnique }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RETRACTATION_FROM_EMAIL;
  if (!apiKey || !from) return { sent: false, reason: "missing_resend_env" };
  const headers = { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" };
  if (cleUnique) headers["Idempotency-Key"] = cleUnique;
  const body = { from, to: [to], reply_to: MARCHAND_EMAIL, subject, html };
  if (scheduledAt) body.scheduled_at = scheduledAt;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return { sent: false, reason: "resend_http_" + res.status };
    return { sent: true };
  } catch (e) {
    return { sent: false, reason: "resend_network" };
  }
}

function gabarit(titre, corps) {
  return '<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#1a1208;line-height:1.6;">' +
    '<h2 style="color:#8a6830;font-weight:400;">' + escapeHtml(titre) + "</h2>" + corps + "</div>";
}

function bouton(href, texte) {
  return '<p style="margin:26px 0;"><a href="' + escapeHtml(href) +
    '" style="background:#0e0c0a;color:#e6c98a;padding:14px 26px;text-decoration:none;border:1px solid #c9a961;">' +
    escapeHtml(texte) + "</a></p>";
}

// Programmée par le webhook Stripe après paiement. Ne lève jamais d'erreur.
async function programmerInvitation(session) {
  try {
    if (!session || session.payment_status !== "paid") return;
    const email = (session.customer_details && session.customer_details.email) ||
      (session.metadata && session.metadata.customer_email);
    if (!email) return;
    const langue = langueValide(session.metadata && session.metadata.langue);
    const T = TEXTES[langue];
    const lien = lienDepot(session.id, langue);
    // Objet volontairement discret : aucun nom de produit ni de thème.
    const client = await envoyerEmail({
      to: email,
      subject: T.objet,
      html: gabarit(T.titre, "<p>" + escapeHtml(T.bonjour) + "</p><p>" + escapeHtml(T.intro) + "</p>" + bouton(lien, T.bouton) +
        '<p style="font-size:12px;color:#6b5a45;">' + escapeHtml(T.pied) + "</p>"),
      scheduledAt: new Date(Date.now() + DELAI_INVITATION_JOURS * 86400000).toISOString(),
      cleUnique: "avis-invitation-" + session.id,
    });
    if (!client.sent) {
      console.error("Invitation avis non programmée:", client.reason);
      await envoyerEmail({
        to: MARCHAND_EMAIL,
        subject: "Demande d'avis à transmettre à votre client",
        html: gabarit("Demande d'avis à transmettre",
          "<p>La demande d'avis automatique n'a pas pu être programmée pour <strong>" + escapeHtml(email) +
          "</strong> (langue : " + NOMS[langue] + ").</p><p>Environ " + DELAI_INVITATION_JOURS + " jours après l'achat, envoyez-lui ce lien personnel :</p><p>" +
          escapeHtml(lien) + "</p>"),
        cleUnique: "avis-relais-" + session.id,
      });
    }
  } catch (e) {
    console.error("Erreur invitation avis:", e.message);
  }
}

module.exports = {
  SITE, MARCHAND_EMAIL, produits, TEXTES, NOMS, langueValide, nomProduit, signer, verifier, lienDepot,
  escapeHtml, envoyerEmail, gabarit, bouton, programmerInvitation,
};
