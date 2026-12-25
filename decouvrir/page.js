// Commandes, voix et défilement. Tout sauf la 3D marche aussi sans WebGL.
import { analyser, minutes, MP3_KBPS, PAUSE_PHRASE, PAUSE_PARAGRAPHE } from "./livre.js";
import { PASSAGES, FICHIERS } from "./roman.js";

const $ = (id) => document.getElementById(id), tous = (s) => [...document.querySelectorAll(s)], CLE = "audiolivreur-decouvrir-theme";
const calme = matchMedia("(prefers-reduced-motion: reduce)"), racine = document.documentElement;
const nombre = (x, d = 0) => x.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
const dire = (t) => { $("etat").textContent = t; };
const PHRASE = analyser("Voulez-vous connaître l’opinion d’un chroniqueur du XIVe siècle ?");
const ORDRE = [2, 1, 0, 3].map((i) => PASSAGES[i]), APLATS = { poulpes: "#ffe14d", fenetre: "#7fd8ff", fregate: "#a7f3d0", atlantide: "#ffb199", vous: "#ffffff", dire: "#ffb3d1", pile: "#a7f3d0" };
let vitesse = 1, scene = null, lecture = null, choix = 0, passage, zone = "mer", fichier = 0;

/* ---- Voix : une phrase à la fois, comme l'application ---- */
const attendre = (ms, l) => new Promise((ok) => { l.minuterie = setTimeout(ok, ms); l.reveil = ok; });
/** Seulement une voix installée : le texte tapé ici ne part chez personne. */
function voixLocale() {
  const voix = (window.speechSynthesis?.getVoices() || []).filter((v) => v.localService === true);
  return voix.find((v) => /^fr[-_]FR/i.test(v.lang)) || voix.find((v) => /^fr/i.test(v.lang));
}
async function trouverVoix() {
  if (!window.speechSynthesis) return null;
  if (!speechSynthesis.getVoices().length) await new Promise((ok) => { speechSynthesis.addEventListener("voiceschanged", ok, { once: true }); setTimeout(ok, 700); });
  return voixLocale();
}
function prononcer(c, phrase, de, l) {
  return new Promise((ok) => {
    const debut = c.mots[de].debut, e = (l.enonce = new SpeechSynthesisUtterance(phrase.texte.slice(debut)));
    let suivant = de, reperes = false, fini = false;
    const jusqua = (n) => { if (n >= suivant) { suivant = n + 1; l.surMot(n); } };
    const finir = (parle) => { if (fini) return; fini = true; clearTimeout(garde); ok(parle); };
    const garde = setTimeout(() => { speechSynthesis.cancel(); finir(false); }, 6000); // voix muette
    e.voice = l.voix; e.lang = l.voix.lang; e.rate = vitesse;
    e.onstart = () => {
      clearTimeout(garde);
      setTimeout(async () => { // certaines voix ne signalent pas les mots : on suit alors l'estimation
        while (!reperes && !fini && !l.arret && suivant <= phrase.dernier) { const m = suivant; jusqua(m); await new Promise((r) => setTimeout(r, (c.mots[m].duree * 1000) / e.rate)); }
      }, 350);
    };
    e.onboundary = (b) => {
      if (l.arret || (b.name && b.name !== "word")) return;
      reperes = true;
      let n = suivant - 1;
      while (n < phrase.dernier && c.mots[n + 1].debut - debut <= b.charIndex) n++;
      jusqua(n);
    };
    e.onend = () => finir(true); e.onerror = () => finir(false); l.reveil = () => finir(false);
    speechSynthesis.speak(e);
  });
}
function arreter(message) {
  const l = lecture; if (!l) return;
  lecture = null; l.arret = true; clearTimeout(l.minuterie); l.reveil?.(); window.speechSynthesis?.cancel();
  l.bouton.textContent = l.nom; scene?.repos(l.mer);
  if (message) dire(message);
}
async function lire(c, bouton, surMot, depuis = 0) {
  arreter();
  if (!c.mots.length) { dire("Il n’y a rien à lire."); return; }
  const l = (lecture = { bouton, nom: bouton.dataset.nom, surMot, mer: bouton === $("lire") });
  bouton.textContent = "Arrêter";
  l.voix = await trouverVoix();
  if (l.arret) return;
  const muet = "Aucune voix française installée n’a répondu : le texte défile sans le son. L’application propose sa propre voix.";
  dire(l.voix ? `Voix de votre appareil : ${l.voix.name.replace(/ - .*/, "")}. Celle des MP3 est différente.` : muet);
  for (const p of c.phrases) {
    if (p.dernier < depuis) continue;
    const de = Math.max(depuis, p.premier);
    if (l.voix && !(await prononcer(c, p, de, l)) && !l.arret) { l.voix = null; dire(muet); }
    if (!l.voix) for (let i = de; i <= p.dernier && !l.arret; i++) { surMot(i); await attendre((c.mots[i].duree * 1000) / vitesse, l); }
    if (l.arret) return;
    await attendre((p.finParagraphe ? PAUSE_PARAGRAPHE : PAUSE_PHRASE) * 1000, l);
    if (l.arret) return;
  }
  arreter("Lecture terminée.");
}
for (const b of tous("button.lire")) b.dataset.nom = b.textContent;
const bascule = (bouton, lancer) => bouton.addEventListener("click", () => (lecture?.bouton === bouton ? arreter("Lecture arrêtée.") : lancer()));

