// La fiche bêta de La Donne : tout ce qui est propre à La Donne dans l'enveloppe bêta commune (enveloppe-beta/, source unique : dépôt le-fanion).
// Chargée seulement par le serveur du bêta (worker-beta.js), jamais par app.ladonne.ai.
// Pas encore de visite guidée ni de programme (missions) : l'app telle qu'elle est, la porte, le filet, la pastille et l'avis (plan du PM, 14 décembre 2026).
window.BETA_FICHE = {
  // Identité
  app: "la-donne", nom: "La Donne", tu: true,
  guide: { nom: "Mireille", portrait: "img/mireille.webp" },
  couleurs: { principale: "#89111E", fond: "#FAF3E6", guide: "#38010B", action: "#C4511B", titre: "Rubik,system-ui,sans-serif" },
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
  },
  choix: async () => ({ note: "La gang, les amis et la soirée sont fictifs." }),
};
