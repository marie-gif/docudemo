// Alerte allergie, sauvegarde automatique, phrases, documents à signer, gestion des modèles, impression et historique
const nomTesteur = () => $("nom-testeur").value.trim().slice(0, 60);
const champNom = creer("input", { id: "nom-testeur", maxLength: 60, placeholder: "Votre prénom" });
champNom.value = sessionStorage.getItem("nom") || "";
champNom.oninput = () => sessionStorage.setItem("nom", champNom.value);
const bouton = (id, texte, classe) => creer("button", { type: "button", id, textContent: texte, className: classe === undefined ? "secondaire" : classe });
const menu = creer("nav", { id: "menu", className: "ligne", hidden: true }, [bouton("menu-patients", "Patients"), bouton("menu-signer", "À signer"), bouton("menu-gestion", "Modèles et phrases"), etiquette("Votre nom", champNom)]);
document.querySelector("header").append(menu);

// Chaque écriture porte le nom indiqué ; la base tient elle-même l'historique
const depuis = db.from.bind(db);
db.from = (table) => {
  const requete = depuis(table);
  if (table === "documents") {
    for (const methode of ["insert", "update"]) {
      const f = requete[methode].bind(requete);
      requete[methode] = (valeurs, ...reste) => f(Object.assign({}, valeurs, { par: nomTesteur() || "(nom non indiqué)" }), ...reste);
    }
  }
  return requete;
};

// 1. Alerte allergie : simple recherche de mots, pas une sécurité médicale
const FAMILLES = { penicilline: ["penicilline", "amoxicilline", "ampicilline", "augmentin", "clamoxyl"], latex: ["latex"] };
const simplifier = (t) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const alerte = creer("p", { id: "alerte-allergie", className: "alerte", hidden: true });
alerte.setAttribute("role", "alert");
etiquetteTexte.before(alerte);
function verifierAllergie() {
  const allergie = ((patient && patient.allergies) || "").replace(" (fictif)", ""), cle = simplifier(allergie);
  const texte = simplifier($("contenu").value).split("\n").filter((l) => !l.trim().startsWith("allergies :")).join("\n");
  const mot = cle && !cle.startsWith("aucune") ? (FAMILLES[cle] || [cle]).find((m) => texte.includes(m)) : null;
  alerte.hidden = !mot;
  alerte.textContent = mot ? "ATTENTION : le texte cite « " + mot + " » et ce patient est allergique (" + allergie + "). Vérifiez avant de signer." : "";
}
$("contenu").addEventListener("input", verifierAllergie);

// 2. Sauvegarde automatique, 1,5 seconde après la dernière modification
const etatAuto = creer("p", { id: "etat-auto" });
etatAuto.setAttribute("role", "status");
etiquetteTexte.after(etatAuto);
let minuteur = null, envoi = Promise.resolve();
function annuler() { clearTimeout(minuteur); minuteur = null; }
function sauver() {
  annuler();
  if (!doc || doc.signe_le || !$("titre").value.trim()) return;
  const cible = doc, valeurs = aEnregistrer();
  envoi = envoi.then(async () => {
    const { error } = await db.from("documents").update(valeurs).eq("id", cible.id);
    if (error) { etatAuto.textContent = "La sauvegarde automatique a échoué : cliquez sur Enregistrer."; return; }
    Object.assign(cible, valeurs);
    etatAuto.textContent = "Enregistré automatiquement à " + new Date().toLocaleTimeString("fr-FR");
    if (doc === cible) await montrerHistorique();
  });
}
const vider = () => { if (minuteur) sauver(); return envoi; };
$("editeur").addEventListener("input", (e) => {
  if (["nom-modele", "nom-phrase", "inserer", "phrases"].includes(e.target.id) || !doc || doc.signe_le) return;
  annuler();
  etatAuto.textContent = "Modification en cours…";
  minuteur = setTimeout(sauver, 1500);
});
inserer.addEventListener("change", () => $("contenu").dispatchEvent(new Event("input", { bubbles: true })));
window.addEventListener("beforeunload", (e) => { if (minuteur) e.preventDefault(); });
$("editeur").addEventListener("submit", annuler);
const supprimerSimple = $("supprimer").onclick;
$("supprimer").onclick = async () => { annuler(); await envoi; return supprimerSimple(); };
const signerSimple = $("signer").onclick;
$("signer").onclick = async () => {
  if (!nomTesteur()) return dire("Indiquez votre nom en haut de la page avant de signer.");
  annuler(); await envoi;
  return signerSimple();
};