/* ---- La mer : passages du roman, ou votre texte ---- */
const court = innerWidth < 760;
function raccourcir(t) { // sur un petit écran, moins de phrases, jamais une phrase coupée
  if (!court || t.length < 480) return t;
  const f = Math.max(...[". ", "! ", "? ", ".\n"].map((s) => t.lastIndexOf(s, 480)));
  return f > 0 ? t.slice(0, f + 1) : t;
}
const lireMer = (de = 0) => lire(passage, $("lire"), (i) => scene?.dire(i), de);
function choisir(i, muet) {
  arreter(); choix = i;
  const vous = i === ORDRE.length, p = ORDRE[i];
  passage = analyser(vous ? $("texte").value : raccourcir(p.texte));
  tous("#passages button").forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
  $("ecrire").hidden = !vous; scene?.passage(passage, vous ? null : p.image); peindre();
  if (vous) { if (!muet) $("texte").focus(); dire("Vos mots, à la place de ceux de Jules Verne."); }
  else dire(`Jules Verne, 1870, « ${FICHIERS[p.fichier][1].toLowerCase().replace(/^./, (l) => l.toUpperCase())} ». Touchez un mot : la lecture part de lui.`);
}
[...ORDRE.map((p) => p.nom), "Votre texte"].forEach((nom, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = nom; b.addEventListener("click", () => choisir(i)); $("passages").append(b); });
bascule($("lire"), () => lireMer());
$("texte").addEventListener("input", () => { arreter(); passage = analyser($("texte").value); scene?.passage(passage, null); });

/* ---- La phrase ---- */
const lirePhrase = (de = 0) => lire(PHRASE, $("lire-phrase"), (i) => scene?.direPhrase(i), de);
bascule($("lire-phrase"), () => lirePhrase());

