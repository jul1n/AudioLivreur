/**
 * Voix calculée dans la page (version web) : vrais fichiers MP3, sans serveur.
 * Le modèle n'est téléchargé qu'après l'accord de l'utilisateur (voir app.js), puis gardé
 * dans le navigateur. Le texte du livre ne quitte pas l'appareil.
 */
class VoixPageClient {
    // Modèle Piper « siwis », français : enregistrements SIWIS (CC BY 4.0), affiné depuis une
    // voix Hi-Fi TTS (CC BY 4.0). L'adresse fige une version précise ; l'empreinte est vérifiée.
    static MODELES = {
        fr: {
            id: 'page_fr_FR-siwis-medium',
            nom: 'Siwis',
            url: 'https://huggingface.co/rhasspy/piper-voices/resolve/97f2183611472245675bc257b5849a85ad0e853e/fr/fr_FR/siwis/medium/fr_FR-siwis-medium.onnx',
            sha256: 'b1d946fd68d0347155fa59bce0a018924abbef3c1561181db45ca463d83963ef',
            octets: 63221984,
            config: 'assets/voix/fr_FR-siwis-medium.json'
        }
    };
    static CACHE = 'audiolivreur-voix';
    static MO_A_TELECHARGER = 68;  // modèle 63 Mo + moteur 5 Mo

    static estDisponible() {
        return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined'
            && typeof DecompressionStream !== 'undefined' && !!window.crypto?.subtle;
    }

    static modele(voix) {
        return Object.values(this.MODELES).find(m => m.id === voix) || null;
    }

    static async estTelechargee(voix) {
        const cache = window.caches && await caches.open(this.CACHE).catch(() => null);
        return !!(cache && await cache.match(this.modele(voix)?.url));
    }

    static async supprimer() {
        return window.caches ? caches.delete(this.CACHE) : false;
    }

    /**
     * Nombre de chapitres calculés en même temps. Chaque calcul occupe un cœur et environ
     * 300 Mo de mémoire : on reste prudent, surtout sur téléphone.
     */
    static calculsSimultanes() {
        const coeurs = navigator.hardwareConcurrency || 2;
        const memoire = navigator.deviceMemory || 4;
        if (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || coeurs < 4 || memoire < 4) return 1;
        return 2;  // mesuré : un troisième calcul n'accélère plus rien
    }

    constructor() {
        this.numero = 0;
        this.moteurs = [];
        this.frequence = 0;
    }

    _nouveauMoteur() {
        // Un worker créé depuis un blob hérite de la politique de sécurité de la page ;
        // chargé directement, il n'en aurait aucune (GitHub Pages n'envoie pas d'en-tête).
        const module = new URL('js/tts/voixPage.worker.js?v=0.10.0', document.baseURI).href;
        const adresse = URL.createObjectURL(new Blob([`import ${JSON.stringify(module)};`], { type: 'text/javascript' }));
        const moteur = { worker: new Worker(adresse, { type: 'module' }), attentes: new Map(), pret: null };
        moteur.worker.onmessage = ({ data }) => {
            const attente = moteur.attentes.get(data.id);
            if (!attente) return;
            if (data.type === 'telechargement') { attente.suivi?.(data.recu, data.total); return; }
            moteur.attentes.delete(data.id);
            if (data.type === 'fini') attente.resolve(data.resultat);
            else attente.reject(Object.assign(new Error(data.message), { name: data.nom }));
        };
        moteur.worker.onerror = (e) => {
            e.preventDefault?.();
            this._arreterMoteur(moteur, new Error(window.t('voix_page_err_moteur')));
        };
        this.moteurs.push(moteur);
        return moteur;
    }

    _arreterMoteur(moteur, raison) {
        moteur.worker.terminate();
        this.moteurs = this.moteurs.filter(m => m !== moteur);
        const attentes = [...moteur.attentes.values()];
        moteur.attentes.clear();
        attentes.forEach(a => a.reject(raison));
    }

    /** Arrête tout de suite les calculs et le téléchargement en cours, et libère la mémoire. */
    arreter() {
        [...this.moteurs].forEach(m => this._arreterMoteur(m, new DOMException('Annulé', 'AbortError')));
    }

    _demander(moteur, message, suivi) {
        const id = ++this.numero;
        return new Promise((resolve, reject) => {
            moteur.attentes.set(id, { resolve, reject, suivi });
            moteur.worker.postMessage({ ...message, id });
        });
    }

    /** Charge la voix dans un moteur, une seule fois ; un échec laisse la possibilité de réessayer. */
    _charger(moteur, voix, suivi) {
        if (!moteur.pret) {
            const modele = VoixPageClient.modele(voix);
            moteur.pret = this._demander(moteur, {
                type: 'charger',
                modele: { ...modele, config: new URL(modele.config, document.baseURI).href }
            }, suivi).then(({ frequence }) => { this.frequence = frequence; });
            moteur.pret.catch(() => { moteur.pret = null; });
        }
        return moteur.pret;
    }

    /** Télécharge la voix si besoin et la prépare. */
    async preparer(voix, suivi) {
        await this._charger(this.moteurs[0] || this._nouveauMoteur(), voix, suivi);
    }

    async _moteurLibre(voix) {
        const libre = this.moteurs.find(m => m.attentes.size === 0 && !m.reserve);
        // Un moteur de plus relit la voix gardée sur l'appareil ; il ne la télécharge jamais une seconde fois
        const moteur = libre || (this.moteurs.length === 0 || await VoixPageClient.estTelechargee(voix)
            ? this._nouveauMoteur() : this.moteurs[0]);
        moteur.reserve = true;
        return moteur;
    }

    /** Son de transition, converti à la fréquence de la voix pour former un MP3 homogène. */
    async _transition(type) {
        const silence = new Float32Array(Math.round(this.frequence * 1.5));
        if (type === 'silence') return silence;
        if (!/^chime\d+$/.test(type || '')) return null;
        const reponse = await fetch(`assets/sounds/${type}.mp3`);
        if (!reponse.ok) return silence;
        const son = await new OfflineAudioContext(1, 1, this.frequence).decodeAudioData(await reponse.arrayBuffer());
        const fin = new Float32Array(silence.length + son.length);
        fin.set(son.getChannelData(0), silence.length);
        return fin;
    }

    /** @returns {Promise<Blob>} le chapitre en MP3 */
    async synthesize(texte, options = {}) {
        const moteur = await this._moteurLibre(options.voice);
        try {
            await this._charger(moteur, options.voice);
            const { blob, duree } = await this._demander(moteur, {
                type: 'synthetiser',
                texte,
                vitesse: Math.max(0.5, Math.min(2, 1 + (options.rate || 0) / 100)),
                fin: await this._transition(options.transition).catch(() => null)
            });
            if (!(duree > 0) || blob.size < 500) throw new Error(window.t('voix_page_err_moteur'));
            return blob;
        } finally {
            moteur.reserve = false;
        }
    }

    /** Fait entendre une phrase d'essai. */
    async testVoice(texte, options = {}) {
        const audio = new Audio(URL.createObjectURL(await this.synthesize(texte, options)));
        await audio.play();
    }
}

window.VoixPageClient = VoixPageClient;