// 3. Phrases toutes faites : un clic, ou dire « phrase » suivi de son nom
let phrases = [];
const choixPhrase = liste("phrases", []);
const blocPhrases = creer("div", { className: "ligne phrases" }, [choixPhrase, creer("input", { id: "nom-phrase", maxLength: 40, placeholder: "Nom de la phrase" }), bouton("garder-phrase", "Garder le texte sélectionné")]);
etiquetteTexte.before(blocPhrases);
async function chargerPhrases() {
  phrases = await lire(db.from("phrases").select("*").order("nom"));
  choixPhrase.replaceChildren(new Option("Choisir une phrase...", ""), ...phrases.map((p) => new Option(p.nom, p.id)));
}
function insererTexte(texte) {
  const t = $("contenu");
  t.setRangeText(texte + "\n", t.selectionStart, t.selectionEnd, "end");
  t.dispatchEvent(new Event("input", { bubbles: true }));
}
choixPhrase.onchange = () => {
  const p = phrases.find((x) => x.id == choixPhrase.value);
  if (p && !doc.signe_le) insererTexte(p.texte);
  choixPhrase.value = "";
};
$("garder-phrase").onclick = async () => {
  const t = $("contenu"), texte = t.value.slice(t.selectionStart, t.selectionEnd).trim(), nom = $("nom-phrase").value.trim();
  if (!nom || !texte) return dire("Sélectionnez du texte et donnez un nom à la phrase.");
  await lire(db.from("phrases").insert({ nom, texte: texte.slice(0, 2000) }));
  await chargerPhrases();
  $("nom-phrase").value = "";
  dire("Phrase enregistrée.");
};
$("nom-phrase").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); $("garder-phrase").click(); } };
const dicterSimple = boutonDicter.onclick;
boutonDicter.onclick = () => {
  dicterSimple();
  if (!reco) return;
  const ecrireDictee = reco.onresult;
  reco.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (!e.results[i].isFinal) continue;
      const m = simplifier(e.results[i][0].transcript.trim()).replace(/[.!?]$/, "").match(/^phrase\s+(.+)$/);
      const p = m && phrases.find((x) => simplifier(x.nom) === m[1].trim());
      if (p) insererTexte(p.texte); else ecrireDictee({ resultIndex: 0, results: [e.results[i]] });
    }
  };
};

// 4 et 5. Documents à signer, gestion des modèles et des phrases
const aSigner = creer("section", { id: "a-signer", hidden: true }, [creer("h1", { textContent: "À signer" }), creer("ul", { id: "attente", className: "cartes" })]);
const gestion = creer("section", { id: "gestion", hidden: true }, [creer("h1", { textContent: "Modèles et phrases" }),
  creer("p", { textContent: "Les trois modèles de départ sont protégés. Les documents déjà créés ne changent pas." }),
  creer("div", { id: "liste-modeles" }), creer("h2", { textContent: "Phrases toutes faites" }), creer("div", { id: "liste-phrases" })]);
