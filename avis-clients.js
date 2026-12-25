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
  var zone, cle;
  function appeler(donnees) {
    return fetch("/api/avis", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(donnees) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error); return j; }); });
  }
  function message(texte) {
    zone.textContent = "";
    zone.appendChild(window.LJEAvis.el("p", "", texte));
  }
  function lire() {
    fetch("/api/avis").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      if (!d.total) return message("Aucun avis publié pour le moment. Après un achat, chaque client reçoit un lien personnel pour donner le sien.");
      zone.textContent = "";
      zone.appendChild(window.LJEAvis.el("p", "avis-moyenne", window.LJEAvis.moyenneTexte(d)));
      zone.appendChild(window.LJEAvis.liste(d, true));
    }).catch(function () { message("Les avis sont momentanément indisponibles."); });
  }
  function formulaire(produits) {
    var el = window.LJEAvis.el;
    var f = el("form");
    f.noValidate = true;
    f.appendChild(el("p", "", "Notez les produits de votre choix. Votre avis nous intéresse, qu'il soit positif ou négatif."));
    produits.forEach(function (p, i) {
      var c = el("fieldset");
      c.dataset.fiche = p.fiche;
      c.appendChild(el("legend", "", p.nom));
      var notes = el("div", "avis-notes");
      for (var n = 5; n >= 1; n--) {
        var radio = el("input");
        radio.type = "radio"; radio.name = "note-" + i; radio.value = n; radio.id = "note-" + i + "-" + n;
        var l = el("label", "", "★");
        l.htmlFor = radio.id; l.title = n + " sur 5"; l.setAttribute("aria-label", n + " sur 5");
        notes.appendChild(radio); notes.appendChild(l);
      }
      c.appendChild(notes);
      var lt = el("label", "", "Votre avis");
      var t = el("textarea");
      t.rows = 4; t.maxLength = 1500;
      lt.appendChild(t); c.appendChild(lt); f.appendChild(c);
    });
    var lp = el("label", "", "Prénom ou pseudonyme (affiché avec l'avis)");
    var prenom = el("input");
    prenom.type = "text"; prenom.maxLength = 30; prenom.autocomplete = "off";
    lp.appendChild(prenom); f.appendChild(lp);
    var la = el("label", "avis-accord");
    var accord = el("input");
    accord.type = "checkbox";
    la.appendChild(accord);
    la.appendChild(el("span", "", "J'accepte que cet avis soit publié sur le site. Il reflète ma propre expérience."));
    f.appendChild(la);
    var erreur = el("p");
    erreur.setAttribute("role", "alert");
    f.appendChild(erreur);
    var b = el("button", "avis-envoi", "ENVOYER MON AVIS");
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
      erreur.textContent = incomplet ? "Pour chaque produit noté, choisissez une note et écrivez au moins 10 caractères."
        : !avis.length ? "Notez au moins un produit."
        : !prenom.value.trim() ? "Indiquez un prénom ou un pseudonyme."
        : !accord.checked ? "Cochez la case d'accord pour envoyer votre avis." : "";
      if (erreur.textContent) return;
      b.disabled = true;
      appeler({ action: "deposer", s: cle.s, t: cle.t, prenom: prenom.value, accord: true, avis: avis }).then(function () {
        message("Merci, votre avis est bien reçu. Il sera relu avant d'être publié.");
        zone.scrollIntoView({ block: "center" });
      }).catch(function (e) { b.disabled = false; erreur.textContent = e.message || "L'envoi a échoué. Réessayez."; });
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
    cle = { s: h.get("s"), t: h.get("t") };
    appeler({ action: "commande", s: cle.s, t: cle.t }).then(function (d) {
      if (d.produits.length) formulaire(d.produits);
      else message("Merci, vous avez déjà donné votre avis sur cette commande.");
    }).catch(function (e) { message(e.message || "Le formulaire est momentanément indisponible."); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
