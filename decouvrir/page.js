// Commandes de la page : elles marchent aussi sans la scène 3D.
import { LIVRE, analyser, chronologie, nomFichier, MP3_KBPS, PAUSE_PHRASE, PAUSE_PARAGRAPHE } from "./livre.js";

const $ = (id) => document.getElementById(id), CLE = "audiolivreur-decouvrir-theme";
const calme = matchMedia("(prefers-reduced-motion: reduce)"), racine = document.documentElement;
const livre = LIVRE.map(analyser), VOTRE = livre.length - 1;
let page = 0, vitesse = 1, scene = null, lecture = null;

/* ---- Affichage ---- */
const nombre = (x, d = 0) => x.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
const dire = (texte) => { $("etat").textContent = texte; };
const fiche = (i) => { const { duree } = chronologie(livre[i], vitesse); return { duree, ko: (duree * MP3_KBPS) / 8 }; };

function phrasesReecrites() {
  const mot = (m) => m.replace(/[’ʼ]/g, "'").toLowerCase();
  $("phrases").replaceChildren(...livre[page].phrases.map((p, i) => {
    const li = document.createElement("li"), dit = document.createElement("p"), fond = document.createElement("span"), pause = document.createElement("small");
    li.className = `t${i % 4}`;
    const ecrits = new Set(p.texte.split(/\s+/).map(mot)); // ce qui n'était pas écrit ainsi est souligné
    p.dit.split(" ").forEach((m, k) => {
      if (k) fond.append(" ");
      if (ecrits.has(mot(m))) fond.append(m); else { const b = document.createElement("b"); b.textContent = m; fond.append(b); }
    });
    dit.append(fond);
    pause.textContent = `puis ${nombre(p.finParagraphe ? PAUSE_PARAGRAPHE : PAUSE_PHRASE, 2)} s de silence${p.finParagraphe ? ", fin de paragraphe" : ""}`;
    li.append(dit, pause);
    return li;
  }));
}

function afficher() {
  const c = livre[page], { duree, ko } = fiche(page), n = c.phrases.length;
  $("chapitre").textContent = `${page + 1}. ${c.titre}`;
  $("avant").disabled = page === 0;
  $("apres").disabled = page === VOTRE;
  $("mesures").textContent = c.mots.length ? `${n} phrase${n > 1 ? "s" : ""}, environ ${nombre(duree, 1)} s, environ ${nombre(ko)} ko` : "Rien à lire pour l’instant";
  $("lire").disabled = !c.mots.length && !lecture;
}

function aller(i, { deja = false } = {}) {
  if (i < 0 || i > VOTRE) return;
  if (i !== page) { page = i; phrasesReecrites(); }
  if (!deja) scene?.aller(i);
  afficher();
}

/* ---- Lecture : une phrase à la fois, comme l'application ---- */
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

async function defiler(c, de, a, l, presse = 1) { // les mots partent au rythme estimé
  for (let i = de; i <= a && !l.arret; i++) { scene?.lancer(i, presse > 1); await attendre((c.mots[i].duree * 1000) / vitesse / presse, l); }
}

function prononcer(c, phrase, de, l) {
  return new Promise((ok) => {
    const debut = c.mots[de].debut, e = (l.enonce = new SpeechSynthesisUtterance(phrase.texte.slice(debut)));
    let suivant = de, reperes = false, fini = false;
    const jusqua = (n) => { while (suivant <= n) scene?.lancer(suivant++); };
    const finir = (parle) => { if (fini) return; fini = true; clearTimeout(garde); if (!l.arret && parle) jusqua(phrase.dernier); ok(parle); };
    const garde = setTimeout(() => { speechSynthesis.cancel(); finir(false); }, 6000); // voix muette
    e.voice = l.voix; e.lang = l.voix.lang; e.rate = vitesse;
    e.onstart = () => {
      clearTimeout(garde);
      setTimeout(async () => { // certaines voix ne signalent pas les mots : on suit alors l'estimation
        while (!reperes && !fini && !l.arret && suivant <= phrase.dernier) { const m = suivant; jusqua(m); await new Promise((r) => setTimeout(r, (c.mots[m].duree * 1000) / e.rate)); }
      }, 350);
    };
    e.onboundary = (b) => {
      if (b.name && b.name !== "word") return;
      reperes = true;
      let n = suivant - 1;
      while (n < phrase.dernier && c.mots[n + 1].debut - debut <= b.charIndex) n++;
      jusqua(n);
    };
    e.onend = () => finir(true);
    e.onerror = () => finir(false);
    l.reveil = () => finir(false);
    speechSynthesis.speak(e);
  });
}

