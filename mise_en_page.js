// Mise en forme, modèles et informations facultatives du patient (complète app.js)
const POLICES = { arial: ["Arial", "Arial, Helvetica, sans-serif", "helvetica"], times: ["Times New Roman", "'Times New Roman', Times, serif", "times"], courier: ["Courier New", "'Courier New', Courier, monospace", "courier"] };
const CHOIX = { police: Object.keys(POLICES), taille: ["12", "10", "11", "14", "16", "18", "24"], alignement: ["left", "center", "right"], interligne: ["1.5", "1.2", "2"], cadre: ["aucun", "fin", "epais"] };
const COULEURS = { couleur: "#1a1a1a", couleur_titre: "#1a1a1a", fond: "#ffffff" };
const COCHES = ["gras", "italique", "souligne"];
const LIBRES = { filigrane: 30, entete: 100, pied: 100 };
const CHAMPS = { sexe: "Sexe", adresse: "Adresse", ville: "Ville", telephone: "Téléphone", medecin_traitant: "Médecin traitant", groupe_sanguin: "Groupe sanguin", allergies: "Allergies", numero_dossier: "Numéro de dossier" };

// Ne garde que des valeurs connues, même si la base contient autre chose
function styleValide(s) {
  s = s || {};
  const r = {};
  for (const k in CHOIX) r[k] = CHOIX[k].includes(String(s[k])) ? String(s[k]) : CHOIX[k][0];
  for (const k in COULEURS) r[k] = /^#[0-9a-fA-F]{6}$/.test(s[k]) ? s[k] : COULEURS[k];
  for (const k of COCHES) r[k] = s[k] === true;
  for (const k in LIBRES) r[k] = String(s[k] || "").slice(0, LIBRES[k]);
  return r;
}

function creer(balise, proprietes, enfants) {
  const e = Object.assign(document.createElement(balise), proprietes || {});
  e.append(...(enfants || []));
  return e;
}
const etiquette = (texte, champ) => creer("label", {}, [texte, champ]);
const liste = (id, paires) => creer("select", { id }, paires.map(([v, t]) => new Option(t, v)));
const coche = (id, texte) => creer("label", { className: "coche" }, [creer("input", { type: "checkbox", id }), texte]);

const forme = creer("fieldset", { id: "forme" }, [creer("legend", { textContent: "Mise en forme du document" }),
  etiquette("Police", liste("f-police", CHOIX.police.map((k) => [k, POLICES[k][0]]))),
  etiquette("Taille", liste("f-taille", [10, 11, 12, 14, 16, 18, 24].map((t) => [t, t]))),
  etiquette("Couleur du texte", creer("input", { type: "color", id: "f-couleur" })),
  etiquette("Alignement", liste("f-alignement", [["left", "Gauche"], ["center", "Centré"], ["right", "Droite"]])),
  coche("f-gras", "Gras"), coche("f-italique", "Italique"), coche("f-souligne", "Souligné"),
  etiquette("Interligne", liste("f-interligne", [["1.2", "Serré"], ["1.5", "Normal"], ["2", "Double"]])),
  etiquette("Couleur du titre", creer("input", { type: "color", id: "f-couleur_titre" })),
  etiquette("Fond de page", creer("input", { type: "color", id: "f-fond" })),
  etiquette("Cadre", liste("f-cadre", [["aucun", "Aucun"], ["fin", "Fin"], ["epais", "Épais"]])),
  etiquette("Filigrane", creer("input", { id: "f-filigrane", maxLength: 30, placeholder: "BROUILLON" })),
  etiquette("En-tête", creer("input", { id: "f-entete", maxLength: 100 })),
  etiquette("Pied de page", creer("input", { id: "f-pied", maxLength: 100 }))]);
