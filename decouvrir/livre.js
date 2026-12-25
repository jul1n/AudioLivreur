// Découpage du texte. Le découpage en phrases et la réécriture sont ceux de
// l'application : le module est importé tel quel depuis js/tts/decoupage.js.
import { decouperEnPhrases, normaliserFrancais, aDuTexte } from "../js/tts/decoupage.js?v=0.10.0";

// Mêmes valeurs que js/tts/voixPage.worker.js
export const PAUSE_PHRASE = 0.25, PAUSE_PARAGRAPHE = 0.55, MP3_KBPS = 56;
// Estimation propre à cette page : durée d'une lettre et d'un mot à la vitesse normale.
const LETTRE = 0.062, MOT = 0.05;

/** Hauteur d'une barre : les voyelles portent la voix, les consonnes la coupent. C'est un dessin, pas une mesure. */
function relief(lettre, i) {
  const c = lettre.normalize("NFD")[0].toLowerCase(), hasard = ((c.charCodeAt(0) * 37 + i * 53) % 17) / 17;
  if ("aeiouy".includes(c)) return 0.62 + 0.38 * hasard;
  if ("lmnrjvz".includes(c)) return 0.34 + 0.24 * hasard;
  return 0.12 + 0.24 * hasard;
}

/** Texte → phrases, puis mots avec les lettres envoyées à la voix. */
export function analyser(texte) {
  const mots = [];
  const phrases = decouperEnPhrases(texte).map(({ texte: phrase, finParagraphe }, p) => {
    const premier = mots.length;
    let suite = "";
    for (const m of phrase.matchAll(/\S+/g)) {
      const dernier = mots.length > premier ? mots.at(-1) : null;
      if (!aDuTexte(m[0])) { // ponctuation seule : elle accompagne un mot, sans faire de son
        if (/^[«“(—–-]/.test(m[0]) || !dernier) suite += `${m[0]}\u00a0`; else dernier.texte += `\u00a0${m[0]}`;
        continue;
      }
      const dit = [...normaliserFrancais(`${m[0]} `)].filter(aDuTexte);
      mots.push({ dit: normaliserFrancais(`${m[0]} `).trim(), texte: suite + m[0], debut: m.index, phrase: p, barres: dit.map((l, i) => relief(l, i + m.index)), duree: MOT + LETTRE * dit.length });
      suite = "";
    }
    return { texte: phrase, dit: normaliserFrancais(phrase).replace(/\s+/g, " ").trim(), finParagraphe, premier, dernier: mots.length - 1 };
  });
  return { texte, phrases, mots };
}

/** Début de chaque mot et durée totale. La vitesse presse les mots, jamais les pauses : comme dans l'application. */
export function chronologie({ phrases, mots }, vitesse) {
  const debuts = [];
  let t = 0;
  for (const p of phrases) {
    for (let i = p.premier; i <= p.dernier; i++) { debuts.push(t); t += mots[i].duree / vitesse; }
    t += p.finParagraphe ? PAUSE_PARAGRAPHE : PAUSE_PHRASE;
  }
  return { debuts, duree: t };
}

/** L'application compte 150 mots par minute pour annoncer la durée d'un livre (js/app.js). */
export const minutes = (mots, vitesse = 1) => mots / 150 / vitesse;

/** Même règle de nom que l'application : numéro sur trois chiffres, titre sans ponctuation. */
export const nomFichier = (i, titre) => `${String(i + 1).padStart(3, "0")}_${titre.replace(/[^\p{L}\p{N}\s-]/gu, "").trim()}.mp3`;