function boutons() {
  $("lire").textContent = lecture && !lecture.tout ? "Arrêter" : "Écouter la page";
  $("tout").textContent = lecture?.tout ? "Arrêter" : "Convertir tout le livre";
  afficher();
}

function arreter(message) {
  const l = lecture;
  if (!l) return;
  lecture = null; l.arret = true;
  clearTimeout(l.minuterie); l.reveil?.();
  window.speechSynthesis?.cancel();
  scene?.repos();
  boutons();
  if (message) dire(message);
}

async function lire(depuis = 0) {
  arreter();
  const c = livre[page], l = (lecture = {});
  if (!c.mots.length) { lecture = null; return; }
  boutons();
  scene?.vider(depuis);
  dire("Recherche d’une voix sur votre appareil…");
  l.voix = await trouverVoix();
  if (l.arret) return;
  const muet = "Aucune voix française installée n’a répondu : voici la page sans le son. L’application propose sa propre voix.";
  dire(l.voix ? `Lu par une voix de votre appareil (${l.voix.name.replace(/ - .*/, "")}). La voix des MP3 de l’application est différente.` : muet);
  for (const p of c.phrases) {
    if (p.dernier < depuis) continue;
    const de = Math.max(depuis, p.premier);
    if (l.voix && !(await prononcer(c, p, de, l)) && !l.arret) { l.voix = null; dire(muet); }
    if (!l.voix && !l.arret) await defiler(c, de, p.dernier, l);
    if (l.arret) return;
    await attendre((p.finParagraphe ? PAUSE_PARAGRAPHE : PAUSE_PHRASE) * 1000, l);
    if (l.arret) return;
  }
  const i = page;
  arreter(`Page terminée. Dans l’application, elle donnerait le fichier ${nomFichier(i, c.titre)}.`);
  scene?.piste(i, fiche(i));
}

async function convertirTout() {
  arreter();
  const l = (lecture = { tout: true }), chapitres = livre.map((c, i) => i).filter((i) => livre[i].mots.length);
  boutons();
  scene?.pistesVides();
  for (const i of chapitres) {
    if (i !== page) { aller(i); boutons(); await attendre(calme.matches ? 150 : 750, l); }
    if (l.arret) return;
    dire(`Démonstration accélérée et sans son : chapitre ${i + 1} sur ${chapitres.length}.`);
    scene?.vider(0);
    const total = livre[i].mots.reduce((s, m) => s + m.duree, 0) / vitesse;
    await defiler(livre[i], 0, livre[i].mots.length - 1, l, total / 1.5);
    if (l.arret) return;
    await attendre(calme.matches ? 150 : 700, l);
    if (l.arret) return;
    scene?.piste(i, fiche(i));
  }
  await attendre(500, l);
  if (l.arret) return;
  const s = chapitres.reduce((t, i) => t + fiche(i).duree, 0);
  arreter(`${chapitres.length} chapitres, ${chapitres.length} fichiers MP3, environ ${nombre(s)} s d’écoute. Cette page montre le principe : l’application crée les vrais fichiers.`);
}

