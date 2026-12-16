// Réglages publics de La Donne (app.ladonne.ai).
// Projet Supabase « Le Tapis ». La clé publique peut être dans le code : la sécurité vient des règles de la base.
// Le bêta (beta.ladonne.ai, testeurs seulement) a sa propre base d'essai, « La Donne bêta » : rien ne touche aux vrais joueurs.
const BETA_DONNE = location.hostname === "beta.ladonne.ai";
window.APP_CONFIG = {
  supabaseUrl: BETA_DONNE ? "https://yeunemayvjikivhykzjg.supabase.co" : "https://uwfnwnreohdyaxainvna.supabase.co",
  supabaseKey: BETA_DONNE ? "sb_publishable_Gk77hAsvnK28ni9A_CFvEg_vQNFZ8Uv" : "sb_publishable_6vB1xZMv3s2E8m9-lBkuTg_CmUkXK-o",
  // Compte HoldingAI (compte.letabli.ai) : client OAuth de La Donne dans le projet Supabase « HoldingAI Compte »
  HOLDINGAI: {
    clientId: "4975cad2-7ada-4ecc-982a-cbbcd2ee4a3f",
    app: "la-donne",
    // Le bêta revient sur sa propre adresse après la connexion
    retour: BETA_DONNE ? "https://beta.ladonne.ai/" : "https://app.ladonne.ai/"
  }
};
