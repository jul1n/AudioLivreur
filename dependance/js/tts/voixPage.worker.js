/**
 * Voix calculée dans la page, sans serveur : le texte du livre ne quitte pas l'appareil.
 *
 *   texte → phonèmes (eSpeak NG) → son (modèle Piper, ONNX Runtime) → MP3 (lamejs)
 *
 * Tourne dans un « worker » pour ne pas figer la page. Ce worker est créé depuis un blob
 * (voir voixPage.js) : il hérite ainsi de la politique de sécurité de la page.
 */
import creerEspeak from '../vendor/espeak-ng/espeak-ng.js';
import * as ort from '../vendor/onnxruntime-web-1.31.1/ort.wasm.bundle.min.js';
import { Mp3Encoder } from '../vendor/lamejs-1.2.7/lamejs.js';
import { decouperEnPhrases, decouperEnPropositions, normaliserFrancais } from './decoupage.js';

const WASM_GZ = new URL('../vendor/onnxruntime-web-1.31.1/ort-wasm-simd-threaded.wasm.gz', import.meta.url);
const CACHE = 'audiolivreur-voix';
const MP3_KBPS = 56;
const PAUSE_PHRASE = 0.25;       // secondes
const PAUSE_PARAGRAPHE = 0.55;

let voix = null;                 // { session, espeak, config, id }

const enHexa = (tampon) => [...new Uint8Array(tampon)].map(o => o.toString(16).padStart(2, '0')).join('');

/** Télécharge le modèle en suivant l'avancement, vérifie son empreinte, puis le garde sur l'appareil. */
async function obtenirModele({ url, sha256, octets }, avancement) {
    const cache = await caches.open(CACHE).catch(() => null);
    const garde = cache && await cache.match(url);
    if (garde) {
        const tampon = await garde.arrayBuffer();
        if (tampon.byteLength === octets) return tampon;
        await cache.delete(url);
    }

    const reponse = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    const lecteur = reponse.body.getReader();
    const donnees = new Uint8Array(octets);
    let recu = 0;
    for (;;) {
        const { done, value } = await lecteur.read();
        if (done) break;
        if (recu + value.length > octets) throw new Error('taille inattendue');
        donnees.set(value, recu);
        recu += value.length;
        avancement(recu, octets);
    }
    if (recu !== octets || enHexa(await crypto.subtle.digest('SHA-256', donnees)) !== sha256) {
        throw new Error('fichier reçu incomplet ou modifié');
    }
    // Un appareil sans place disponible peut quand même utiliser la voix pour cette fois
    if (cache) await cache.put(url, new Response(donnees)).catch(() => {});
    return donnees.buffer;
}

async function charger(modele, avancement) {
    if (voix && voix.id === modele.id) return;
    const [wasm, config, tampon, espeak] = await Promise.all([
        fetch(WASM_GZ).then(async r => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            // Un hébergeur peut livrer le fichier déjà décompressé : on regarde ses premiers octets
            const octets = await r.arrayBuffer();
            const [x, y] = new Uint8Array(octets, 0, 2);
            if (x !== 0x1f || y !== 0x8b) return octets;
            return new Response(new Blob([octets]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        }),
        fetch(modele.config).then(r => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.json();
        }),
        obtenirModele(modele, avancement),
        creerEspeak()
    ]);
    ort.env.wasm.wasmBinary = wasm;
    ort.env.wasm.numThreads = 1;  // plusieurs fils demanderaient des en-têtes que GitHub Pages n'envoie pas
    const session = await ort.InferenceSession.create(new Uint8Array(tampon), { executionProviders: ['wasm'] });
    const moteur = new espeak.eSpeakNGWorker();
    moteur.set_voice(config.espeak.voice, config.espeak.voice, 0, 0, 0);
    voix = { id: modele.id, session, espeak, moteur, config };
}

