/**
 * Bilan d'une conversion : compte les chapitres attendus et obtenus.
 * Séparé d'app.js pour être testé avec « node --test » (voir tests/).
 */
(function (racine) {
    /** Vrai s'il y a au moins une lettre ou un chiffre à lire. */
    const aDuTexte = (texte) => /[\p{L}\p{N}]/u.test(texte || '');

    /**
     * @param {string[]} etats état de chaque chapitre : 'fait', 'vide' (aucun texte à lire),
     *                         ou toute autre valeur ('attente', 'erreur') pour un chapitre manquant
     * @returns {{etat: 'complet'|'incomplet'|'echec', attendus: number, obtenus: number,
     *            manquants: number[], vides: number[]}}
     */
    function faireBilan(etats) {
        const indices = (filtre) => etats.flatMap((e, i) => filtre(e) ? [i] : []);
        const vides = indices(e => e === 'vide');
        const obtenus = indices(e => e === 'fait').length;
        const manquants = indices(e => e !== 'fait' && e !== 'vide');
        const etat = obtenus === 0 ? 'echec' : manquants.length ? 'incomplet' : 'complet';
        return { etat, attendus: etats.length - vides.length, obtenus, manquants, vides };
    }

    /** Ajoute un chapitre obtenu ; s'il existait déjà, le remplace. Garde l'ordre du livre. */
    function rangerChapitre(chapitres, nouveau) {
        return [...chapitres.filter(c => c.index !== nouveau.index), nouveau].sort((a, b) => a.index - b.index);
    }

    const Bilan = { aDuTexte, faireBilan, rangerChapitre };
    if (typeof module !== 'undefined' && module.exports) module.exports = Bilan;
    else racine.Bilan = Bilan;
})(typeof window !== 'undefined' ? window : globalThis);
