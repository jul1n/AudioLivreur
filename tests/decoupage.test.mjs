import test from 'node:test';
import assert from 'node:assert/strict';
import { decouperEnPhrases, decouperEnPropositions, normaliserFrancais } from '../dependance/js/tts/decoupage.js';

const textes = (t, max) => decouperEnPhrases(t, max).map(p => p.texte);

test('découpe en phrases sans couper après une abréviation', () => {
    assert.deepEqual(textes('M. Durand dort. Il rêve !'), ['M. Durand dort.', 'Il rêve !']);
});

test('aucun mot perdu, même dans une phrase très longue', () => {
    const texte = Array.from({ length: 300 }, (_, i) => `mot${i}`).join(' ') + '.';
    const morceaux = textes(texte, 120);
    assert.ok(morceaux.every(m => m.length <= 120));
    assert.equal(morceaux.join(' '), texte);
});

test('marque les fins de paragraphe et saute les séparateurs', () => {
    assert.deepEqual(decouperEnPhrases('Un. Deux.\n\n* * *\n\nTrois.').map(p => p.finParagraphe), [false, true, true]);
    assert.deepEqual(decouperEnPhrases('* * *'), []);
});

test('réécrit ce que la voix lit mal', () => {
    assert.equal(normaliserFrancais('M. Durand, Mme Lune, n° 4'), 'Monsieur Durand, Madame Lune, numéro 4');
    assert.equal(normaliserFrancais('au XIXe siècle'), 'au dix-neuvième siècle');
    assert.equal(normaliserFrancais('Louis XIV et le 21e jour'), 'Louis 14 et le vingt et unième jour');
    assert.equal(normaliserFrancais('Il a dit : I'), 'Il a dit : I');
});

test('garde la ponctuation que la voix doit entendre', () => {
    assert.deepEqual(decouperEnPropositions('Tu viens, oui ?'), [{ texte: 'Tu viens', signe: ',' }, { texte: 'oui', signe: '?' }]);
});