function phonemes(texte) {
    const { espeak, moteur } = voix;
    const memoire = espeak.HEAPU8;
    let pos = moteur.convert_to_phonemes(texte, true).ptr;
    const debut = pos;
    while (memoire[pos]) pos++;
    return new TextDecoder().decode(memoire.slice(debut, pos))
        .replace(/\([a-z-]+\)/g, '')     // changements de langue signalés par eSpeak
        .replace(/_/g, '')
        .replace(/\s*\|\s*/g, ' ')
        .trim();
}

function versIdentifiants(phrase) {
    const table = voix.config.phoneme_id_map;
    const suite = decouperEnPropositions(normaliserFrancais(phrase))
        .map(p => phonemes(p.texte) + p.signe).join(' ').normalize('NFD');
    const ids = [...table['^'], ...table['_']];
    let utiles = 0;
    for (let i = 0; i < suite.length; i++) {
        const double = suite.slice(i, i + 2);  // diphtongues notées par un seul identifiant
        const id = table[double.length === 2 ? double : ''] || table[suite[i]];
        if (!id) continue;
        if (id === table[double]) i++;
        ids.push(...id, ...table['_']);
        utiles++;
    }
    ids.push(...table['$']);
    return utiles > 1 ? ids : null;
}

async function parler(ids, vitesse) {
    const { session, config } = voix;
    const { noise_scale, length_scale, noise_w } = config.inference;
    const entrees = {
        input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
        input_lengths: new ort.Tensor('int64', BigInt64Array.of(BigInt(ids.length)), [1]),
        scales: new ort.Tensor('float32', Float32Array.of(noise_scale, length_scale / vitesse, noise_w), [3])
    };
    const sorties = await session.run(entrees);
    const sortie = sorties[session.outputNames[0]];
    const son = Float32Array.from(sortie.data);
    sortie.dispose?.();
    return son;
}

async function synthetiser({ texte, vitesse, fin }) {
    const frequence = voix.config.audio.sample_rate;
    const encodeur = new Mp3Encoder(1, frequence, MP3_KBPS);
    const morceaux = [];
    let echantillons = 0;
    const ajouter = (son) => {
        const pcm = new Int16Array(son.length);
        for (let i = 0; i < son.length; i++) pcm[i] = Math.max(-1, Math.min(1, son[i])) * 32767;
        const mp3 = encodeur.encodeBuffer(pcm);
        if (mp3.length) morceaux.push(new Uint8Array(mp3));
        echantillons += son.length;
    };

    const phrases = decouperEnPhrases(texte);
    let parole = 0;
    for (let i = 0; i < phrases.length; i++) {
        const ids = versIdentifiants(phrases[i].texte);
        if (ids) {
            const son = await parler(ids, vitesse);
            if (!son.length || !son.every(Number.isFinite)) throw new Error('la voix n\'a produit aucun son');
            ajouter(son);
            parole += son.length;
            ajouter(new Float32Array(Math.round(frequence * (phrases[i].finParagraphe ? PAUSE_PARAGRAPHE : PAUSE_PHRASE))));
        }
    }
    if (!parole) throw new Error('aucun texte lisible');
    if (fin) ajouter(fin);
    const reste = encodeur.flush();
    if (reste.length) morceaux.push(new Uint8Array(reste));
    return { blob: new Blob(morceaux, { type: 'audio/mpeg' }), duree: echantillons / frequence };
}

// Les demandes passent une par une : un seul calcul à la fois.
let file = Promise.resolve();
onmessage = ({ data }) => {
    file = file.then(async () => {
        try {
            if (data.type === 'charger') {
                await charger(data.modele, (recu, total) => postMessage({ type: 'telechargement', id: data.id, recu, total }));
                postMessage({ type: 'fini', id: data.id, resultat: { frequence: voix.config.audio.sample_rate } });
            } else if (data.type === 'synthetiser') {
                postMessage({ type: 'fini', id: data.id, resultat: await synthetiser(data) });
            }
        } catch (e) {
            postMessage({ type: 'erreur', id: data.id, nom: e?.name || 'Error', message: e?.message || String(e) });
        }
    });
};
