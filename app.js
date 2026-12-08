"use strict";
const $ = (id) => document.getElementById(id);
const MENTION = "DÉMONSTRATION - données inventées - document sans valeur";
const db = window.supabase.createClient(window.CONFIG.url, window.CONFIG.cle, { auth: { persistSession: false } });
let patient = null, doc = null, patients = [], sejours = [], praticiens = [], modeles = [];

const dire = (texte) => { $("message").textContent = texte; };
const date = (v) => new Date(v).toLocaleDateString("fr-FR");
function ecran(nom) { for (const id of ["connexion", "liste", "fiche", "edition"]) $(id).hidden = id !== nom; }
async function lire(requete) { const { data, error } = await requete; if (error) { dire("Erreur : " + error.message); throw error; } return data; }
function carte(colonnes, action) { const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.append(...colonnes.map((t) => { const s = document.createElement("span"); s.textContent = t; return s; })); b.onclick = action; li.append(b); return li; }
function intertitre(texte) { const li = document.createElement("li"), h = document.createElement("h2"); h.textContent = texte; li.append(h); return li; }
const TYPES = { compte_rendu: "Comptes rendus", ordonnance: "Ordonnances", courrier: "Courriers" };
function options(select, liste) { select.replaceChildren(...liste.map(([valeur, texte]) => new Option(texte, valeur))); }

async function demarrer() {
  patients = await lire(db.from("patients").select("*").order("nom"));
  praticiens = await lire(db.from("praticiens").select("*").order("nom"));
  modeles = await lire(db.from("modeles").select("*").order("titre"));
  if (!patients.length) dire("Ce compte n'est pas inscrit comme testeur.");
  afficherPatients(); ecran("liste");
}
function afficherPatients() {
  const q = $("recherche").value.trim().toLowerCase();
  const trouves = patients.filter((p) => `${p.prenom} ${p.nom} ${p.prenom}`.toLowerCase().includes(q));
  $("patients").replaceChildren(intertitre(`${trouves.length} patient(s)`), ...trouves.map((p) => carte([`${p.prenom} ${p.nom}`, "Né(e) le " + date(p.date_naissance)], () => ouvrirPatient(p))));
}
async function ouvrirPatient(p) {
  patient = p; dire("");
  sejours = await lire(db.from("sejours").select("*").eq("patient_id", p.id));
  const docs = await lire(db.from("documents").select("*").eq("patient_id", p.id).eq("supprime", false).order("cree_le", { ascending: false }));
  $("nom").textContent = `${p.prenom} ${p.nom}`; $("naissance").textContent = "Né(e) le " + date(p.date_naissance);
  options($("modele"), modeles.map((m) => [m.id, m.titre]));
  options($("praticien"), praticiens.map((x) => [x.id, `Dr ${x.prenom} ${x.nom}`]));
  options($("sejour"), [["", "Hors séjour"], ...sejours.map((s) => [s.id, "Séjour du " + date(s.date_entree)])]);
  const ligne = (d) => {
    const pr = praticiens.find((x) => x.id === d.praticien_id);
    return carte([d.titre + (d.signe_le ? " (signé)" : ""), "Dr " + (pr?.nom ?? "?"), d.sejour_id ? "Lié au séjour" : "Hors séjour", date(d.cree_le)], () => ouvrirDocument(d));
  };
  const types = [...new Set(docs.map((d) => d.type))].sort();
  $("documents").replaceChildren(...types.flatMap((t) => [intertitre(TYPES[t] ?? t), ...docs.filter((d) => d.type === t).map(ligne)]));
  if (!docs.length) $("documents").replaceChildren(intertitre("Aucun document"));
  ecran("fiche");
}
const mentionSignature = () => (doc.signe_le ? "Signé le " + new Date(doc.signe_le).toLocaleString("fr-FR") : "");
function ouvrirDocument(d) {
  doc = d; dire(""); $("titre").value = d.titre; $("contenu").value = d.contenu;
  const signe = Boolean(d.signe_le);
  $("titre").readOnly = $("contenu").readOnly = signe;
  $("enregistrer").hidden = $("supprimer").hidden = $("zone-signature").hidden = signe;
  $("signature-posee").hidden = !signe;
  if (signe) { $("image-signature").src = d.signature; $("date-signature").textContent = mentionSignature(); }
  effacer(); ecran("edition");
}