/* ---- Écrit, dit ---- */
const EXEMPLES = ["Donc, honneur à M. de Lesseps !", "Le 11 et le 12 prairial, an II, cette escadre se rencontrait avec les vaisseaux anglais.", "Il fut continué par Darius, fils d’Hytaspe, et probablement achevé par Ptolémée II."];
function reecrire() {
  const mot = (m) => m.replace(/[’ʼ]/g, "'").toLowerCase(), c = analyser($("piege").value), sortie = [];
  c.phrases.forEach((p) => { const ecrits = new Set(p.texte.split(/\s+/).map(mot)); p.dit.split(" ").forEach((m) => { if (ecrits.has(mot(m))) sortie.push(m, " "); else { const b = document.createElement("b"); b.textContent = m; sortie.push(b, " "); } }); });
  $("dit").replaceChildren(...sortie);
  const n = c.phrases.length;
  $("pauses").textContent = `${n ? `${n} phrase${n > 1 ? "s" : ""}. ` : ""}Après chaque phrase, 0,25 s de silence ; après chaque paragraphe, 0,55 s. La vitesse ne change pas ces pauses.`;
}
$("piege").addEventListener("input", reecrire);
[...EXEMPLES, "Le Dr Watt habite au n° 7, 2e étage."].forEach((t, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = i < 3 ? `Verne : « ${t.split(" ").slice(0, 4).join(" ")}… »` : "Exemple inventé, plus retors"; b.addEventListener("click", () => { $("piege").value = t; reecrire(); }); $("exemples").append(b); });
$("exemples").hidden = false;

/* ---- La pile ---- */
const heures = (m) => `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`;
function ficher() {
  const [num, titre, mots, debut] = FICHIERS[fichier], m = minutes(mots, vitesse);
  $("fiche-titre").textContent = `${String(fichier + 1).padStart(3, "0")}. ${num ? titre.toLowerCase().replace(/^«? ?./, (l) => l.toUpperCase()).replace(/nemo|ned|land\b|nautilus|torrès|vigo|vanikoro|horn|amazone/g, (n) => n[0].toUpperCase() + n.slice(1)) : titre}`;
  $("fiche-debut").textContent = debut;
  $("fiche-mesure").textContent = `${nombre(mots)} mots, environ ${m < 1 ? "moins d’une minute" : `${nombre(m)} min`}, ${nombre((m * 60 * MP3_KBPS) / 8000, m < 2 ? 1 : 0)} Mo`.replace("environ moins", "moins");
  $("avant").disabled = fichier === 0; $("apres").disabled = fichier === FICHIERS.length - 1;
}
function totaliser() {
  const m = Math.round(minutes(FICHIERS.reduce((s, f) => s + f[2], 0), vitesse));
  $("total").textContent = `À cette vitesse, environ ${heures(m)} et ${nombre((m * 60 * MP3_KBPS) / 8000)} Mo. Les MP3 portent leur titre, leur numéro et l’auteur. Ils se téléchargent ensemble, en ZIP.`;
}
function allerFichier(i) {
  fichier = Math.max(0, Math.min(FICHIERS.length - 1, i));
  if (scene) { const s = $("pile"), course = s.offsetHeight - innerHeight; scrollTo({ top: s.getBoundingClientRect().top + scrollY + course * (0.1 + (0.8 * fichier) / (FICHIERS.length - 1)) + 1, behavior: "instant" }); }
  ficher();
}
$("avant").addEventListener("click", () => { arreter(); allerFichier(fichier - 1); });
$("apres").addEventListener("click", () => { arreter(); allerFichier(fichier + 1); });
const lireFichier = () => lire(analyser(FICHIERS[fichier][3]), $("lire-fichier"), () => scene?.battre());
bascule($("lire-fichier"), lireFichier);

/* ---- Vitesse : trois curseurs, un seul réglage, de −50 à +100 % comme dans l'application ---- */
for (const c of tous(".vitesse")) c.addEventListener("input", () => {
  const v = Number(c.value), t = `${v < 0 ? "−" : "+"}${Math.abs(v)} %`; vitesse = 1 + v / 100;
  for (const d of tous(".vitesse")) { d.value = v; d.setAttribute("aria-valuetext", t); }
  for (const o of tous(".valeur")) o.textContent = t;
  scene?.vitesse(vitesse); ficher(); totaliser();
});