const inserer = liste("inserer", []);
const zoneInserer = etiquette("Insérer une information du patient", inserer);
const etiquetteTexte = $("contenu").parentElement;
etiquetteTexte.before(forme, zoneInserer);
const entetePage = creer("span", { id: "page-entete" }), piedPage = creer("span", { id: "page-pied" });
const page = creer("span", { id: "page" }, [entetePage, $("contenu"), piedPage]);
etiquetteTexte.append(page);
$("editeur").append(creer("div", { className: "ligne modele" }, [
  etiquette("Nom du nouveau modèle", creer("input", { id: "nom-modele", maxLength: 120 })),
  creer("button", { type: "button", className: "secondaire", id: "garder-modele", textContent: "Enregistrer comme modèle" })]));
const choixChamps = creer("fieldset", { id: "champs" });
$("nouveau").querySelector("button").before(choixChamps);

function lireStyle() {
  const s = {};
  for (const k in CHOIX) s[k] = $("f-" + k).value;
  for (const k in COULEURS) s[k] = $("f-" + k).value;
  for (const k of COCHES) s[k] = $("f-" + k).checked;
  for (const k in LIBRES) s[k] = $("f-" + k).value;
  return styleValide(s);
}
function apercu() {
  const s = lireStyle(), t = $("contenu").style;
  t.fontFamily = POLICES[s.police][1]; t.fontSize = s.taille + "pt"; t.color = s.couleur; t.backgroundColor = s.fond;
  t.lineHeight = s.interligne; t.textAlign = s.alignement;
  t.fontWeight = s.gras ? "bold" : "normal"; t.fontStyle = s.italique ? "italic" : "normal"; t.textDecoration = s.souligne ? "underline" : "none";
  t.border = { aucun: "1px solid #9a96aa", fin: "1px solid #1a1a1a", epais: "5px double #1a1a1a" }[s.cadre];
  page.dataset.filigrane = s.filigrane; entetePage.textContent = s.entete; piedPage.textContent = s.pied;
}
forme.oninput = apercu;

const ouvrirDocumentSimple = ouvrirDocument;
ouvrirDocument = function (d) {
  ouvrirDocumentSimple(d);
  const s = styleValide(d.style);
  for (const k in CHOIX) $("f-" + k).value = s[k];
  for (const k in COULEURS) $("f-" + k).value = s[k];
  for (const k of COCHES) $("f-" + k).checked = s[k];
  for (const k in LIBRES) $("f-" + k).value = s[k];
  forme.disabled = Boolean(d.signe_le); zoneInserer.hidden = Boolean(d.signe_le);
  inserer.replaceChildren(new Option("Choisir...", ""), ...Object.keys(CHAMPS).filter((k) => patient[k]).map((k) => new Option(CHAMPS[k], CHAMPS[k] + " : " + patient[k])));
  $("nom-modele").value = "";
  apercu();
};
inserer.onchange = () => {
  const t = $("contenu");
  if (inserer.value && t.value.includes(inserer.value)) dire("Cette information est déjà dans le document : elle n'est pas ajoutée une deuxième fois.");
  else if (inserer.value) t.setRangeText(inserer.value + "\n", t.selectionStart, t.selectionEnd, "end");
  inserer.value = "";
};

const ouvrirPatientSimple = ouvrirPatient;
ouvrirPatient = async function (p) {
  await ouvrirPatientSimple(p);
  choixChamps.replaceChildren(creer("legend", { textContent: "Informations du patient à ajouter au document" }),
    ...Object.keys(CHAMPS).filter((k) => p[k]).map((k) => creer("label", { className: "coche" }, [creer("input", { type: "checkbox", value: k }), CHAMPS[k] + " (" + p[k] + ")"])));
};
$("nouveau").onsubmit = async (e) => {
  e.preventDefault();
  const m = modeles.find((x) => x.id == $("modele").value), pr = praticiens.find((x) => x.id == $("praticien").value);
  const valeurs = { patient_prenom: patient.prenom, patient_nom: patient.nom, date_naissance: date(patient.date_naissance), praticien: "Dr " + pr.prenom + " " + pr.nom };
  for (const k in CHAMPS) valeurs[k] = patient[k] || "";
  let contenu = m.contenu.replace(/\{\{(\w+)\}\}/g, (tout, k) => valeurs[k] ?? tout);
  const choisis = [...choixChamps.querySelectorAll("input:checked")].map((c) => c.value)
    .filter((k) => !contenu.includes(CHAMPS[k] + " : ")).map((k) => CHAMPS[k] + " : " + patient[k]);
  if (choisis.length) contenu = choisis.join("\n") + "\n\n" + contenu;
  const d = await lire(db.from("documents").insert({ patient_id: patient.id, sejour_id: $("sejour").value || null, praticien_id: pr.id, type: m.type, titre: m.titre, contenu, style: styleValide(m.style) }).select().single());
  ouvrirDocument(d);
};

