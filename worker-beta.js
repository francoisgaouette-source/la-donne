// Serveur du bêta de La Donne (beta.ladonne.ai) : l'app telle quelle, entourée de l'enveloppe bêta commune.
// L'enveloppe est servie par enveloppe.letabli.ai (dépôt letabli-enveloppe), jamais copiée ici. enveloppe-serveur.js est son petit
// serveur, copié tel quel (il ne change presque jamais) : il ajoute les fiches, puis l'enveloppe, à la page de l'app.
import { serveurBeta } from "./enveloppe-serveur.js";
export default serveurBeta({
  base: "yeunemayvjikivhykzjg",
  // supabase-js vient d'un CDN (balise script, pas une connexion) : aucune autre adresse permise
  adresses: [],
  fiches: ["/beta-fiche.js", "/beta-programme.js"],
});
