// Modèle Word à balises, nettoyage du texte, PDF signé conservé, nouvelle version et dictée vocale
CHAMPS.civilite = "Civilité";
CHAMPS.nom_usage = "Nom d'usage";
const PRATICIEN = { praticien_titre: "titre", praticien_prenom: "prenom", praticien_nom: "nom", specialite: "specialite", etablissement: "etablissement", adeli: "adeli", rpps: "rpps" };
const balisesConnues = () => ["patient_prenom", "patient_nom", "date_naissance", "praticien", ...Object.keys(PRATICIEN), ...Object.keys(CHAMPS)];
const BALISE = /\{\{\s*([^{}\n]*?)\s*\}\}/g;

// Caractères invisibles (largeur nulle, marques de contrôle) insérés par la dictée ou le collage
const SAUTS = new RegExp("\r\n|[\r\v\f" + String.fromCharCode(8232, 8233) + "]", "g");
const INVISIBLES = new RegExp("(?![\\n\\t])[\\p{Cc}\\p{Cf}\\p{Co}\\p{Cs}" + String.fromCharCode(65534, 65535) + "]", "gu");
const nettoyer = (t) => t.replace(SAUTS, "\n").replace(INVISIBLES, "");
for (const champ of [$("titre"), $("contenu")]) {
  champ.addEventListener("input", () => {
    const propre = nettoyer(champ.value);
    if (propre === champ.value) return;
    const place = Math.max(0, champ.selectionStart - (champ.value.length - propre.length));
    champ.value = propre;
    champ.setSelectionRange(place, place);
  });
}

function balisesEnErreur(texte) {
  const connues = balisesConnues();
  const erreurs = [...texte.matchAll(BALISE)].filter((m) => !connues.includes(m[1])).map((m) => m[0]);
  const reste = texte.replace(BALISE, "");
  if (reste.includes("{{") || reste.includes("}}")) erreurs.push("accolades {{ ou }} mal fermées");
  return [...new Set(erreurs)];
}

// Création : on refuse un modèle aux balises inconnues, puis on remplit les informations du praticien
const creerSimple = $("nouveau").onsubmit;
$("nouveau").onsubmit = (e) => {
  e.preventDefault();
  const m = modeles.find((x) => x.id == $("modele").value), pr = praticiens.find((x) => x.id == $("praticien").value);
  const erreurs = balisesEnErreur(m.contenu);
  if (erreurs.length) return dire("Document non créé. Balises à corriger : " + erreurs.join(", "));
  const original = m.contenu;
  m.contenu = original.replace(BALISE, (tout, k) => (PRATICIEN[k] ? pr[PRATICIEN[k]] || "" : "{{" + k + "}}"));
  const suite = creerSimple(e);
  m.contenu = original;
  return suite;
};