// Signature dessinée à la souris ou au doigt
const toile = $("dessin"), crayon = toile.getContext("2d");
let enCours = false, trace = false;
function effacer() { crayon.clearRect(0, 0, toile.width, toile.height); enCours = trace = false; }
function point(e) { const r = toile.getBoundingClientRect(); return [(e.clientX - r.left) * toile.width / r.width, (e.clientY - r.top) * toile.height / r.height]; }
toile.onpointerdown = (e) => { enCours = true; toile.setPointerCapture(e.pointerId); crayon.lineWidth = 2.5; crayon.lineCap = "round"; crayon.beginPath(); crayon.moveTo(...point(e)); };
toile.onpointermove = (e) => { if (!enCours) return; crayon.lineTo(...point(e)); crayon.stroke(); trace = true; };
toile.onpointerup = toile.onpointercancel = () => { enCours = false; };
$("effacer").onclick = effacer;
$("signer").onclick = async () => {
  if (!trace) return dire("Dessinez d'abord la signature.");
  if (!confirm("Signer ce document ? Il ne pourra plus être modifié ni supprimé.")) return;
  const valeurs = { titre: $("titre").value, contenu: $("contenu").value, signature: toile.toDataURL("image/png") };
  const d = await lire(db.from("documents").update(valeurs).eq("id", doc.id).select().single());
  Object.assign(doc, d); ouvrirDocument(doc); dire("Document signé et verrouillé.");
};

// Accès par le lien : le mot de passe est écrit après le # (cette partie n'est pas envoyée à l'hébergeur)
function refuser(texte) { ecran("connexion"); dire(texte); }
async function entrer() {
  const secret = location.hash.slice(1);
  if (!secret) return refuser("Ouvrez le lien complet qui vous a été donné.");
  const { error } = await db.auth.signInWithPassword({ email: window.CONFIG.compte, password: secret });
  if (error) return refuser("Ce lien n'est pas valide.");
  await demarrer();
}
window.onhashchange = () => location.reload();
$("recherche").oninput = afficherPatients;
for (const b of document.querySelectorAll("[data-retour]")) b.onclick = () => (b.dataset.retour === "fiche" ? ouvrirPatient(patient) : ecran("liste"));
$("nouveau").onsubmit = async (e) => {
  e.preventDefault();
  const m = modeles.find((x) => x.id == $("modele").value), pr = praticiens.find((x) => x.id == $("praticien").value);
  const champs = { patient_prenom: patient.prenom, patient_nom: patient.nom, date_naissance: date(patient.date_naissance), praticien: `Dr ${pr.prenom} ${pr.nom}` };
  const contenu = m.contenu.replace(/\{\{(\w+)\}\}/g, (tout, k) => champs[k] ?? tout);
  const d = await lire(db.from("documents").insert({ patient_id: patient.id, sejour_id: $("sejour").value || null, praticien_id: pr.id, type: m.type, titre: m.titre, contenu }).select().single());
  ouvrirDocument(d);
};
$("editeur").onsubmit = async (e) => {
  e.preventDefault();
  const valeurs = { titre: $("titre").value, contenu: $("contenu").value };
  await lire(db.from("documents").update(valeurs).eq("id", doc.id));
  Object.assign(doc, valeurs); dire("Document enregistré.");
};
$("supprimer").onclick = async () => {
  if (!confirm("Supprimer ce document ?")) return;
  await lire(db.from("documents").update({ supprime: true }).eq("id", doc.id));
  await ouvrirPatient(patient); dire("Document supprimé.");
};

// Les exports reprennent le texte affiché à l'écran
function telecharger(blob, ext) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `document_${doc.id}.${ext}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
$("txt").onclick = () => telecharger(new Blob(["﻿", MENTION, "\n\n", $("titre").value, "\n\n", $("contenu").value, "\n\n", mentionSignature()], { type: "text/plain" }), "txt");
$("word").onclick = async () => {
  const { Document, Paragraph, Packer, HeadingLevel, Header, ImageRun } = window.docx;
  const signature = doc.signe_le ? [new Paragraph(mentionSignature()), new Paragraph({ children: [new ImageRun({ type: "png", data: Uint8Array.from(atob(doc.signature.split(",")[1]), (c) => c.charCodeAt(0)), transformation: { width: 250, height: 80 } })] })] : [];
  const fichier = new Document({ sections: [{ headers: { default: new Header({ children: [new Paragraph(MENTION)] }) },
    children: [new Paragraph({ text: $("titre").value, heading: HeadingLevel.HEADING_1 }), ...$("contenu").value.split("\n").map((l) => new Paragraph(l)), ...signature] }] });
  telecharger(await Packer.toBlob(fichier), "docx");
};
$("pdf").onclick = () => {
  const pdf = new window.jspdf.jsPDF(); let y = 15;
  const ecrire = (texte, taille) => { pdf.setFontSize(taille); for (const l of pdf.splitTextToSize(texte || " ", 180)) { if (y > 280) { pdf.addPage(); y = 15; } pdf.text(l, 15, y); y += taille / 2; } };
  ecrire(MENTION, 9); y += 6; ecrire($("titre").value, 16); y += 4;
  for (const l of $("contenu").value.split("\n")) ecrire(l, 11);
  if (doc.signe_le) { if (y > 240) { pdf.addPage(); y = 15; } y += 6; ecrire(mentionSignature(), 11); pdf.addImage(doc.signature, "PNG", 15, y, 78, 25); }
  telecharger(pdf.output("blob"), "pdf");
};

entrer();
