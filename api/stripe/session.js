const Stripe = require("stripe");
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

/**
 * API Session Stripe — Les Jardins Enchantés
 *
 * Utilisée par success.html pour envoyer l'achat à Google Analytics
 * (événement "purchase"). Ne renvoie AUCUNE donnée personnelle :
 * uniquement le numéro de session, les montants et les articles.
 * Répond seulement si le paiement est bien encaissé.
 */
module.exports = async (req, res) => {
  try {
    if (req.method !== "GET") {
      return res.status(405).json({ error: "Method not allowed" });
    }
    const id = String((req.query && req.query.session_id) || "");
    if (!/^cs_[A-Za-z0-9_]+$/.test(id)) {
      return res.status(400).json({ error: "Session invalide" });
    }

    const session = await stripe.checkout.sessions.retrieve(id, {
      expand: ["line_items"],
    });
    if (!session || session.payment_status !== "paid") {
      return res.status(404).json({ error: "Paiement non confirmé" });
    }

    const currency = (session.currency || "eur").toUpperCase();
    const items = ((session.line_items && session.line_items.data) || []).map(
      (li) => ({
        item_name: li.description || "Article",
        quantity: li.quantity || 1,
        price: Math.round((li.amount_total || 0) / (li.quantity || 1)) / 100,
      })
    );

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      transaction_id: session.id,
      value: (session.amount_total || 0) / 100,
      currency,
      shipping: ((session.total_details && session.total_details.amount_shipping) || 0) / 100,
      items,
    });
  } catch (err) {
    console.error("Stripe session error:", err.message);
    return res.status(500).json({ error: "Erreur serveur" });
  }
};
