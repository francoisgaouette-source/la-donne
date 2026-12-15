// Le programme bêta de La Donne (pilote du samedi 19 décembre 2026) : le concept dit par Mireille, les bénéfices, les 3 missions,
// les questions de sortie. Le déroulement commun (accueil, missions une à une, questions, départ dans une app vide) est dans
// l'enveloppe commune (enveloppe.letabli.ai, dépôt letabli-enveloppe). Chargé seulement par le serveur du bêta, jamais par app.ladonne.ai.
// Une mission est réussie seulement quand c'est vrai : la soirée relue dans la base d'essai, ou la partie dans le carnet de l'appareil
// (le carnet de points est gardé sur l'appareil, par conception). Jamais sur un simple clic.
// Le monde d'essai (supabase/beta) donne à chaque testeur sa gang fournie : 5 amis fictifs et une soirée proposée à deux dates
// (décision de Francois du 14 décembre 2026 : « Garde la gang faite »).
(function () {
  "use strict";
  const F = window.BETA_FICHE; if (!F) return;
  const A = (ctx) => ctx.app || {};
  // La soirée du monde d'essai, relue dans la base : la plus récente de mon groupe
  const soiree = (ctx) => ctx.une("soiree", async () => {
    const S = A(ctx).S; if (!S || !S.sb || !S.lien) return null;
    const r = await S.sb.from("soirees").select("id,data").eq("group_id", S.lien.group_id).order("created_at", { ascending: false }).limit(5);
    return (r.data || []).find((s) => !s.data.annulee) || null;
  });

  F.programme = {
    version: "pilote-1",
    trace: /^(localhost|127\.0\.0\.1)$/.test(location.hostname),
    // Un seul rôle : celui qui organise la soirée (pas de question)
    roles: { organisateur: "Organiser la soirée" },
    // Le concept, dit par Mireille, les bénéfices, les missions et les questions : textes approuvés par Francois le 14 décembre 2026 (« Oui, approuvés »)
    concept: [
      "Salut, moi c’est Mireille.",
      "La Donne, c’est ta soirée de jeux au complet : les règles en deux minutes, la gang invitée et les points sans papier.",
      "Tu proposes une soirée, ta gang répond au même endroit, et je forme les tables.",
      "Pendant la partie, tu inscris les points : je fais les additions et je tranche les chicanes.",
    ],
    video: {
      src: "",
      titre: "La Donne en une minute",
      titreResume: "La Donne en une minute",
      resume: [
        "<b>Les règles en deux minutes</b> : 27 jeux expliqués en animation, et « Mireille, tranche ça » pour les chicanes.",
        "<b>La soirée</b> : tu proposes des dates, ta gang répond au même endroit, tu choisis la date.",
        "<b>Les tables</b> : je répartis les « oui » selon le jeu.",
        "<b>Les points</b> : chaque table a son carnet, je fais les additions.",
        "<b>À toi d’essayer</b> : ta gang est fictive et rien ne part.",
      ],
      invitation: "Ta gang t’attend : 5 amis fictifs et une soirée déjà proposée. Rien ne part pour vrai.",
      apres: "À toi de jouer",
    },
    // L'animation d'accueil (au lieu d'une vidéo, Francois, 14 décembre 2026). Elle ne joue qu'une fois approuvée dans la console
    // (table animations du compte commun, ligne la-donne / accueil) ; sinon, la présentation en bulles. Aperçu : beta.ladonne.ai/?apercu=accueil
    animation: {
      cle: "accueil", titre: "La Donne en une minute",
      scenes: [
        { texte: "Salut, moi c’est Mireille.", image: "/img/mireille.webp", effet: "apparait", duree: 3000 },
        { texte: "La Donne, c’est ta soirée de jeux au complet : <b>les règles, la gang et les points</b>.", effet: "glisse", duree: 5000 },
        { texte: "Les règles de 27 jeux, en animation, en deux minutes. <b>Plus besoin du livret.</b>", effet: "glisse", duree: 5000 },
        { texte: "Tu proposes une soirée, et <b>toute la gang répond au même endroit</b>.", effet: "glisse", duree: 5000 },
        { texte: "Je forme les tables, puis chaque table compte ses points : <b>je fais les additions</b>.", effet: "zoom", duree: 5000 },
        { texte: "À toi d’essayer : ta gang est fictive et rien ne part.", image: "/img/mireille.webp", effet: "apparait", duree: 4000 },
      ],
    },
    benefices: [
      { titre: "Les règles sans le livret", texte: "27 jeux expliqués en animation, en deux minutes, et Mireille tranche les chicanes." },
      { titre: "Fini la chaîne de textos", texte: "Une soirée proposée, et toute la gang répond au même endroit." },
      { titre: "Les points sans calculatrice", texte: "Chaque table a son carnet : Mireille fait les additions et dit qui mène." },
    ],
    // Clés permises par beta_reponses (compte commun) : expliquer, aide, hesite, facilite, deception, pourquoi. Une autre clé est perdue.
    // « sourire » n'y est pas encore : la question du sourire passe sous « pourquoi » en attendant le oui de Francois.
    questions: [
      ["expliquer", "Comment expliquerais-tu La Donne à un ami ?"],
      ["pourquoi", "Qu’est-ce qui t’a fait sourire dans les 2 premières minutes ? (Rien, c’est une réponse aussi.)"],
      ["hesite", "Où as-tu hésité ou décidé d’arrêter ?"],
    ],
    missions: {
      organisateur: [
        { id: "date", titre: "Choisis la date de la soirée", premier: true,
          resultat: "La date de ta soirée de cartes est choisie, et toute la gang la voit.",
          indice: "Ouvre Soirées, puis « Soirée de cartes ». Regarde qui a dit oui à chaque date, puis touche « Choisir cette date ».",
          valeur: "meaningful_action", bravo: "La date est choisie : ta gang la voit. C’est ton premier succès !",
          async reussie(ctx) { const s = await soiree(ctx); return !!(s && s.data.fixee); } },
        { id: "tables", titre: "Forme les tables",
          resultat: "Les « oui » de la date choisie sont répartis en tables pour un jeu.",
          indice: "Dans ta soirée, section « Les tables » : choisis un jeu (la Dame de pique, par exemple), puis touche « Former les tables ».",
          valeur: "teams_saved", bravo: "Les tables sont formées.",
          async reussie(ctx) { const s = await soiree(ctx); return !!(s && s.data.tables && (s.data.tables.tables || []).length); } },
        { id: "points", titre: "Compte la première manche",
          resultat: "La partie de ta table est ouverte et sa première manche est inscrite.",
          indice: "Dans « Les tables », touche « Jouer » à ta table. Inscris les points de chacun, puis « Ajouter la manche ».",
          valeur: "meaningful_action", bravo: "Première manche comptée : je fais les additions pour la suite.",
          // Le carnet est gardé sur l'appareil : la partie de cette soirée, commencée pendant le parcours, avec au moins une manche
          async reussie(ctx) {
            const s = await soiree(ctx), l = A(ctx).lesParties ? A(ctx).lesParties() : [];
            return !!s && l.some((p) => p.soiree === s.id && (p.r || []).length > 0 && (p.cree || 0) >= ctx.debut - 120000);
          } },
      ],
    },
    // Où va le résumé des missions : en haut des écrans de l'app
    ancre() { return document.querySelector("#app .band .in"); },
    vue() { return location.hash.split("?")[0]; },
    allerAccueil() { location.hash = "soirees"; },
  };
})();
