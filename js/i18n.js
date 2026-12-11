/**
 * Traductions d'AudioLivreur.
 * Le français et l'anglais sont inclus ici (langue par défaut et langue de secours) ;
 * les autres langues sont dans js/i18n/<code>.js et ne sont chargées que si elles sont choisies.
 */
const translations = window.AUDIOLIVREUR_I18N = Object.assign(window.AUDIOLIVREUR_I18N || {}, {
    fr: {
 "nav_local": "🚀 Moteur Local Activé",
 "nav_install": "Installer App",
 "hero_badge": "⚡ STUDIO DE SYNTHÈSE VOCALE",
 "hero_title": "Donnez de la voix à vos bouquins !",
 "hero_subtitle": "Transformez facilement vos fichiers EPUB, PDF et DOCX en véritables livres audio grâce aux voix neuronales de Microsoft.",
 "settings_title": "Réglages de Synthèse",
 "format_label": "Format de Sortie",
 "format_mp3": "MP3",
 "format_mp3_hint": "Rapide & Léger",
 "format_m4b": "M4B",
 "format_m4b_hint": "Fichier Unique",
 "format_hint_text": "⚡ <strong>Le Choix des Boss (MP3) :</strong> Rapide comme l'éclair ! Ton PC/Mac/Phone reste au frais et ta batterie te dira merci. 🚀",
 "format_m4b_hint_text": "🔥 <strong>Mode M4B Unique (Attention !) :</strong> Votre navigateur va faire un travail colossal pour tout fusionner. Peut transformer votre PC ou smartphone en radiateur ! 🏋️‍♂️🔥",
 "lang_label": "Langue du Livre",
 "voice_label": "Voix Neuronale",
 "speed_label": "Vitesse de génération (Threads)",
 "speed_1": "🐢 1 (Mode Tortue / Ultra-Sûr)",
 "speed_2": "🚴 2 (Tranquille Pilou)",
 "speed_5": "🚀 5 (Vitesse de Croisière)",
 "speed_10": "⚡ 10 (Recommandé / Turbo)",
 "speed_20": "🔥 20 (Mode Supersonique Extrême !)",
 "transition_label": "Transition Sonore",
 "trans_none": "🚫 Sans transition (Enchaînement direct)",
 "trans_silence": "🤫 1.5s de silence profond",
 "trans_chime1": "🔔 Clochette 1 (Cristalline & Douce)",
 "trans_chime2": "✨ Clochette 2 (Aérienne & Zen)",
 "trans_chime3": "🎶 Clochette 3 (Profonde & Majestueuse)",
 "test_voice_btn": "Tester la Voix",
 "rate_label": "Vitesse de Lecture",
 "pitch_label": "Hauteur (Pitch)",
 "dz_title": "Glissez-déposez votre livre ici",
 "dz_formats": "Formats acceptés : <strong>EPUB, PDF, DOCX, TXT, MD</strong>",
 "dz_browse_btn": "Parcourir les fichiers",
 "book_title": "Titre de l'Audiobook",
 "book_author": "Auteur / Artiste",
 "stat_chapters": "chapitres",
 "stat_words": "mots",
 "stat_time_min": "min",
 "start_btn": "Lancer la Synthèse Vocale",
 "reset_btn": "Changer de livre",
 "chapters_label": "SOMMAIRE ET CHAPITRES DÉTECTÉS",
 "chapter_default": "Chapitre",
 "prog_title": "⚡ Synthèse Vocale en cours...",
 "cancel_btn": "Annuler",
 "prog_init": "Initialisation...",
 "metric_words": "MOTS TRAITÉS",
 "metric_speed": "VITESSE",
 "metric_speed_val": "mots/sec",
 "metric_eta": "TEMPS RESTANT",
 "console_info_ready": "[INFO] Prêt pour la génération locale.",
 "fin_title": "Audiobook Synthétisé avec Succès !",
 "fin_desc": "Tous les chapitres ont été générés directement sur votre navigateur.",
 "save_audio_btn": "Sauvegarder l'Audiobook",
 "save_zip_btn": "Télécharger en MP3 (.zip)",
 "save_txt_btn": "Sauvegarder Texte (.txt)",
 "new_conv_btn": "Convertir un autre livre",
 "footer_text": "Créé en Python 🐍 et JavaScript par <strong>Julien</strong>",
 "demo_banner_title": "🌐 Version Web Allégée • Voix Système",
 "demo_banner_desc": "Vous écoutez actuellement les voix (parfois un peu robotiques 🤖) de votre navigateur. Envie de la magie des voix neuronales Microsoft HD et d'une vitesse turbo (x20) ? Passez du côté obscur (ou juste sur l'App Desktop) !",
 "demo_banner_btn": "🚀 Télécharger l'App",
 "voice_local_label": "🎤 Voix Système Locales",
 "mode_web_label": "⚡ Mode Web (Canal Unique)",
 "mode_web_desc": "🔉 1 flux audio en direct. Jusqu'à 20 processus parallèles avec l'App Desktop !",
 "voice_default": "Voix Système (Par Défaut)",
 "top_demo_badge": "🌐 Démo Web • Voix Système",
 "ft_how": "Comment ça marche ?",
 "ft_privacy": "Confidentialité",
 "ft_contact": "Contact",
 "ft_credits": "Crédits",
 "msg_format_changed": "Format de sortie défini sur {fmt}",
 "msg_file_read_err": "Erreur lors de la lecture del fichier",
 "msg_unsupported": "Format de fichier non pris en charge.",
 "msg_book_empty": "Le livre est vide ou le texte n'a pas pu être extrait.",
 "msg_parsing": "Analyse et extraction du texte...",
 "msg_book_ready": "Livre chargé avec succès ! {chapters} chapitres, {words} mots.",
 "msg_test_voice": "Ceci est un test de la voix sélectionnée.",
 "msg_start_synth": "🚀 Démarrage de la synthèse vocale pour '{title}'...",
 "msg_chap_progress": "Synthèse Chapitre {i}/{total} : {funny}",
 "msg_chap_err": "❌ Erreur au chapitre {i} : {err}",
 "msg_chap_done": "✅ Chapitre {i}/{total} converti ({words} mots)",
 "msg_cancel_req": "⚠️ Annulation demandée... Arrêt des traitements.",
 "msg_synth_success": "🎉 Synthèse terminée avec succès ! Préparez vos écouteurs !",
 "msg_synth_success_log": "✨ Conversion et assemblage terminés avec succès !",
 "msg_zip_gen": "Génération de l'archive ZIP en cours...",
 "msg_downloading": "Téléchargement en cours...",
 "msg_dl_success": "✅ Téléchargement terminé !",
 "funny_1": "Chauffage des cordes vocales de l'IA... 🎤",
 "funny_2": "Préparation du café pour la voix neuronale... ☕",
 "funny_3": "Dépoussiérage des vieux parchemins... 📜",
 "funny_4": "Convocation des lutins liseurs d'audiobooks... 🧙‍♂️",
 "funny_5": "Nettoyage des lunettes de lecture... 👓",
 "funny_6": "Vérification que les chats ne marchent pas sur le clavier... 🐾",
 "funny_7": "Vérification des règles de grammaire (on fait de notre mieux !)... 🤓",
 "funny_8": "Conversion des mots en décibels de pur bonheur... 🎧",
 "funny_9": "Hydratation de l'IA avec de l'eau déminéralisée... 💧",
 "funny_10": "Réglage du volume jusqu'à 11... 🔊",
 "funny_11": "Répétition générale avant le grand oral... 🎭",
 "funny_12": "Inspiration profonde... et c'est parti ! 🌬️",
 "toast_test_playing": "Lecture audio en cours...",
 "toast_test_err": "Serveur temporairement indisponible. Réessayez.",
 "toast_lang_detected": "🌍 Langue détectée automatiquement : {lang}",
 "toast_parse_err": "Erreur d'analyse : {err}",
 "toast_file_err": "Impossible de lire le fichier : {err}",
 "toast_cache_cleared": "Cache vidé avec succès ! ({n} fichiers)",
 "modal_how_title": "📖 Comment ça marche ?",
 "modal_how_body": "<p style=\"font-size:1.05rem; font-weight:600;\">Bonjour ! Bienvenue sur AudioLivreur 👋 Transformer un livre en livre audio n'a jamais été aussi simple :</p>             <div style=\"display:flex; flex-direction:column; gap:0.8rem; margin-top:0.4rem;\">                 <div style=\"background:var(--bg-main); border:2px solid var(--border-black); padding:0.8rem 1rem; border-radius:10px;\">                     <strong>1. 📁 Déposez votre livre :</strong> Glissez votre fichier (EPUB, PDF, Word, TXT...). L'app extrait le texte et les chapitres instantanément.                 </div>                 <div style=\"background:var(--bg-main); border:2px solid var(--border-black); padding:0.8rem 1rem; border-radius:10px;\">                     <strong>2. 🎙️ Choisissez le style vocal :</strong> Sélectionnez la voix locale, le format (MP3 ou M4B) et ajustez la vitesse de lecture.                 </div>                 <div style=\"background:var(--bg-main); border:2px solid var(--border-black); padding:0.8rem 1rem; border-radius:10px;\">                     <strong>3. 🎧 Magie en direct !</strong> La voix est générée par votre navigateur. Téléchargez vos fichiers audio et profitez de votre livre partout !                 </div>             </div>",
 "modal_legal_title": "🔒 Traitement Local & Respect de la Vie Privée",
 "modal_legal_body": "<p>Votre vie privée est notre priorité. <strong>Vos documents ne quittent jamais votre appareil.</strong></p><ul style=\"margin-left:1.2rem; margin-top:0.8rem; display:flex; flex-direction:column; gap:0.4rem;\"><li>📄 L'extraction du texte se fait <strong>100% localement</strong> dans votre navigateur.</li><li>🔊 La synthèse vocale utilise les <strong>voix système installées</strong> sur votre appareil (aucune requête réseau).</li><li>💾 Aucun fichier n'est envoyé sur un serveur tiers.</li><li>🚀 Pour des voix neuronales Microsoft HD, téléchargez l'App Desktop qui utilise l'API Azure de façon sécurisée.</li></ul>",
 "modal_contact_title": "⚡ Contacter le Créateur",
 "modal_contact_body": "<p>Ce projet est développé avec ❤️ par <strong>Julien</strong>.</p><ul style=\"margin-left:1.2rem; margin-top:0.8rem; display:flex; flex-direction:column; gap:0.5rem;\"><li>🐙 <a href=\"https://github.com/jul1n/AudioLivreur\" target=\"_blank\" style=\"color:var(--accent-blue);\">GitHub : jul1n/AudioLivreur</a></li><li>🐛 Bugs et suggestions : ouvrez une <strong>Issue</strong> sur GitHub</li><li>⭐ Si le projet vous plaît, laissez une étoile sur GitHub !</li></ul>",
 "modal_credits_title": "✨ Crédits & Open-Source",
 "modal_credits_body": "<p>Créé en Python 🐍 et JavaScript avec ❤️ par <strong>Julien</strong> (Édition Bureau v0.9.0) et soutenu par la communauté open-source :</p>             <ul style=\"margin-left: 1.2rem; display: flex; flex-direction: column; gap: 0.5rem;\">                 <li><strong>Web Speech API</strong> - Moteur de synthèse vocale système (version web).</li>                 <li><strong>Microsoft Edge TTS API</strong> - Voix neuronales haute définition (version desktop).</li>                 <li><strong>ePub.js</strong> - Lecture et extraction des livres EPUB.</li>                 <li><strong>pdf.js</strong> - Lecture et extraction des documents PDF.</li>                 <li><strong>mammoth.js</strong> - Extraction des fichiers Word (DOCX).</li>                 <li><strong>fflate</strong> - Compression ZIP ultra-rapide côté client.</li>             </ul>",
 "m4b_merge_method": "Méthode de fusion M4B",
 "m4b_method_aac": "<strong>Standard (AAC)</strong> : Qualité & compatibilité max (CPU intensif)",
 "m4b_method_copy": "<strong>Ultra-Rapide (Copie)</strong> : Concatène sans ré-encodage (risque de bugs de lecture)",
 "play_chapter_title": "Écouter ce chapitre",
 "nav_history": "Projets Récents",
 "history_title": "Historique des Projets",
 "history_empty": "Aucun projet récent trouvé",
 "history_load": "Charger",
 "history_delete_confirm": "Voulez-vous vraiment supprimer ce projet ?",
 "progress_label": "Progression",
 "adv_settings_show": "⚙️ Plus d'options ▾",
 "adv_settings_hide": "⚙️ Moins d'options ▴"
},
    en: {
 "nav_local": "🚀 Local Engine Activated",
 "nav_install": "Install App",
 "hero_badge": "⚡ TEXT-TO-SPEECH STUDIO",
 "hero_title": "Give a Voice to Your Books!",
 "hero_subtitle": "Easily transform your EPUB, PDF, and DOCX files into real audiobooks using Microsoft's neural voices.",
 "settings_title": "Synthesis Settings",
 "format_label": "Output Format",
 "format_mp3": "MP3",
 "format_mp3_hint": "Fast & Light",
 "format_m4b": "M4B",
 "format_m4b_hint": "Single File",
 "format_hint_text": "⚡ <strong>The Boss Choice (MP3):</strong> Lightning fast! Your PC/Mac/Phone stays cool and your battery will thank you. 🚀",
 "format_m4b_hint_text": "🔥 <strong>Single M4B Mode (Warning!) :</strong> Your browser is going to do some heavy lifting to merge everything. May turn your PC or smartphone into a space heater! 🏋️‍♂️🔥",
 "chapter_default": "Chapter",
 "lang_label": "Book Language",
 "voice_label": "Neural Voice",
 "speed_label": "Generation Speed (Threads)",
 "speed_1": "🐢 1 (Turtle Mode / Ultra Safe)",
 "speed_2": "🚴 2 (Smooth & Steady)",
 "speed_5": "🚀 5 (Cruising Speed)",
 "speed_10": "⚡ 10 (Recommended / Turbo)",
 "speed_20": "🔥 20 (Extreme Supersonic!)",
 "transition_label": "Sound Transition",
 "trans_none": "🚫 No transition (Direct play)",
 "trans_silence": "🤫 1.5s deep silence",
 "trans_chime1": "🔔 Chime 1 (Crystal & Soft)",
 "trans_chime2": "✨ Chime 2 (Airy & Zen)",
 "trans_chime3": "🎶 Chime 3 (Deep & Majestic)",
 "test_voice_btn": "Test Voice",
 "rate_label": "Reading Rate",
 "pitch_label": "Voice Pitch",
 "dz_title": "Drag and drop your book here",
 "dz_formats": "Supported formats: <strong>EPUB, PDF, DOCX, TXT, MD</strong>",
 "dz_browse_btn": "Browse files",
 "book_title": "Audiobook Title",
 "book_author": "Author / Artist",
 "stat_chapters": "chapters",
 "stat_words": "words",
 "stat_time_min": "min",
 "start_btn": "Start Voice Synthesis",
 "reset_btn": "Change book",
 "chapters_label": "TABLE OF CONTENTS & DETECTED CHAPTERS",
 "prog_title": "⚡ Voice Synthesis in progress...",
 "cancel_btn": "Cancel",
 "prog_init": "Initializing...",
 "metric_words": "WORDS PROCESSED",
 "metric_speed": "SPEED",
 "metric_speed_val": "words/sec",
 "metric_eta": "TIME REMAINING",
 "console_info_ready": "[INFO] Ready for local generation.",
 "fin_title": "Audiobook Synthesized Successfully!",
 "fin_desc": "All chapters have been generated directly in your browser.",
 "save_audio_btn": "Save Audiobook",
 "save_zip_btn": "Download as MP3 (.zip)",
 "save_txt_btn": "Save Text (.txt)",
 "new_conv_btn": "Convert another book",
 "footer_text": "Built in Python 🐍 and JavaScript by <strong>Julien</strong>",
 "demo_banner_title": "🌐 Web Demo Version • System Voices",
 "demo_banner_desc": "You're using your browser's built-in voices (a bit robotic, huh? 🤖). Want the pure magic of Microsoft HD Neural voices and 20x turbo speed? Come to the dark side and grab the Desktop App!",
 "demo_banner_btn": "🚀 Get Desktop App",
 "voice_local_label": "🎤 Local System Voices",
 "mode_web_label": "⚡ Web Mode (Single Channel)",
 "mode_web_desc": "🔉 1 live audio stream. Up to 20 parallel processes with Desktop App!",
 "voice_default": "System Voice (Default)",
 "top_demo_badge": "🌐 Web Demo • System Voices",
 "ft_how": "How it works?",
 "ft_privacy": "Privacy",
 "ft_contact": "Contact",
 "ft_credits": "Credits",
 "msg_format_changed": "Output format set to {fmt}",
 "msg_file_read_err": "Error reading the file",
 "msg_unsupported": "Unsupported file format.",
 "msg_book_empty": "The book is empty or text could not be extracted.",
 "msg_parsing": "Analyzing and extracting text...",
 "msg_book_ready": "Book successfully loaded! {chapters} chapters, {words} words.",
 "msg_test_voice": "This is a test of the selected voice.",
 "msg_start_synth": "🚀 Starting voice synthesis for '{title}'...",
 "msg_chap_progress": "Synthesizing Chapter {i}/{total}: {funny}",
 "msg_chap_err": "❌ Error at chapter {i}: {err}",
 "msg_chap_done": "✅ Chapter {i}/{total} converted ({words} words)",
 "msg_cancel_req": "⚠️ Cancellation requested... Stopping processing.",
 "msg_synth_success": "🎉 Synthesis successfully completed! Get your headphones ready!",
 "msg_synth_success_log": "✨ Conversion and assembly successfully completed!",
 "msg_zip_gen": "Generating ZIP archive...",
 "msg_downloading": "Downloading...",
 "msg_dl_success": "✅ Download complete!",
 "funny_1": "Warming up the AI's vocal cords... 🎤",
 "funny_2": "Brewing coffee for the neural voice... ☕",
 "funny_3": "Dusting off the old scrolls... 📜",
 "funny_4": "Summoning the audiobook-reading elves... 🧙‍♂️",
 "funny_5": "Cleaning reading glasses... 👓",
 "funny_6": "Making sure the cats aren't walking on the keyboard... 🐾",
 "funny_7": "Checking grammar rules (we're trying our best!)... 🤓",
 "funny_8": "Converting words into decibels of pure joy... 🎧",
 "funny_9": "Hydrating the AI with demineralized water... 💧",
 "funny_10": "Turning the volume up to 11... 🔊",
 "funny_11": "Dress rehearsal before the big speech... 🎭",
 "funny_12": "Deep breath... and here we go! 🌬️",
 "toast_test_playing": "Audio playback in progress...",
 "toast_test_err": "Server temporarily unavailable. Try again.",
 "toast_lang_detected": "🌍 Language automatically detected: {lang}",
 "toast_parse_err": "Parsing error: {err}",
 "toast_file_err": "Unable to read file: {err}",
 "toast_cache_cleared": "Cache cleared successfully! ({n} files)",
 "modal_how_title": "📖 How does it work?",
 "modal_how_body": "<p style=\"font-size:1.05rem; font-weight:600;\">Hey! Welcome to AudioLivreur 👋 Turning a book into an audiobook has never been this easy:</p>             <div style=\"display:flex; flex-direction:column; gap:0.8rem; margin-top:0.4rem;\">                 <div style=\"background:var(--bg-main); border:2px solid var(--border-black); padding:0.8rem 1rem; border-radius:10px;\">                     <strong>1. 📁 Drop your book:</strong> Drop your file (EPUB, PDF, Word, TXT...). The app extracts text and chapters instantly.                 </div>                 <div style=\"background:var(--bg-main); border:2px solid var(--border-black); padding:0.8rem 1rem; border-radius:10px;\">                     <strong>2. 🎙️ Choose your voice:</strong> Select the local voice, format (MP3 or M4B) and adjust the reading speed.                 </div>                 <div style=\"background:var(--bg-main); border:2px solid var(--border-black); padding:0.8rem 1rem; border-radius:10px;\">                     <strong>3. 🎧 Live magic!</strong> The voice is generated by your browser. Download your audio files and enjoy your book anywhere!                 </div>             </div>",
 "modal_legal_title": "🔒 Local Processing & Privacy",
 "modal_legal_body": "<p>Your privacy is our priority. <strong>Your documents never leave your device.</strong></p><ul style=\"margin-left:1.2rem; margin-top:0.8rem; display:flex; flex-direction:column; gap:0.4rem;\"><li>📄 Text extraction is done <strong>100% locally</strong> in your browser.</li><li>🔊 Speech synthesis uses the <strong>system voices installed</strong> on your device (no network requests).</li><li>💾 No file is sent to any third-party server.</li><li>🚀 For Microsoft HD neural voices, download the Desktop App which uses the Azure API securely.</li></ul>",
 "modal_contact_title": "⚡ Contact the Creator",
 "modal_contact_body": "<p>This project is built with ❤️ by <strong>Julien</strong>.</p><ul style=\"margin-left:1.2rem; margin-top:0.8rem; display:flex; flex-direction:column; gap:0.5rem;\"><li>🐙 <a href=\"https://github.com/jul1n/AudioLivreur\" target=\"_blank\" style=\"color:var(--accent-blue);\">GitHub: jul1n/AudioLivreur</a></li><li>🐛 Bugs and suggestions: open an <strong>Issue</strong> on GitHub</li><li>⭐ If you like the project, leave a star on GitHub!</li></ul>",
 "modal_credits_title": "✨ Credits & Open-Source",
 "modal_credits_body": "<p>Created in Python 🐍 and JavaScript with ❤️ by <strong>Julien</strong> (Desktop Edition v0.9.0) and supported by the amazing open-source community:</p>             <ul style=\"margin-left: 1.2rem; display: flex; flex-direction: column; gap: 0.5rem;\">                 <li><strong>Web Speech API</strong> - System voice synthesis engine (web version).</li>                 <li><strong>Microsoft Edge TTS API</strong> - HD Neural voices (desktop version).</li>                 <li><strong>ePub.js</strong> - Reading and extracting EPUB books.</li>                 <li><strong>pdf.js</strong> - Reading and extracting PDF documents.</li>                 <li><strong>mammoth.js</strong> - Extracting Word files (DOCX).</li>                 <li><strong>fflate</strong> - Ultra-fast client-side ZIP compression.</li>             </ul>",
 "m4b_merge_method": "M4B Merge Method",
 "m4b_method_aac": "<strong>Standard (AAC)</strong>: Max quality & compatibility (CPU intensive)",
 "m4b_method_copy": "<strong>Ultra-Fast (Copy)</strong>: Concatenate without re-encoding (risk of playback bugs)",
 "play_chapter_title": "Listen to this chapter",
 "nav_history": "Recent Projects",
 "history_title": "Project History",
 "history_empty": "No recent projects found",
 "history_load": "Load",
 "history_delete_confirm": "Are you sure you want to delete this project?",
 "progress_label": "Progress",
 "adv_settings_show": "⚙️ More options ▾",
 "adv_settings_hide": "⚙️ Less options ▴"
}
});