/* ---- Couleurs ---- */
const melange = (a, b, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`;
let peint = "";
function peindre() {
  const nuit = racine.dataset.theme === "sombre", c = APLATS[zone === "mer" ? ORDRE[choix]?.image || "vous" : zone], cle = c + nuit;
  if (cle === peint) return; peint = cle;
  const aplat = nuit ? melange(c, "#121212", 0.9) : c, encre = nuit ? melange(c, "#ffffff", 0.3) : "#101010";
  racine.style.setProperty("--aplat", aplat); racine.style.setProperty("--encre", encre); racine.style.setProperty("--bande", encre);
  document.querySelector('meta[name="theme-color"]').content = aplat;
  scene?.teintes(aplat, encre, nuit ? "#ff6a48" : "#e8391c", nuit);
}

/* ---- Défilement ---- */
const recits = (id) => tous(`#${id} article`), RD = recits("dire"), RP = recits("pile");
const activer = (liste, n) => liste.forEach((a, i) => { a.classList.toggle("actif", i === n); });
function defiler() {
  if (!scene) return;
  const h = innerHeight, D = $("dire").getBoundingClientRect(), P = $("pile").getBoundingClientRect(), pas = (r) => Math.min(1, Math.max(0, -r.top / (r.height - h)));
  let s = Math.min(1, Math.max(0, (h - D.top) / h)), p = pas(D), q = pas(P);
  const enPile = P.top < h && D.bottom <= 1; const z = enPile ? "pile" : s > 0.45 ? "dire" : "mer";
  activer(RD, p < 0.32 ? 0 : p < 0.62 ? 1 : 2); activer(RP, q < 0.08 ? 0 : q < 0.93 ? 1 : 2);
  const n = Math.round(Math.min(1, Math.max(0, (q - 0.1) / 0.8)) * (FICHIERS.length - 1));
  if (enPile && n !== fichier) { fichier = n; ficher(); if (lecture?.bouton === $("lire-fichier")) arreter(); }
  if (calme.matches) { s = s > 0.5 ? 1 : 0; p = p < 0.32 ? 0 : p < 0.62 ? 0.58 : 1; q = q < 0.08 ? 0 : q < 0.93 ? 0.1 + (0.8 * n) / (FICHIERS.length - 1) : 1; } // des étapes, sans mouvement
  if (z !== zone) { zone = z; if (lecture?.mer && z !== "mer") arreter(); peindre(); }
  scene.avancer(enPile ? "pile" : "mer", s, p, q);
  scene.montrer(D.bottom > 0 || (P.top < h && P.bottom > 0));
}
addEventListener("scroll", defiler, { passive: true }); addEventListener("resize", defiler);
addEventListener("pagehide", () => arreter());

const theme = $("theme"), nommer = () => { theme.textContent = racine.dataset.theme === "sombre" ? "Thème clair" : "Thème sombre"; };
theme.addEventListener("click", () => {
  const sombre = racine.dataset.theme !== "sombre";
  if (sombre) racine.dataset.theme = "sombre"; else delete racine.dataset.theme;
  try { localStorage.setItem(CLE, sombre ? "sombre" : "clair"); } catch { /* choix non retenu */ }
  nommer(); peindre();
});
nommer(); theme.hidden = $("pupitre").hidden = false; tous(".reglages").forEach((r) => (r.hidden = false));
choisir(0, true); reecrire(); ficher(); totaliser();

/* ---- Scène, chargée après le texte ---- */
try {
  const { creerScene } = await import("./scene.js");
  await Promise.race([document.fonts.load('700 40px "Space Grotesk"'), new Promise((ok) => setTimeout(ok, 1500))]);
  scene = creerScene($("scene"), { calme, phrase: PHRASE, fichiers: FICHIERS, allure: vitesse, surMot: lireMer, surMotPhrase: lirePhrase, surFichier: (i) => { arreter(); allerFichier(i); } });
  racine.classList.add("anime"); peint = ""; peindre(); scene.passage(passage, ORDRE[choix]?.image || null); defiler();
} catch (e) {
  console.info("Scène 3D indisponible, la page reste utilisable :", e.message);
  dire("La 3D n’est pas disponible ici. L’écoute et les réglages fonctionnent quand même.");
}