// Lecture d'un fichier Word (.docx = archive zip) sans bibliothèque supplémentaire
async function lireDocx(fichier) {
  const octets = new Uint8Array(await fichier.arrayBuffer()), vue = new DataView(octets.buffer);
  let fin = octets.length - 22;
  while (fin >= 0 && vue.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error("zip");
  let p = vue.getUint32(fin + 16, true);
  const parties = {};
  for (let i = 0; i < vue.getUint16(fin + 10, true); i++) {
    const methode = vue.getUint16(p + 10, true), taille = vue.getUint32(p + 20, true), reelle = vue.getUint32(p + 24, true);
    const longueurNom = vue.getUint16(p + 28, true), local = vue.getUint32(p + 42, true);
    const nom = new TextDecoder().decode(octets.subarray(p + 46, p + 46 + longueurNom));
    p += 46 + longueurNom + vue.getUint16(p + 30, true) + vue.getUint16(p + 32, true);
    if (!/^word\/(document|header\d*|footer\d*)\.xml$/.test(nom)) continue;
    if (reelle > 5000000) throw new Error("trop gros");
    const debut = local + 30 + vue.getUint16(local + 26, true) + vue.getUint16(local + 28, true);
    let flux = new Blob([octets.subarray(debut, debut + taille)]).stream();
    if (methode === 8) flux = flux.pipeThrough(new DecompressionStream("deflate-raw"));
    parties[nom] = await new Response(flux).text();
  }
  if (!parties["word/document.xml"]) throw new Error("pas un document Word");
  const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main", lignes = [];
  const noms = Object.keys(parties).sort();
  for (const nom of [...noms.filter((n) => n.includes("header")), "word/document.xml", ...noms.filter((n) => n.includes("footer"))]) {
    const xml = new DOMParser().parseFromString(parties[nom], "application/xml");
    for (const par of xml.getElementsByTagNameNS(W, "p")) {
      // une zone de texte Word est écrite en double dans le fichier : on ignore la copie de secours
      let parent = par.parentNode;
      while (parent && parent.localName !== "Fallback") parent = parent.parentNode;
      if (parent) continue;
      const paragraphe = (e) => { let a = e.parentNode; while (a && !(a.localName === "p" && a.namespaceURI === W)) a = a.parentNode; return a; };
      const ligne = [...par.getElementsByTagNameNS(W, "*")].filter((e) => e.parentNode.localName === "r" && paragraphe(e) === par)
        .map((e) => (e.localName === "t" ? e.textContent : e.localName === "tab" ? "\t" : e.localName === "br" ? "\n" : "")).join("");
      if (ligne || nom === "word/document.xml") lignes.push(ligne);
    }
  }
  return nettoyer(lignes.join("\n")).trim().replace(BALISE, (tout, k) => "{{" + k + "}}");
}

const importation = creer("div", { id: "importation" }, [creer("h2", { textContent: "Importer un modèle Word" }),
  creer("div", { className: "ligne" }, [
    etiquette("Fichier .docx", creer("input", { type: "file", id: "fichier-modele", accept: ".docx" })),
    etiquette("Type", liste("type-modele", [["compte_rendu", "Compte rendu"], ["ordonnance", "Ordonnance"], ["courrier", "Courrier"]])),
    etiquette("Nom du modèle", creer("input", { id: "nom-import", maxLength: 120 })),
    creer("button", { type: "button", id: "importer", textContent: "Importer" })]),
  creer("p", {}, [creer("button", { type: "button", className: "secondaire", id: "exemple-modele", textContent: "Télécharger un modèle Word d'exemple" })]),
  creer("details", {}, [creer("summary", { textContent: "Balises reconnues" }), creer("p", { textContent: balisesConnues().map((b) => "{{" + b + "}}").join("  ") })])]);
$("nouveau").after(importation);

$("importer").onclick = async () => {
  const fichier = $("fichier-modele").files[0];
  if (!fichier || !fichier.name.toLowerCase().endsWith(".docx")) return dire("Choisissez un fichier Word (.docx).");
  if (fichier.size > 1000000) return dire("Fichier trop volumineux (1 Mo maximum).");
  let contenu;
  try { contenu = await lireDocx(fichier); } catch (e) { return dire("Ce fichier Word est illisible."); }
  const erreurs = balisesEnErreur(contenu);
  if (erreurs.length) return dire("Modèle refusé. Balises à corriger : " + erreurs.join(", "));
  if (!contenu || contenu.length > 20000) return dire("Ce modèle est vide ou trop long.");
  const nom = (nettoyer($("nom-import").value).trim() || fichier.name.slice(0, -5)).slice(0, 120);
  await lire(db.from("modeles").insert({ type: $("type-modele").value, titre: nom, contenu }));
  modeles = await lire(db.from("modeles").select("*").order("titre"));
  options($("modele"), modeles.map((m) => [m.id, m.titre]));
  $("fichier-modele").value = ""; $("nom-import").value = "";
  dire("Modèle « " + nom + " » importé : il est dans la liste des modèles.");
};
$("exemple-modele").onclick = async () => {
  const { Document, Paragraph, Packer } = window.docx;
  const lignes = ["ORDONNANCE (modèle d'exemple, données fictives)", "{{praticien_titre}} {{praticien_prenom}} {{praticien_nom}}", "{{specialite}} - {{etablissement}}", "ADELI : {{adeli}} - RPPS : {{rpps}}", "",
    "Patient : {{civilite}} {{patient_prenom}} {{patient_nom}} (nom d'usage : {{nom_usage}})", "Date de naissance : {{date_naissance}}", "", "Prescription :", ""];
  const a = creer("a", { href: URL.createObjectURL(await Packer.toBlob(new Document({ sections: [{ children: lignes.map((l) => new Paragraph(l)) }] }))), download: "modele_exemple.docx" });
  a.click();
};

// Le PDF est fabriqué et enregistré au moment de la signature, puis rendu tel quel
const fabriquer = $("pdf").onclick;
function pdfCourant() {
  const envoi = telecharger;
  let blob = null;
  telecharger = (b) => { blob = b; };
  try { fabriquer(); } finally { telecharger = envoi; }
  return blob;
}
const enDonnees = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
$("pdf").onclick = () => {
  if (!doc.signe_le || !doc.pdf) return fabriquer();
  telecharger(new Blob([Uint8Array.from(atob(doc.pdf.split(",")[1]), (c) => c.charCodeAt(0))], { type: "application/pdf" }), "pdf");
};
$("signer").onclick = async () => {
  if (!trace) return dire("Dessinez d'abord la signature.");
  if (!confirm("Signer ce document ? Il ne pourra plus être modifié ni supprimé.")) return;
  arreterDictee();
  const signature = toile.toDataURL("image/png"), valeurs = aEnregistrer();
  let blob;
  Object.assign(doc, { signature, signe_le: new Date().toISOString() });
  try { blob = pdfCourant(); } finally { Object.assign(doc, { signature: null, signe_le: null }); }
  Object.assign(valeurs, { signature, pdf: await enDonnees(blob) });
  const d = await lire(db.from("documents").update(valeurs).eq("id", doc.id).select().single());
  Object.assign(doc, d); ouvrirDocument(doc); dire("Document signé et verrouillé. Le PDF est enregistré.");
};

$("signature-posee").append(creer("p", { textContent: "Ce document est verrouillé. Pour le corriger, créez une nouvelle version : celle-ci reste inchangée." }),
  creer("button", { type: "button", id: "nouvelle-version", textContent: "Créer une nouvelle version" }));
$("nouvelle-version").onclick = async () => {
  const suivantes = await lire(db.from("documents").select("*").eq("remplace", doc.id).eq("supprime", false));
  if (suivantes.length) { ouvrirDocument(suivantes[0]); return dire("Une nouvelle version existe déjà : la voici."); }
  const version = (doc.version || 1) + 1;
  const titre = doc.titre.replace(/ \(version \d+\)$/, "") + " (version " + version + ")";
  const d = await lire(db.from("documents").insert({ patient_id: doc.patient_id, sejour_id: doc.sejour_id, praticien_id: doc.praticien_id, type: doc.type, titre, contenu: doc.contenu, style: doc.style, version, remplace: doc.id }).select().single());
  ouvrirDocument(d); dire("Nouvelle version créée. L'ancienne reste signée et inchangée.");
};

// Dictée vocale ; « virgule », « à la ligne »… deviennent de la ponctuation
const MOTS = [["point à la ligne", ".\n"], ["à la ligne", "\n"], ["nouvelle ligne", "\n"], ["point virgule", " ;"], ["deux points", " :"], ["point d'interrogation", " ?"], ["point final", "."], ["virgule", ","]];
const ponctuer = (t) => MOTS.reduce((r, [mot, signe]) => r.replace(new RegExp("(^|\\s)" + mot + "(?=\\s|$|[.,])", "gi"), signe), t).replace(/\n[ \t]+/g, "\n");
const Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
const AVIS = " La voix est traitée par le service du navigateur : dictez uniquement des données inventées.";
const boutonDicter = creer("button", { type: "button", className: "secondaire", id: "dicter", textContent: "Dicter", disabled: !Reco });
const etatDictee = creer("span", { id: "etat-dictee", textContent: Reco ? AVIS : " Dictée indisponible ici : utilisez Chrome ou Edge." });
const barreDictee = creer("p", {}, [boutonDicter, etatDictee]);
etiquetteTexte.before(barreDictee);
let reco = null;
function arreterDictee(message) {
  const r = reco;
  reco = null;
  if (r) r.stop();
  boutonDicter.textContent = "Dicter";
  if (Reco) etatDictee.textContent = message || AVIS;
}
boutonDicter.onclick = () => {
  if (reco) return arreterDictee();
  reco = new Reco();
  reco.lang = "fr-FR"; reco.continuous = true;
  reco.onresult = (e) => {
    const zone = $("contenu");
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (!e.results[i].isFinal || zone.readOnly) continue;
      let texte = ponctuer(e.results[i][0].transcript.trim());
      const avant = zone.value.slice(0, zone.selectionStart);
      if (avant && !/\s$/.test(avant) && !/^[\n.,]/.test(texte)) texte = " " + texte;
      zone.setRangeText(texte, zone.selectionStart, zone.selectionEnd, "end");
      zone.dispatchEvent(new Event("input", { bubbles: true }));
    }
  };
  reco.onerror = (e) => { if (e.error !== "no-speech") arreterDictee(e.error === "not-allowed" ? " Autorisez le micro dans le navigateur." : " La dictée s'est arrêtée (" + e.error + ")."); };
  reco.onend = () => { if (reco) reco.start(); };
  reco.start();
  boutonDicter.textContent = "Arrêter la dictée";
  etatDictee.textContent = " Parlez… Dites « virgule », « point final » ou « à la ligne ».";
};
const ouvrirDocumentForme = ouvrirDocument;
ouvrirDocument = function (d) {
  arreterDictee();
  ouvrirDocumentForme(d);
  barreDictee.hidden = Boolean(d.signe_le);
};
const ecranSimple = ecran;
ecran = function (nom) {
  if (nom !== "edition") arreterDictee();
  ecranSimple(nom);
};