const aEnregistrer = () => ({ titre: $("titre").value, contenu: $("contenu").value, style: lireStyle() });
$("editeur").onsubmit = async (e) => {
  e.preventDefault();
  if (doc.signe_le) return;
  const valeurs = aEnregistrer();
  await lire(db.from("documents").update(valeurs).eq("id", doc.id));
  Object.assign(doc, valeurs); dire("Document enregistré.");
};
$("signer").onclick = async () => {
  if (!trace) return dire("Dessinez d'abord la signature.");
  if (!confirm("Signer ce document ? Il ne pourra plus être modifié ni supprimé.")) return;
  const valeurs = Object.assign(aEnregistrer(), { signature: toile.toDataURL("image/png") });
  const d = await lire(db.from("documents").update(valeurs).eq("id", doc.id).select().single());
  Object.assign(doc, d); ouvrirDocument(doc); dire("Document signé et verrouillé.");
};

// Un modèle remplace les informations du patient et du praticien par des champs réutilisables
function enModele(texte) {
  const pr = praticiens.find((x) => x.id === doc.praticien_id);
  for (const k in CHAMPS) if (patient[k]) texte = texte.split(CHAMPS[k] + " : " + patient[k]).join(CHAMPS[k] + " : {{" + k + "}}");
  const paires = [[pr && "Dr " + pr.prenom + " " + pr.nom, "praticien"], [patient.nom, "patient_nom"], [date(patient.date_naissance), "date_naissance"], [patient.prenom, "patient_prenom"]];
  for (const [valeur, champ] of paires) {
    if (!valeur) continue;
    const motif = valeur.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&");
    texte = texte.replace(new RegExp("(?<![\\p{L}\\p{N}_])" + motif + "(?![\\p{L}\\p{N}_])", "gu"), "{{" + champ + "}}");
  }
  return texte;
}
$("garder-modele").onclick = async () => {
  const nom = $("nom-modele").value.trim();
  if (!nom) return dire("Donnez un nom au modèle.");
  await lire(db.from("modeles").insert({ type: doc.type, titre: nom, contenu: enModele($("contenu").value), style: lireStyle() }));
  modeles = await lire(db.from("modeles").select("*").order("titre"));
  $("nom-modele").value = "";
  dire("Modèle « " + nom + " » enregistré. Relisez-le à sa prochaine utilisation.");
};

