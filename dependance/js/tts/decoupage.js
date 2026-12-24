/**
 * Découpage du texte pour la voix (module partagé par la lecture à voix haute
 * et par la voix calculée dans la page). Aucune dépendance : testé avec « node --test ».
 */

const MAX_PHRASE = 350;

// Abréviations dont le point ne termine pas une phrase.
const ABREVIATIONS = /(?:^|[\s(«"'’])(?:M|MM|Mme|Mmes|Mlle|Mlles|Dr|Pr|St|Ste|Me|Mr|Mrs|Ms|cf|p|pp|av|vol|chap|fig|art|éd|[A-ZÀ-Ý])\.$/;

/** Vrai si le texte contient au moins une lettre ou un chiffre, donc quelque chose à lire. */
export function aDuTexte(texte) {
    return /[\p{L}\p{N}]/u.test(texte || '');
}

/** Coupe un texte trop long à une virgule, sinon à un espace, sinon à la limite. */
function couperLong(phrase, max) {
    const morceaux = [];
    let reste = phrase;
    while (reste.length > max) {
        const debut = reste.slice(0, max);
        let coupe = Math.max(debut.lastIndexOf(', '), debut.lastIndexOf('; '), debut.lastIndexOf(': ')) + 1;
        if (coupe < max / 3) coupe = debut.lastIndexOf(' ');
        if (coupe < max / 3) coupe = max;
        morceaux.push(reste.slice(0, coupe).trim());
        reste = reste.slice(coupe).trim();
    }
    if (reste) morceaux.push(reste);
    return morceaux;
}

/**
 * Découpe un texte en phrases courtes.
 * @returns {{texte: string, finParagraphe: boolean}[]}
 */
export function decouperEnPhrases(texte, max = MAX_PHRASE) {
    const resultat = [];
    const paragraphes = (texte || '')
        .replace(/\r\n?/g, '\n')
        .split(/\n\s*\n/)
        // Un simple retour à la ligne ne sépare que si la suite commence comme une nouvelle phrase
        .flatMap(p => p.split(/(?<=[.!?…:»"”])\s*\n\s*(?=[\p{Lu}\p{N}«"“—–-])|(?<=^[^\n]{1,60})\n\s*(?=[\p{Lu}«“—–])/u));

    for (const brut of paragraphes) {
        const paragraphe = brut.replace(/\s+/g, ' ').trim();
        if (!aDuTexte(paragraphe)) continue;

        const phrases = [];
        let courante = '';
        for (const bout of paragraphe.split(/(?<=[.!?…]["”»)]?)\s+(?![»”)?!;:])/u)) {
            courante = courante ? `${courante} ${bout}` : bout;
            if (ABREVIATIONS.test(courante)) continue;
            phrases.push(courante);
            courante = '';
        }
        if (courante) phrases.push(courante);

        const lisibles = phrases.flatMap(p => couperLong(p, max)).filter(aDuTexte);
        lisibles.forEach((p, i) => resultat.push({ texte: p, finParagraphe: i === lisibles.length - 1 }));
    }
    return resultat;
}

function romainVersNombre(romain) {
    const valeurs = { I: 1, V: 5, X: 10 };
    let total = 0;
    for (let i = 0; i < romain.length; i++) {
        const v = valeurs[romain[i]];
        total += v < (valeurs[romain[i + 1]] || 0) ? -v : v;
    }
    return total;
}

const ORDINAUX = ['', 'unième', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième',
    'huitième', 'neuvième', 'dixième', 'onzième', 'douzième', 'treizième', 'quatorzième', 'quinzième',
    'seizième', 'dix-septième', 'dix-huitième', 'dix-neuvième'];

/** « 19 » → « dix-neuvième », jusqu'à 39 ; au-delà, null. */
function ordinal(n) {
    if (n < 2 || n > 39) return null;
    if (n < 20) return ORDINAUX[n];
    const [dizaine, seule] = n < 30 ? ['vingt', 'vingtième'] : ['trente', 'trentième'];
    if (n % 10 === 0) return seule;
    return n % 10 === 1 ? `${dizaine} et unième` : `${dizaine}-${ORDINAUX[n % 10]}`;
}

/** Réécrit ce que le moteur de prononciation lit mal en français. */
export function normaliserFrancais(texte) {
    return texte
        .replace(/[’ʼ]/g, "'")
        .replace(/[*_#|~<>]/g, ' ')
        .replace(/\bMM\.\s/g, 'Messieurs ')
        .replace(/\bM\.\s/g, 'Monsieur ')
        .replace(/\bMme\b\.?/g, 'Madame')
        .replace(/\bMlle\b\.?/g, 'Mademoiselle')
        .replace(/\bDr\b\.?/g, 'Docteur')
        .replace(/\bn°\s*/gi, 'numéro ')
        .replace(/(?<![\p{L}])(\p{Lu})\.\s?(?=\p{Lu})/gu, '$1 ')  // initiales : J. R. R. Tolkien
        .replace(/([sz])-y(?![\p{L}])/gu, '$1 zi')
        .replace(/(?<![\p{L}\p{N}])(X{0,3}(?:IX|IV|V?I{0,3}))(e|ème)?(?![\p{L}\p{N}])/gu,
            (tout, romain, suffixe) => romain.length > 1 || (romain && suffixe) ? `${romainVersNombre(romain)}${suffixe ? 'e' : ''}` : tout)
        .replace(/(?<![\p{L}\p{N}])(\d{1,2})(?:e|ème)(?![\p{L}\p{N}])/gu, (tout, n) => ordinal(Number(n)) || tout);
}

/**
 * Sépare une phrase en propositions, avec le signe de ponctuation que la voix doit entendre.
 * @returns {{texte: string, signe: string}[]}
 */
export function decouperEnPropositions(phrase) {
    const signes = { '…': '.', '—': ',', '–': ',', '(': ',', ')': ',' };
    const resultat = [];
    let courant = '';
    for (const bout of phrase.split(/([,;:.!?…]+(?=[\s"”»)]|$)|\s[—–-]+\s|[()])/u)) {
        const signe = bout.trim()[0];
        if (/^[,;:.!?…()—–]/.test(bout.trim()) || /^\s-+\s$/.test(bout)) {
            const net = signes[signe] || (signe === '-' ? ',' : signe);
            if (aDuTexte(courant)) resultat.push({ texte: courant.trim(), signe: net });
            else if (resultat.length && '.!?'.includes(net)) resultat[resultat.length - 1].signe = net;
            courant = '';
        } else {
            courant += bout;
        }
    }
    if (aDuTexte(courant)) resultat.push({ texte: courant.trim(), signe: '.' });
    else if (resultat.length && ',;:'.includes(resultat[resultat.length - 1].signe)) resultat[resultat.length - 1].signe = '.';
    return resultat;
}
