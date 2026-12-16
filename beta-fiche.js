// La fiche bêta de La Donne : tout ce qui est propre à La Donne dans l'enveloppe bêta commune (enveloppe.letabli.ai, dépôt letabli-enveloppe).
// Chargée seulement par le serveur du bêta (worker-beta.js), jamais par app.ladonne.ai.
// Le programme (concept de Mireille, bénéfices, missions, questions) : beta-programme.js. Pas de visite guidée (la Pratique) : les missions se font dans la gang fournie.
window.BETA_FICHE = {
  // Identité
  app: "la-donne", nom: "La Donne", tu: true,
  guide: { nom: "Mireille", portrait: "img/mireille.webp" },
  couleurs: { principale: "#89111E", fond: "#FAF3E6", guide: "#38010B", action: "#C4511B", titre: "Rubik,system-ui,sans-serif" },
  // Au téléphone, la pastille BÊTA cachait le nom de l'app dans l'en-tête : elle va en bas à gauche, au-dessus des onglets (comme Le Fanion)
  css: "@media(max-width:699px){#eb-pastille{top:auto!important;bottom:calc(74px + env(safe-area-inset-bottom))!important;left:10px!important;padding:6px 12px!important;font-size:13px!important}}",
  exemples: ["Marc", "Luc", "Julie", "Simon", "Chantal", "Denis", "Sylvie"],
  // Adresses (worker-beta.js répète la base d'essai). La vraie app est fermée jusqu'à la fin du bêta : pas de sortie vers elle.
  adresse: "beta.ladonne.ai", vraie: "", base: "yeunemayvjikivhykzjg",
  // Envois à simuler, en plus de ceux que l'enveloppe connaît (les textos sms: et navigator.share le sont déjà) :
  // la fiche préparée par l'IA n'existe pas sur la base d'essai.
  envois: [/\/functions\/v1\/fiche-jeu\b/],
  // L'avis est proposé après le premier pointage
  premierGeste: '[data-act="ajout-manche"]',
  // Le monde d'essai (fonctions de la base d'essai seulement) : la gang de la personne, des amis fictifs et une soirée déjà proposée
  monde: {
    async accueillir(E, session) {
      const d = await E.rpc("beta_accueillir", { p_prenom: session.nom || "" });
      return !!(d && d.nouveau);
    },
    recommencer: (E) => E.rpc("beta_recommencer"),
    // Le départ après les missions : une app vide, comme un nouvel utilisateur (Francois, 13 décembre 2026). La base d'essai efface
    // la gang fournie (beta_vider) ; l'appareil oublie les parties du carnet.
    async vierge(E) {
      const r = await E.rpc("beta_vider"); if (!(r && r.ok)) return false;
      try { localStorage.removeItem("donne.parties"); Object.keys(localStorage).filter((k) => /^rj-/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* rien */ }
      return true;
    },
  },
  // L'app prête ses outils (S, lesParties) : le programme vérifie les missions avec eux. Pas d'écran à prendre en charge.
  prise(app, params, E) { E.outils = app; return false; },
  choix: async () => ({ note: "La gang, les amis et la soirée sont fictifs." }),
};