const AVAILABLE_LANGS = ["fr","en","es","de","it","pt","ru","zh","ja","ar"];
const I18N_VERSION = '0.9.0';
const loadingLangs = {};

function loadLanguage(lang) {
    if (translations[lang]) return Promise.resolve(true);
    if (!AVAILABLE_LANGS.includes(lang)) return Promise.resolve(false);
    if (!loadingLangs[lang]) {
        loadingLangs[lang] = new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = `js/i18n/${lang}.js?v=${I18N_VERSION}`;
            script.onload = () => resolve(!!translations[lang]);
            script.onerror = () => { delete loadingLangs[lang]; resolve(false); };
            document.head.appendChild(script);
        });
    }
    return loadingLangs[lang];
}

let currentLang = 'fr';

function t(key, params = {}) {
    let str = translations[currentLang]?.[key] || translations['en']?.[key] || translations['fr']?.[key] || key;
    for (const [k, v] of Object.entries(params)) {
        str = str.replace(`{${k}}`, v);
    }
    return str;
}

function renderTranslations() {
    // Met à jour la langue de la page pour l'accessibilité et le référencement
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (el.tagName === 'INPUT' && el.type === 'text') {
            el.placeholder = t(key);
        } else {
            el.innerHTML = t(key);
        }
    });
    window.dispatchEvent(new Event('languageChanged'));
}

// Applique la langue tout de suite si elle est déjà chargée ; sinon la charge, puis l'applique.
function applyTranslations(lang) {
    if (translations[lang]) {
        currentLang = lang;
        renderTranslations();
        return Promise.resolve();
    }
    return loadLanguage(lang).then((ok) => {
        if (ok) currentLang = lang;
        renderTranslations();
    });
}

window.t = t;
window.applyTranslations = applyTranslations;
window.loadLanguage = loadLanguage;
