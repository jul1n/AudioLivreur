/**
 * Lecture à voix haute par les voix du navigateur (Web Speech API), pour la version web.
 * Un navigateur ne permet pas d'enregistrer ces voix : ce client lit, il ne crée aucun fichier.
 */
class WebSpeechTtsClient {
    constructor() {
        this.synth = window.speechSynthesis;
        this.lecture = null;
    }

    /**
     * Voix de la langue demandée, celles de l'appareil d'abord. « enLigne » signale une voix pour
     * laquelle le navigateur envoie (ou peut envoyer) le texte lu à son fournisseur.
     */
    getVoices(locale = "fr") {
        const toutes = this.synth ? this.synth.getVoices() : [];
        const langue = locale.split('-')[0].toLowerCase();
        const locales = toutes.filter(v => v.localService === true);
        let choix = toutes.filter(v => v.lang.toLowerCase().replace('_', '-').startsWith(langue))
            .sort((a, b) => Number(b.localService) - Number(a.localService));

        // Aucune voix pour cette langue : proposer celles de l'appareil
        if (choix.length === 0) choix = locales;

        if (choix.length === 0) {
            return [{ ShortName: "default", LocalName: window.t('voice_default'), Locale: locale, enLigne: true }];
        }
        return choix.map(v => ({
            ShortName: v.name,
            LocalName: `${v.name.replace(/Microsoft|Online|\(Natural\)|Google/gi, '').trim()} (${v.lang})`
                + (v.localService ? '' : ` ☁️ ${window.t('voix_en_ligne')}`),
            Locale: v.lang,
            enLigne: v.localService !== true
        }));
    }

    async testVoice(text, options = {}) {
        return this.lire(text, options);
    }

    arreter() {
        if (this.lecture) this.lecture.arretee = true;
        this.lecture = null;
        this.synth?.cancel();
    }

    /**
     * Lit un texte phrase par phrase : plusieurs navigateurs coupent les longs textes en route.
     * La promesse est tenue à la fin de la lecture, et rejetée (AbortError) si on l'arrête.
     */
    async lire(text, options = {}) {
        if (!this.synth) throw new Error("Web Speech API");
        const { decouperEnPhrases } = await import(new URL('js/tts/decoupage.js?v=0.10.0', document.baseURI).href);
        this.arreter();
        const lecture = this.lecture = { arretee: false };
        for (const phrase of decouperEnPhrases(text, 200)) {
            if (lecture.arretee) throw new DOMException('Arrêt', 'AbortError');
            await this._direPhrase(phrase.texte, options, lecture);
        }
    }

    _direPhrase(texte, options, lecture) {
        return new Promise((resolve, reject) => {
            const enonce = lecture.enonce = new SpeechSynthesisUtterance(texte);
            const voix = this.synth.getVoices().find(v => v.name === options.voice);
            if (voix) { enonce.voice = voix; enonce.lang = voix.lang; }
            else if (options.langue) enonce.lang = options.langue;
            enonce.rate = Math.max(0.5, Math.min(2, 1 + (options.rate || 0) / 100));
            enonce.pitch = Math.max(0, Math.min(2, 1 + (options.pitch || 0) / 100));
            enonce.onend = () => lecture.arretee ? reject(new DOMException('Arrêt', 'AbortError')) : resolve();
            enonce.onerror = (e) => reject(lecture.arretee || e.error === 'canceled' || e.error === 'interrupted'
                ? new DOMException('Arrêt', 'AbortError') : new Error(e.error));
            this.synth.speak(enonce);
        });
    }
}

window.WebSpeechTtsClient = WebSpeechTtsClient;