document.querySelector("main").append(aSigner, gestion);
async function voirAttente() {
  await vider(); dire("");
  const docs = await lire(db.from("documents").select("id,patient_id,praticien_id,titre,cree_le").eq("supprime", false).is("signe_le", null).order("cree_le", { ascending: false }));
  $("attente").replaceChildren(intertitre(docs.length + " document(s)"), ...docs.map((d) => {
    const p = patients.find((x) => x.id === d.patient_id), pr = praticiens.find((x) => x.id === d.praticien_id);
    return carte([d.titre, p ? p.prenom + " " + p.nom : "?", "Dr " + (pr ? pr.nom : "?"), date(d.cree_le)], async () => {
      const complet = await lire(db.from("documents").select("*").eq("id", d.id).single());
      patient = p; ouvrirDocument(complet);
    });
  }));
  ecran("a-signer");
}
async function voirGestion() {
  await vider(); dire("");
  modeles = await lire(db.from("modeles").select("*").order("titre"));
  await chargerPhrases();
  $("liste-modeles").replaceChildren(...modeles.map((m) => {
    const champ = creer("input", { value: m.titre, maxLength: 120, readOnly: Boolean(m.protege) });
    const ligne = creer("div", { className: "ligne gerer" }, [etiquette(TYPES[m.type] || m.type, champ)]);
    if (!m.protege) {
      const renommer = bouton("", "Renommer"), supprimer = bouton("", "Supprimer", "danger");
      renommer.onclick = async () => {
        if (!champ.value.trim()) return dire("Donnez un nom au modèle.");
        await lire(db.from("modeles").update({ titre: champ.value.trim() }).eq("id", m.id));
        await voirGestion(); dire("Modèle renommé.");
      };
      supprimer.onclick = async () => {
        if (!confirm("Supprimer ce modèle ?")) return;
        await lire(db.from("modeles").delete().eq("id", m.id));
        await voirGestion(); dire("Modèle supprimé.");
      };
      ligne.append(renommer, supprimer);
    }
    return ligne;
  }));
  $("liste-phrases").replaceChildren(...phrases.map((p) => {
    const supprimer = bouton("", "Supprimer", "danger");
    supprimer.onclick = async () => {
      if (!confirm("Supprimer cette phrase ?")) return;
      await lire(db.from("phrases").delete().eq("id", p.id));
      await voirGestion(); dire("Phrase supprimée.");
    };
    return creer("div", { className: "ligne gerer" }, [creer("p", { textContent: p.nom + " : " + p.texte }), supprimer]);
  }));
  ecran("gestion");
}
$("menu-patients").onclick = async () => { await vider(); dire(""); ecran("liste"); };
$("menu-signer").onclick = voirAttente;
$("menu-gestion").onclick = voirGestion;

// 6. Impression du document tel qu'il est à l'écran
const boutonImprimer = bouton("imprimer", "Imprimer");
$("txt").after(boutonImprimer);
boutonImprimer.onclick = () => {
  const ancien = $("impression");
  if (ancien) ancien.remove();
  const s = lireStyle(), ecranTexte = $("contenu").style;
  const corps = creer("div", { className: "corps", textContent: $("contenu").value });
  for (const k of ["fontFamily", "fontSize", "color", "fontWeight", "fontStyle", "textDecoration", "textAlign", "lineHeight"]) corps.style[k] = ecranTexte[k];
  const titre = creer("h1", { textContent: $("titre").value });
  titre.style.color = s.couleur_titre;
  const feuille = creer("div", { id: "impression" }, [creer("p", { textContent: MENTION }), creer("p", { textContent: s.entete }), titre, corps]);
  if (doc.signe_le) feuille.append(creer("p", { textContent: mentionSignature() }), creer("img", { src: doc.signature, width: 250, height: 80 }));
  feuille.append(creer("p", { textContent: s.pied }), creer("div", { className: "filigrane-impression", textContent: s.filigrane }));
  feuille.style.backgroundColor = s.fond;
  feuille.style.border = s.cadre === "aucun" ? "0" : ecranTexte.border;
  document.body.append(feuille);
  window.print();
};

// 7. Historique du document
const historique = creer("div", {}, [creer("h2", { textContent: "Historique" }), creer("ul", { id: "historique" })]);
$("edition").append(historique);
async function montrerHistorique() {
  const cible = doc.id;
  const lignes = await lire(db.from("historique").select("*").eq("document_id", cible).order("quand"));
  if (doc.id !== cible) return;
  $("historique").replaceChildren(...(lignes.length ? lignes.map((h) => creer("li", { textContent: new Date(h.quand).toLocaleString("fr-FR") + " - " + h.action + " par " + h.qui })) : [creer("li", { textContent: "Aucune action enregistrée." })]));
}

const ouvrirDocumentDictee = ouvrirDocument;
ouvrirDocument = function (d) {
  vider();
  ouvrirDocumentDictee(d);
  etatAuto.textContent = "";
  blocPhrases.hidden = Boolean(d.signe_le);
  verifierAllergie();
  chargerPhrases();
  montrerHistorique();
};
const ouvrirPatientChamps = ouvrirPatient;
ouvrirPatient = async function (p) { await vider(); return ouvrirPatientChamps(p); };
const ecranDictee = ecran;
ecran = function (nom) {
  if (nom !== "edition") vider();
  ecranDictee(nom);
  menu.hidden = nom === "connexion";
  aSigner.hidden = nom !== "a-signer";
  gestion.hidden = nom !== "gestion";
};
$("editeur").addEventListener("submit", () => setTimeout(montrerHistorique, 800));
// Si la page était déjà affichée avant le chargement de ce fichier, montrer quand même le menu
menu.hidden = ["liste", "fiche", "edition"].every((id) => $(id).hidden);
