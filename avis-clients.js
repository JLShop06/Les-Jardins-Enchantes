/* avis-clients.js — page /avis-clients : dépôt d'un avis (lien personnel) ou lecture des avis. */
(function () {
  "use strict";
  var CSS = ".avis-page form fieldset{border:1px solid rgba(201,169,97,.4);background:rgba(14,13,12,.84);padding:20px;margin:0 0 18px;min-width:0}" +
    ".avis-page legend{padding:0 8px;font-size:18px}.avis-notes{display:flex;flex-direction:row-reverse;justify-content:flex-end;margin:6px 0 14px}" +
    ".avis-notes input{position:absolute;opacity:0;width:1px;height:1px}.avis-notes label{font-size:36px;line-height:1;padding:4px;cursor:pointer;opacity:.35}" +
    ".avis-notes input:checked~label,.avis-notes label:hover,.avis-notes label:hover~label{opacity:1}.avis-notes input:focus-visible+label{outline:2px solid #d6b46a}" +
    ".avis-page textarea,.avis-page input[type=text]{width:100%;box-sizing:border-box;background:#0e0c0a;border:1px solid rgba(201,169,97,.6);padding:12px;font:inherit;font-size:16px;margin-top:6px}" +
    ".avis-page button.avis-envoi{width:100%;background:#0e0c0a;border:1px solid #d6b46a;padding:16px;font-size:16px;cursor:pointer;margin-top:16px}" +
    ".avis-page button[disabled]{opacity:.5}.avis-accord{display:flex;gap:10px;align-items:flex-start;margin-top:16px}.avis-accord input{margin-top:6px;flex:none}";
  var TEXTES = {
   "fr": {
    "indispo": "Les avis sont momentanément indisponibles.",
    "vide": "Aucun avis publié pour le moment. Après un achat, chaque client reçoit un lien personnel pour donner le sien.",
    "intro": "Notez les produits de votre choix. Votre avis nous intéresse, qu'il soit positif ou négatif.",
    "sur": "{n} sur 5",
    "votre": "Votre avis",
    "prenom": "Prénom ou pseudonyme (affiché avec l'avis)",
    "accord": "J'accepte que cet avis soit publié sur le site. Il reflète ma propre expérience.",
    "envoyer": "ENVOYER MON AVIS",
    "incomplet": "Pour chaque produit noté, choisissez une note et écrivez au moins 10 caractères.",
    "aucun": "Notez au moins un produit.",
    "sansPrenom": "Indiquez un prénom ou un pseudonyme.",
    "sansAccord": "Cochez la case d'accord pour envoyer votre avis.",
    "merci": "Merci, votre avis est bien reçu. Il sera relu avant d'être publié.",
    "echec": "L'envoi a échoué. Réessayez dans un instant.",
    "deja": "Merci, vous avez déjà donné votre avis sur cette commande.",
    "lien": "Ce lien n'est pas valide. Utilisez celui reçu par e-mail."
   },
   "en": {
    "indispo": "Reviews are temporarily unavailable.",
    "vide": "No reviews published yet. After a purchase, each customer receives a personal link to leave theirs.",
    "intro": "Rate the products of your choice. We are interested in your review, whether positive or negative.",
    "sur": "{n} out of 5",
    "votre": "Your review",
    "prenom": "First name or pseudonym (shown with the review)",
    "accord": "I agree to this review being published on the website. It reflects my own experience.",
    "envoyer": "SEND MY REVIEW",
    "incomplet": "For each product you rate, choose a rating and write at least 10 characters.",
    "aucun": "Rate at least one product.",
    "sansPrenom": "Enter a first name or pseudonym.",
    "sansAccord": "Tick the agreement box to send your review.",
    "merci": "Thank you, we have received your review. It will be read before being published.",
    "echec": "Sending failed. Please try again in a moment.",
    "deja": "Thank you, you have already reviewed this order.",
    "lien": "This link is not valid. Please use the one you received by email."
   },
   "de": {
    "indispo": "Die Bewertungen sind vorübergehend nicht verfügbar.",
    "vide": "Noch keine Bewertungen veröffentlicht. Nach einem Kauf erhält jeder Kunde einen persönlichen Link für seine Bewertung.",
    "intro": "Bewerten Sie die Produkte Ihrer Wahl. Ihre Meinung interessiert uns, ob positiv oder negativ.",
    "sur": "{n} von 5",
    "votre": "Ihre Bewertung",
    "prenom": "Vorname oder Pseudonym (wird mit der Bewertung angezeigt)",
    "accord": "Ich bin mit der Veröffentlichung dieser Bewertung auf der Website einverstanden. Sie gibt meine eigene Erfahrung wieder.",
    "envoyer": "BEWERTUNG SENDEN",
    "incomplet": "Wählen Sie für jedes bewertete Produkt eine Note und schreiben Sie mindestens 10 Zeichen.",
    "aucun": "Bewerten Sie mindestens ein Produkt.",
    "sansPrenom": "Geben Sie einen Vornamen oder ein Pseudonym an.",
    "sansAccord": "Bestätigen Sie Ihr Einverständnis, um die Bewertung zu senden.",
    "merci": "Vielen Dank, Ihre Bewertung ist eingegangen. Sie wird vor der Veröffentlichung geprüft.",
    "echec": "Das Senden ist fehlgeschlagen. Bitte versuchen Sie es gleich noch einmal.",
    "deja": "Vielen Dank, Sie haben diese Bestellung bereits bewertet.",
    "lien": "Dieser Link ist ungültig. Bitte verwenden Sie den Link aus Ihrer E-Mail."
   },
   "es": {
    "indispo": "Las opiniones no están disponibles en este momento.",
    "vide": "Aún no hay opiniones publicadas. Después de una compra, cada cliente recibe un enlace personal para dar la suya.",
    "intro": "Puntúe los productos que desee. Su opinión nos interesa, sea positiva o negativa.",
    "sur": "{n} de 5",
    "votre": "Su opinión",
    "prenom": "Nombre o seudónimo (se muestra con la opinión)",
    "accord": "Acepto que esta opinión se publique en el sitio. Refleja mi propia experiencia.",
    "envoyer": "ENVIAR MI OPINIÓN",
    "incomplet": "Para cada producto valorado, elija una puntuación y escriba al menos 10 caracteres.",
    "aucun": "Puntúe al menos un producto.",
    "sansPrenom": "Indique un nombre o un seudónimo.",
    "sansAccord": "Marque la casilla de aceptación para enviar su opinión.",
    "merci": "Gracias, hemos recibido su opinión. Se revisará antes de publicarse.",
    "echec": "El envío ha fallado. Inténtelo de nuevo en un momento.",
    "deja": "Gracias, ya ha dado su opinión sobre este pedido.",
    "lien": "Este enlace no es válido. Utilice el que recibió por correo electrónico."
   },
   "it": {
    "indispo": "Le recensioni non sono al momento disponibili.",
    "vide": "Nessuna recensione pubblicata per ora. Dopo un acquisto, ogni cliente riceve un link personale per lasciare la propria.",
    "intro": "Valuta i prodotti che preferisci. La tua opinione ci interessa, positiva o negativa che sia.",
    "sur": "{n} su 5",
    "votre": "La tua recensione",
    "prenom": "Nome o pseudonimo (mostrato con la recensione)",
    "accord": "Accetto che questa recensione sia pubblicata sul sito. Riflette la mia esperienza personale.",
    "envoyer": "INVIA LA MIA RECENSIONE",
    "incomplet": "Per ogni prodotto valutato, scegli un voto e scrivi almeno 10 caratteri.",
    "aucun": "Valuta almeno un prodotto.",
    "sansPrenom": "Indica un nome o uno pseudonimo.",
    "sansAccord": "Spunta la casella di consenso per inviare la recensione.",
    "merci": "Grazie, abbiamo ricevuto la tua recensione. Sarà riletta prima della pubblicazione.",
    "echec": "Invio non riuscito. Riprova tra un momento.",
    "deja": "Grazie, hai già recensito questo ordine.",
    "lien": "Questo link non è valido. Usa quello ricevuto via email."
   },
   "pt": {
    "indispo": "As avaliações estão temporariamente indisponíveis.",
    "vide": "Ainda não há avaliações publicadas. Após uma compra, cada cliente recebe uma ligação pessoal para deixar a sua.",
    "intro": "Avalie os produtos que desejar. A sua opinião interessa-nos, seja positiva ou negativa.",
    "sur": "{n} em 5",
    "votre": "A sua avaliação",
    "prenom": "Nome próprio ou pseudónimo (apresentado com a avaliação)",
    "accord": "Aceito que esta avaliação seja publicada no site. Reflete a minha própria experiência.",
    "envoyer": "ENVIAR A MINHA AVALIAÇÃO",
    "incomplet": "Para cada produto avaliado, escolha uma classificação e escreva pelo menos 10 caracteres.",
    "aucun": "Avalie pelo menos um produto.",
    "sansPrenom": "Indique um nome próprio ou um pseudónimo.",
    "sansAccord": "Assinale a caixa de aceitação para enviar a sua avaliação.",
    "merci": "Obrigado, recebemos a sua avaliação. Será lida antes de ser publicada.",
    "echec": "O envio falhou. Tente novamente dentro de momentos.",
    "deja": "Obrigado, já avaliou esta encomenda.",
    "lien": "Esta ligação não é válida. Utilize a que recebeu por email."
   }
  };
  var L = window.LJEAvis.langue, T = TEXTES[L];
  var zone, cle;
  function appeler(donnees) {
    return fetch("/api/avis", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(donnees) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.code === "lien" ? T.lien : T.echec); return j; }); });
  }
  function message(texte) {
    zone.textContent = "";
    zone.appendChild(window.LJEAvis.el("p", "", texte));
  }
  function lire() {
    fetch("/api/avis?lang=" + L).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      if (!d.total) return message(T.vide);
      zone.textContent = "";
      zone.appendChild(window.LJEAvis.el("p", "avis-moyenne", window.LJEAvis.moyenneTexte(d)));
      zone.appendChild(window.LJEAvis.liste(d, true));
    }).catch(function () { message(T.indispo); });
  }
  function formulaire(produits) {
    var el = window.LJEAvis.el;
    var f = el("form");
    f.noValidate = true;
    f.appendChild(el("p", "", T.intro));
    produits.forEach(function (p, i) {
      var c = el("fieldset");
      c.dataset.fiche = p.fiche;
      c.appendChild(el("legend", "", p.nom));
      var notes = el("div", "avis-notes");
      for (var n = 5; n >= 1; n--) {
        var radio = el("input");
        radio.type = "radio"; radio.name = "note-" + i; radio.value = n; radio.id = "note-" + i + "-" + n;
        var l = el("label", "", "★");
        l.htmlFor = radio.id; l.title = T.sur.replace("{n}", n); l.setAttribute("aria-label", l.title);
        notes.appendChild(radio); notes.appendChild(l);
      }
      c.appendChild(notes);
      var lt = el("label", "", T.votre);
      var t = el("textarea");
      t.rows = 4; t.maxLength = 1500;
      lt.appendChild(t); c.appendChild(lt); f.appendChild(c);
    });
    var lp = el("label", "", T.prenom);
    var prenom = el("input");
    prenom.type = "text"; prenom.maxLength = 30; prenom.autocomplete = "off";
    lp.appendChild(prenom); f.appendChild(lp);
    var la = el("label", "avis-accord");
    var accord = el("input");
    accord.type = "checkbox";
    la.appendChild(accord);
    la.appendChild(el("span", "", T.accord));
    f.appendChild(la);
    var erreur = el("p");
    erreur.setAttribute("role", "alert");
    f.appendChild(erreur);
    var b = el("button", "avis-envoi", T.envoyer);
    f.appendChild(b);
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var avis = [], incomplet = false;
      f.querySelectorAll("fieldset").forEach(function (c) {
        var r = c.querySelector("input:checked"), t = c.querySelector("textarea").value.trim();
        if (!r && !t) return;
        if (!r || t.length < 10) incomplet = true;
        else avis.push({ fiche: c.dataset.fiche, note: Number(r.value), texte: t });
      });
      erreur.textContent = incomplet ? T.incomplet
        : !avis.length ? T.aucun
        : !prenom.value.trim() ? T.sansPrenom
        : !accord.checked ? T.sansAccord : "";
      if (erreur.textContent) return;
      b.disabled = true;
      appeler({ action: "deposer", lang: L, s: cle.s, t: cle.t, prenom: prenom.value, accord: true, avis: avis }).then(function () {
        message(T.merci);
        zone.scrollIntoView({ block: "center" });
      }).catch(function (e) { b.disabled = false; erreur.textContent = e.message; });
    });
    zone.textContent = "";
    zone.appendChild(f);
  }
  function demarrer() {
    zone = document.getElementById("avis-zone");
    window.LJEAvis.style();
    var s = document.createElement("style");
    s.textContent = CSS;
    document.head.appendChild(s);
    var h = new URLSearchParams(location.hash.slice(1));
    if (!h.get("s")) return lire();
    /* Changer de langue garde le lien personnel. */
    document.querySelectorAll('a[href$="/avis-clients"], link[rel="alternate"]').forEach(function (a) { a.setAttribute("href", a.getAttribute("href") + location.hash); });
    cle = { s: h.get("s"), t: h.get("t") };
    appeler({ action: "commande", lang: L, s: cle.s, t: cle.t }).then(function (d) {
      if (d.produits.length) formulaire(d.produits);
      else message(T.deja);
    }).catch(function (e) { message(e.message); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
