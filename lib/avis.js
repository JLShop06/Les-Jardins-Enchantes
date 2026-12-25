// lib/avis.js — outils communs du système d'avis clients vérifiés.
// Seul un acheteur (session Stripe payée) reçoit un lien signé pour déposer un avis.
const crypto = require("crypto");
const produits = require("./avis-produits.json");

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

function lienDepot(sessionId) {
  // Partie après # : jamais envoyée au serveur ni aux sites tiers.
  return SITE + "/avis-clients#s=" + sessionId + "&t=" + signer("depot:" + sessionId);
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
      method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(6000),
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
    const lien = lienDepot(session.id);
    // Objet volontairement discret : aucun nom de produit ni de thème.
    const client = await envoyerEmail({
      to: email,
      subject: "Votre avis sur votre commande",
      html: gabarit("Que pensez-vous de votre commande ?",
        "<p>Bonjour,</p><p>Merci pour votre commande. Votre avis, positif ou négatif, aide les autres clients à choisir. Un prénom ou un pseudonyme suffit.</p>" +
        bouton(lien, "Donner mon avis") +
        '<p style="font-size:12px;color:#6b5a45;">Votre avis est facultatif et n\'est pas rémunéré. C\'est le seul message que vous recevrez à ce sujet. Si votre commande n\'est pas arrivée, répondez simplement à cet e-mail.</p>'),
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
          "</strong>.</p><p>Environ " + DELAI_INVITATION_JOURS + " jours après l'achat, envoyez-lui ce lien personnel :</p><p>" +
          escapeHtml(lien) + "</p>"),
        cleUnique: "avis-relais-" + session.id,
      });
    }
  } catch (e) {
    console.error("Erreur invitation avis:", e.message);
  }
}

module.exports = {
  SITE, MARCHAND_EMAIL, produits, signer, verifier, lienDepot,
  escapeHtml, envoyerEmail, gabarit, bouton, programmerInvitation,
};