// Exports avec la mise en forme
$("txt").onclick = () => {
  const s = lireStyle();
  telecharger(new Blob([String.fromCharCode(65279), [MENTION, s.entete, $("titre").value, $("contenu").value, mentionSignature(), s.pied].filter(Boolean).join("\n\n")], { type: "text/plain" }), "txt");
};
$("word").onclick = async () => {
  const { Document, Paragraph, TextRun, Packer, HeadingLevel, Header, Footer, ImageRun } = window.docx;
  const s = lireStyle(), hex = (c) => c.slice(1).toUpperCase();
  const bord = { style: "single", size: s.cadre === "fin" ? 8 : 32, color: "1A1A1A", space: 24 };
  const signature = doc.signe_le ? [new Paragraph(mentionSignature()), new Paragraph({ children: [new ImageRun({ type: "png", data: Uint8Array.from(atob(doc.signature.split(",")[1]), (c) => c.charCodeAt(0)), transformation: { width: 250, height: 80 } })] })] : [];
  const texte = $("contenu").value.split("\n").map((l) => new Paragraph({ alignment: s.alignement, spacing: { line: Math.round(240 * Number(s.interligne)) },
    children: [new TextRun({ text: l, font: POLICES[s.police][0], size: Number(s.taille) * 2, color: hex(s.couleur), bold: s.gras, italics: s.italique, underline: s.souligne ? {} : undefined })] }));
  const fichier = new Document({ background: { color: hex(s.fond) }, sections: [{
    properties: s.cadre === "aucun" ? {} : { page: { borders: { pageBorders: { offsetFrom: "page" }, pageBorderTop: bord, pageBorderLeft: bord, pageBorderBottom: bord, pageBorderRight: bord } } },
    headers: { default: new Header({ children: [MENTION, s.filigrane, s.entete].filter(Boolean).map((t) => new Paragraph(t)) }) },
    footers: { default: new Footer({ children: [new Paragraph(s.pied)] }) },
    children: [new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: $("titre").value, color: hex(s.couleur_titre) })] }), ...texte, ...signature] }] });
  telecharger(await Packer.toBlob(fichier), "docx");
};
$("pdf").onclick = () => {
  const s = lireStyle(), pdf = new window.jspdf.jsPDF();
  const police = POLICES[s.police][2];
  const variante = s.gras && s.italique ? "bolditalic" : s.gras ? "bold" : s.italique ? "italic" : "normal";
  let y = 0;
  const decor = () => {
    pdf.setFillColor(s.fond); pdf.rect(0, 0, 210, 297, "F");
    if (s.filigrane) {
      pdf.saveGraphicsState(); pdf.setGState(new pdf.GState({ opacity: 0.15 }));
      pdf.setFont("helvetica", "bold"); pdf.setFontSize(Math.min(80, 900 / s.filigrane.length)); pdf.setTextColor("#555555");
      const demi = pdf.getTextWidth(s.filigrane) / 2 * Math.SQRT1_2;
      pdf.text(s.filigrane, 105 - demi, 150 + demi, { angle: 45 });
      pdf.restoreGraphicsState();
    }
    if (s.cadre !== "aucun") { pdf.setDrawColor("#1a1a1a"); pdf.setLineWidth(s.cadre === "fin" ? 0.3 : 1.4); pdf.rect(8, 8, 194, 281); }
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor("#555555");
    if (s.entete) pdf.text(s.entete, 105, 15, { align: "center" });
    if (s.pied) pdf.text(s.pied, 105, 284, { align: "center" });
    y = 25;
  };
  const x = { left: 15, center: 105, right: 195 };
  const ecrire = (texte, o) => {
    const regler = () => { pdf.setFont(o.police, o.variante); pdf.setFontSize(o.taille); pdf.setTextColor(o.couleur); };
    regler();
    for (const l of pdf.splitTextToSize(texte || " ", 180)) {
      if (y > 272) { pdf.addPage(); decor(); regler(); }
      pdf.text(l, x[o.alignement], y, { align: o.alignement });
      if (o.souligne && l.trim()) {
        const w = pdf.getTextWidth(l), debut = x[o.alignement] - (o.alignement === "center" ? w / 2 : o.alignement === "right" ? w : 0);
        pdf.setDrawColor(o.couleur); pdf.setLineWidth(0.2); pdf.line(debut, y + 1, debut + w, y + 1);
      }
      y += o.taille * 0.3528 * o.interligne;
    }
  };
  const simple = { police: "helvetica", variante: "normal", taille: 11, couleur: "#1a1a1a", alignement: "left", interligne: 1.4 };
  decor();
  ecrire(MENTION, Object.assign({}, simple, { taille: 9 })); y += 6;
  ecrire($("titre").value, Object.assign({}, simple, { taille: 16, couleur: s.couleur_titre })); y += 4;
  const corps = { police, variante, taille: Number(s.taille), couleur: s.couleur, alignement: s.alignement, interligne: Number(s.interligne), souligne: s.souligne };
  for (const l of $("contenu").value.split("\n")) ecrire(l, corps);
  if (doc.signe_le) { if (y > 235) { pdf.addPage(); decor(); } y += 6; ecrire(mentionSignature(), simple); pdf.addImage(doc.signature, "PNG", 15, y, 78, 25); }
  telecharger(pdf.output("blob"), "pdf");
};
