// À lancer depuis la racine du dépôt : node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { aDuTexte as aDuTexteVoix } from '../dependance/js/tts/decoupage.js';

const { aDuTexte, faireBilan, rangerChapitre } = createRequire(import.meta.url)('../dependance/js/bilan.js');

test('tous les chapitres obtenus : complet', () => {
    assert.deepEqual(faireBilan(['fait', 'fait']), { etat: 'complet', attendus: 2, obtenus: 2, manquants: [], vides: [] });
});

test('un chapitre en erreur : incomplet, et on sait lequel', () => {
    const bilan = faireBilan(['fait', 'erreur', 'fait', 'attente']);
    assert.equal(bilan.etat, 'incomplet');
    assert.deepEqual([bilan.obtenus, bilan.attendus, bilan.manquants], [2, 4, [1, 3]]);
});

test('aucun chapitre obtenu : échec, jamais une réussite', () => {
    assert.equal(faireBilan(['erreur', 'erreur']).etat, 'echec');
    assert.equal(faireBilan(['vide', 'vide']).etat, 'echec');
    assert.equal(faireBilan([]).etat, 'echec');
});

test('un chapitre sans texte est signalé, mais ne compte pas comme manquant', () => {
    const bilan = faireBilan(['fait', 'vide']);
    assert.deepEqual([bilan.etat, bilan.attendus, bilan.vides], ['complet', 1, [1]]);
});

test('un chapitre relancé prend sa place, sans doublon', () => {
    const chapitres = [{ index: 0, v: 1 }, { index: 2, v: 1 }];
    assert.deepEqual(rangerChapitre(rangerChapitre(chapitres, { index: 1, v: 1 }), { index: 2, v: 2 }),
        [{ index: 0, v: 1 }, { index: 1, v: 1 }, { index: 2, v: 2 }]);
});

test('le bilan et la voix jugent de la même façon ce qui est lisible', () => {
    for (const [texte, attendu] of [['', false], [null, false], ['* * * — …', false], ['Fin', true], ['12', true], ['日本', true]]) {
        assert.equal(aDuTexte(texte), attendu);
        assert.equal(aDuTexteVoix(texte), attendu);
    }
});
