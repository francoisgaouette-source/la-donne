// Serveur du bêta de La Donne (beta.ladonne.ai) : l'app telle quelle, entourée de l'enveloppe bêta commune.
// enveloppe-beta/ n'est pas dans ce dépôt (source unique : dépôt le-fanion) : outils/deployer-beta.sh la recopie juste avant l'envoi.
import { serveurBeta } from "./enveloppe-beta/serveur.js";
export default serveurBeta({
  base: "yeunemayvjikivhykzjg",
  // supabase-js vient d'un CDN (balise script, pas une connexion) : aucune autre adresse permise
  adresses: [],
  fiches: ["/beta-fiche.js"],
});