/* ---- Commandes ---- */
$("lire").addEventListener("click", () => (lecture && !lecture.tout ? arreter("Lecture arrêtée.") : lire()));
$("tout").addEventListener("click", () => (lecture?.tout ? arreter("Conversion arrêtée.") : convertirTout()));
const feuilleter = (pas) => { arreter("Lecture arrêtée."); aller(page + pas); };
$("avant").addEventListener("click", () => feuilleter(-1));
$("apres").addEventListener("click", () => feuilleter(1));
$("vitesse").addEventListener("input", (e) => {
  const v = Number(e.target.value);
  vitesse = 1 + v / 100; // même conversion que l'application, de −50 % à +100 %
  $("valeur").textContent = `${v < 0 ? "−" : "+"}${Math.abs(v)} %`;
  e.target.setAttribute("aria-valuetext", $("valeur").textContent);
  scene?.vitesse(vitesse);
  afficher();
});
const phrase = $("phrase");
const compter = () => { $("reste").textContent = `${phrase.value.length} / ${phrase.maxLength}`; };
phrase.value = LIVRE[VOTRE].texte;
phrase.addEventListener("focus", () => { if (page !== VOTRE) { arreter(); aller(VOTRE); dire("Votre page est ouverte. Le texte reste dans ce navigateur."); } });
phrase.addEventListener("input", () => {
  arreter();
  livre[VOTRE] = analyser({ ...LIVRE[VOTRE], texte: phrase.value });
  scene?.modifier(VOTRE, livre[VOTRE]);
  aller(VOTRE);
  phrasesReecrites(); compter();
});
$("scene").addEventListener("keydown", (e) => {
  const action = { ArrowLeft: () => feuilleter(-1), ArrowRight: () => feuilleter(1), " ": () => $("lire").click(), Enter: () => $("lire").click() }[e.key];
  if (action) { e.preventDefault(); action(); }
});
addEventListener("pagehide", () => arreter());

const theme = $("theme");
const nommer = () => { theme.textContent = racine.dataset.theme === "sombre" ? "Thème clair" : "Thème sombre"; };
theme.addEventListener("click", () => {
  const sombre = racine.dataset.theme !== "sombre";
  if (sombre) racine.dataset.theme = "sombre"; else delete racine.dataset.theme;
  try { localStorage.setItem(CLE, sombre ? "sombre" : "clair"); } catch { /* choix non retenu */ }
  scene?.theme(sombre); nommer();
});
nommer(); theme.hidden = false; $("commandes").hidden = false;
phrasesReecrites(); compter(); afficher();
dire("Livre d’exemple. Cliquez sur un mot pour lire à partir de lui. Glissez la page pour la tourner.");

/* ---- Scène, chargée après le texte ---- */
try {
  const { creerScene } = await import("./scene.js");
  await Promise.race([Promise.all(['700 40px "Space Grotesk"', '700 20px "Plus Jakarta Sans"'].map((f) => document.fonts.load(f))), new Promise((ok) => setTimeout(ok, 1500))]);
  const hote = $("scene");
  scene = creerScene(hote, livre, {
    calme, vitesse, noms: livre.map((c, i) => nomFichier(i, c.titre)),
    surMot: (i) => lire(i),
    surPage: (i) => { arreter("Lecture arrêtée."); aller(i, { deja: true }); },
    surPiste: (i) => { arreter(); aller(i); lire(); },
  });
  scene.theme(racine.dataset.theme === "sombre");
  hote.classList.add("prete");
  hote.tabIndex = 0;
  hote.setAttribute("role", "group");
  hote.setAttribute("aria-label", "Livre en 3D. Flèches gauche et droite : tourner les pages. Espace : écouter ou arrêter.");
  if (page) scene.aller(page);
  if (!lecture) scene.entree();
} catch (e) {
  console.info("Scène 3D indisponible, la page reste utilisable :", e.message);
  dire("La 3D n’est pas disponible ici. L’écoute, la vitesse et votre phrase fonctionnent quand même.");
}
