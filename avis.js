/* avis.js — affiche les avis clients vérifiés sur les fiches produit et /gel-lubrifiant.
   Tant qu'aucun avis n'est publié, rien ne s'affiche. */
(function () {
  "use strict";
  var CSS = ".avis-bloc{max-width:1050px;margin:50px auto;padding:0 20px;box-sizing:border-box}" +
    ".avis-bloc h2{font-family:'Cormorant Garamond',Georgia,serif;font-size:26px;margin:0 0 8px;text-align:center}" +
    ".avis-moyenne,.avis-regles{text-align:center;font-size:15px;margin:0 0 24px}" +
    ".avis-regles{font-size:13px;margin:20px 0 0}.avis-regles a{text-decoration:underline}" +
    ".avis-liste{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:16px;padding:0;margin:0;list-style:none}" +
    ".avis-carte{background:rgba(14,13,12,.84);border:1px solid rgba(201,169,97,.4);padding:20px;text-align:left;overflow-wrap:anywhere}" +
    ".avis-etoiles{letter-spacing:3px;font-size:18px}.avis-carte p{margin:8px 0;font-size:16px;line-height:1.6;white-space:pre-line}" +
    ".avis-carte .avis-infos{font-size:13px;opacity:.85}.avis-resume{display:inline-block;margin:0 0 18px;font-size:15px;text-decoration:none}";

  function el(tag, classe, texte) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    return e;
  }
  function etoiles(note) {
    var n = Math.round(note);
    var e = el("span", "avis-etoiles", "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n));
    e.setAttribute("role", "img");
    e.setAttribute("aria-label", String(note).replace(".", ",") + " sur 5");
    return e;
  }
  function date(iso) {
    return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  }
  function moyenneTexte(d) {
    return String(d.moyenne).replace(".", ",") + "/5 · " + d.total + " avis";
  }
  function liste(d, avecProduit) {
    var ul = el("ul", "avis-liste");
    d.avis.forEach(function (a) {
      var li = el("li", "avis-carte");
      li.appendChild(etoiles(a.note));
      if (avecProduit) li.appendChild(el("p", "avis-infos", a.produit));
      li.appendChild(el("p", "", a.texte));
      li.appendChild(el("p", "avis-infos", a.prenom + ", achat vérifié du " + date(a.dateAchat) + ". Avis du " + date(a.dateAvis) + "."));
      ul.appendChild(li);
    });
    return ul;
  }
  function style() {
    var s = el("style");
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  /* Complète les données structurées existantes, uniquement avec de vrais avis. */
  function donneesStructurees(d) {
    document.querySelectorAll('script[type="application/ld+json"]').forEach(function (s) {
      try {
        var j = JSON.parse(s.textContent);
        if (j["@type"] !== "Product" || j.aggregateRating) return;
        j.aggregateRating = { "@type": "AggregateRating", ratingValue: d.moyenne, reviewCount: d.total, bestRating: 5, worstRating: 1 };
        j.review = d.avis.slice(0, 10).map(function (a) {
          return { "@type": "Review", author: { "@type": "Person", name: a.prenom }, datePublished: a.dateAvis.slice(0, 10),
            reviewBody: a.texte, reviewRating: { "@type": "Rating", ratingValue: a.note, bestRating: 5, worstRating: 1 } };
        });
        s.textContent = JSON.stringify(j);
      } catch (e) { /* bloc illisible : on n'y touche pas */ }
    });
  }

  window.LJEAvis = { liste: liste, etoiles: etoiles, moyenneTexte: moyenneTexte, style: style, el: el };

  function demarrer() {
    var chemin = decodeURIComponent(location.pathname).replace(/^\//, "").replace(/\.html$/, "").normalize("NFC");
    if (chemin === "avis-clients") return;
    var gamme = chemin === "gel-lubrifiant";
    var question;
    if (gamme) {
      var prix = [];
      document.querySelectorAll("main [data-product-id]").forEach(function (b) {
        var id = b.getAttribute("data-product-id");
        if (prix.indexOf(id) < 0) prix.push(id);
      });
      question = "prix=" + encodeURIComponent(prix.join(","));
    } else {
      question = "fiche=" + encodeURIComponent(chemin);
    }
    fetch("/api/avis?" + question).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.total) return;
      style();
      var s = el("section", "avis-bloc");
      s.id = "avis";
      s.appendChild(el("h2", "", "Avis clients vérifiés"));
      var m = el("p", "avis-moyenne");
      m.appendChild(etoiles(d.moyenne));
      m.appendChild(document.createTextNode(" " + moyenneTexte(d)));
      s.appendChild(m);
      s.appendChild(liste(d, gamme));
      var regles = el("p", "avis-regles");
      var a = el("a", "", "Comment les avis sont vérifiés");
      a.href = "/avis-clients";
      regles.appendChild(a);
      s.appendChild(regles);
      if (gamme) {
        var faq = Array.prototype.filter.call(document.querySelectorAll("main > section"), function (x) {
          var h = x.querySelector("h2");
          return h && h.textContent === "Questions fréquentes";
        })[0];
        var main = document.querySelector("main");
        if (faq) faq.parentNode.insertBefore(s, faq); else main.appendChild(s);
        return;
      }
      var repere = document.querySelector(".related-products") || document.querySelector("footer");
      repere.parentNode.insertBefore(s, repere);
      var h1 = document.querySelector("h1");
      if (h1) {
        var lien = el("a", "avis-resume");
        lien.href = "#avis";
        lien.appendChild(etoiles(d.moyenne));
        lien.appendChild(document.createTextNode(" " + moyenneTexte(d)));
        h1.insertAdjacentElement("afterend", lien);
      }
      donneesStructurees(d);
    }).catch(function () { /* avis indisponibles : la fiche reste normale */ });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
