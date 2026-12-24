document.addEventListener('DOMContentLoaded', async () => {
    const isGitHubPages = window.location.hostname.includes('github.io');
    // Échappe le texte venant d'un fichier importé ou d'un projet enregistré
    // (titres, auteurs, identifiants) avant de l'insérer dans du HTML.
    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"'`]/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;'
    })[c]);

    // Sur GitHub Pages, le serveur local éventuel est appelé explicitement ; en local, adresse relative.
    const LOCAL_API = isGitHubPages ? 'http://localhost:8000' : '';

    // Le moteur de voix est chargé à la demande. En local, le serveur fabrique le son. En ligne :
    // - « lecteur » lit à voix haute avec les voix du navigateur, sans créer de fichier ;
    // - « ttsClient » calcule de vrais MP3 dans la page, avec une voix téléchargée après accord.
    await Promise.all(isGitHubPages
        ? [FileParser.loadLibrary('webspeech'), FileParser.loadLibrary('voixpage')]
        : [FileParser.loadLibrary('edge')]);
    const lecteur = isGitHubPages ? new WebSpeechTtsClient() : null;
    const ttsClient = isGitHubPages ? new VoixPageClient() : new EdgeTtsClient();
    let currentBookData = null;
    let currentProjectId = null;
    let generatedAudioFiles = [];
    let isConverting = false;
    let conversionEnCours = null;   // { annulee } : une conversion annulée ne touche plus au livre suivant
    let etatsChapitres = [];        // 'attente', 'fait', 'vide' (aucun texte à lire) ou 'erreur'
    let erreursChapitres = [];      // message de la dernière erreur de chaque chapitre
    let reglagesConversion = null;  // voix et transition gardées pour relancer les chapitres manquants
    let currentFormat = isGitHubPages ? 'mp3' : 'm4b';

    // Discord-style funny loading messages are now in i18n
    function getRandomFunnyMessage() {
        return window.t(`funny_${Math.floor(Math.random() * 12) + 1}`);
    }


    // DOM Elements
    const elements = {
        toggleMp3: document.getElementById('toggleMp3'),
        toggleM4b: document.getElementById('toggleM4b'),
        formatHint: document.getElementById('formatHint'),
        lblDownloadFormat: document.getElementById('lblDownloadFormat'),

        selectLanguage: document.getElementById('selectLanguage'),
        selectVoice: document.getElementById('selectVoice'),
        voiceNotice: document.getElementById('voiceNotice'),
        selectThreads: isGitHubPages ? null : document.getElementById('selectThreadsLocal'),
        selectTransition: document.getElementById('selectTransition'),
        btnTestVoice: document.getElementById('btnTestVoice'),
        rangeRate: document.getElementById('rangeRate'),
        valRate: document.getElementById('valRate'),
        rangePitch: document.getElementById('rangePitch'),
        valPitch: document.getElementById('valPitch'),
        btnHistory: document.getElementById('btnHistory'),
        historyModalOverlay: document.getElementById('historyModalOverlay'),
        btnCloseHistoryModal: document.getElementById('btnCloseHistoryModal'),
        historyListContainer: document.getElementById('historyListContainer'),
        btnToggleAdvanced: document.getElementById('btnToggleAdvanced'),
        lblToggleAdvanced: document.getElementById('lblToggleAdvanced'),
        advancedSettingsBlock: document.getElementById('advancedSettingsBlock'),

        dropzoneCard: document.getElementById('dropzoneCard'),
        dropzone: document.getElementById('dropzone'),
        fileInput: document.getElementById('fileInput'),
        btnBrowse: document.getElementById('btnBrowse'),

        bookDetailsCard: document.getElementById('bookDetailsCard'),
        coverPreview: document.getElementById('coverPreview'),
        coverPlaceholderIcon: document.getElementById('coverPlaceholderIcon'),
        btnCropCover: document.getElementById('btnCropCover'),
        metaTitle: document.getElementById('metaTitle'),
        metaAuthor: document.getElementById('metaAuthor'),
        statChapters: document.getElementById('statChapters'),
        statWords: document.getElementById('statWords'),
        statEstTime: document.getElementById('statEstTime'),
        chaptersList: document.getElementById('chaptersList'),
        btnStartConversion: document.getElementById('btnStartConversion'),
        lblStart: document.getElementById('lblStart'),
        noticePages: document.getElementById('noticePages'),
        btnReset: document.getElementById('btnReset'),

        progressCard: document.getElementById('progressCard'),
        progressStatusText: document.getElementById('progressStatusText'),
        progressPercentText: document.getElementById('progressPercentText'),
        progressBarFill: document.getElementById('progressBarFill'),
        metricWords: document.getElementById('metricWords'),
        metricSpeed: document.getElementById('metricSpeed'),
        metricEta: document.getElementById('metricEta'),
        consoleLogs: document.getElementById('consoleLogs'),
        metricsGrid: document.getElementById('metricsGrid'),
        btnCancelConversion: document.getElementById('btnCancelConversion'),

        finishedCard: document.getElementById('finishedCard'),
        finIcon: document.getElementById('finIcon'),
        finTitle: document.getElementById('finTitle'),
        finDesc: document.getElementById('finDesc'),
        finManquants: document.getElementById('finManquants'),
        finVides: document.getElementById('finVides'),
        btnRelancer: document.getElementById('btnRelancer'),
        btnDownloadAudiobook: document.getElementById('btnDownloadAudiobook'),
        btnDownloadMp3Zip: document.getElementById('btnDownloadMp3Zip'),
        btnDownloadTranscript: document.getElementById('btnDownloadTranscript'),
        btnNewConversion: document.getElementById('btnNewConversion'),

        modalOverlay: document.getElementById('modalOverlay'),
        modalTitle: document.getElementById('modalTitle'),
        modalBody: document.getElementById('modalBody'),
        btnCloseModal: document.getElementById('btnCloseModal'),
        btnOpenModalHow: document.getElementById('btnOpenModalHow'),
        btnOpenModalLegal: document.getElementById('btnOpenModalLegal'),
        btnOpenModalContact: document.getElementById('btnOpenModalContact'),
        btnOpenModalCredits: document.getElementById('btnOpenModalCredits')
    };

    // Ajustement de l'interface (Web vs Local)
    if (isGitHubPages) {
        if (document.getElementById('demoBanner')) document.getElementById('demoBanner').style.display = 'flex';
        if (document.getElementById('modeLocalBox')) document.getElementById('modeLocalBox').style.display = 'none';
        document.querySelector('.hero-subtitle')?.setAttribute('data-i18n', 'hero_subtitle_web');
        // Sans serveur local : pas d'historique des projets ni de « moteur local »
        const btnHistory = document.getElementById('btnHistory');
        if (btnHistory) btnHistory.style.display = 'none';
        const engineLabel = document.getElementById('engineLabel');
        if (engineLabel) engineLabel.textContent = '(version web)';
        
        // Header Text for Web
        const topBadge = document.getElementById('topDemoBadge');
        if (topBadge) {
            topBadge.innerHTML = '🌐 Démo Web &bull; Voix Système';
        }
    } else {
        if (document.getElementById('demoBanner')) document.getElementById('demoBanner').style.display = 'none';
        if (document.getElementById('modeLocalBox')) document.getElementById('modeLocalBox').style.display = 'block';
        
        // Header Text for Local
        const topBadge = document.getElementById('topDemoBadge');
        if (topBadge) {
            topBadge.innerHTML = '🚀 Moteur Local Activé';
            topBadge.removeAttribute('data-i18n'); // prevent i18n from overriding
        }
        
        // Voice label change for Local
        const voiceLabel = document.querySelector('label[data-i18n="voice_local_label"]');
        if (voiceLabel) {
            voiceLabel.innerHTML = '<i class="fa-solid fa-microphone-lines"></i> Voix';
            voiceLabel.removeAttribute('data-i18n'); // prevent i18n from overriding
        }
    }

    // Custom UI Language Selector
    const langBtn = document.getElementById('langSelectorBtn');
    const langDropdown = document.getElementById('langSelectorDropdown');
    const langCurrent = document.getElementById('langSelectorCurrent');
    
    if (langBtn && langDropdown && langCurrent) {
        const langOptions = () => [...langDropdown.querySelectorAll('.custom-select-option')];
        const markSelectedLang = (val) => langOptions().forEach(o =>
            o.setAttribute('aria-selected', o.getAttribute('data-value') === val ? 'true' : 'false'));
        const openLangMenu = () => {
            langDropdown.style.display = 'block';
            langBtn.setAttribute('aria-expanded', 'true');
            const current = langDropdown.querySelector('[aria-selected="true"]') || langOptions()[0];
            if (current) current.focus();
        };
        const closeLangMenu = (returnFocus = false) => {
            langDropdown.style.display = 'none';
            langBtn.setAttribute('aria-expanded', 'false');
            if (returnFocus) langBtn.focus();
        };
        langBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (langDropdown.style.display === 'none') openLangMenu(); else closeLangMenu();
        });
        langBtn.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openLangMenu(); }
        });
        langDropdown.addEventListener('keydown', (e) => {
            const opts = langOptions();
            const i = opts.indexOf(document.activeElement);
            if (e.key === 'ArrowDown') { e.preventDefault(); opts[(i + 1) % opts.length].focus(); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); opts[(i - 1 + opts.length) % opts.length].focus(); }
            else if (e.key === 'Home') { e.preventDefault(); opts[0].focus(); }
            else if (e.key === 'End') { e.preventDefault(); opts[opts.length - 1].focus(); }
            else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (i >= 0) opts[i].click(); }
            else if (e.key === 'Escape' || e.key === 'Tab') { closeLangMenu(e.key === 'Escape'); }
        });

        document.querySelectorAll('.custom-select-option').forEach(opt => {
            opt.addEventListener('click', (e) => {
                const val = opt.getAttribute('data-value');
                // Update current text to match selected option HTML but keep the chevron
                langCurrent.innerHTML = opt.innerHTML;
                markSelectedLang(val);
                closeLangMenu(true);
                localStorage.setItem('audiolivreur_lang', val);
                window.applyTranslations(val);
                if (typeof updateInterfaceAfterLangChange === 'function') {
                    updateInterfaceAfterLangChange();
                }

                // Si aucun livre n'est chargé, on synchronise la langue du livre avec l'interface
                if (!currentBookData && elements.selectLanguage) {
                    elements.selectLanguage.value = val;
                    if (typeof updateVoiceSelect === 'function') {
                        updateVoiceSelect();
                    }
                }
            });
        });

        // Close when clicking outside
        document.addEventListener('click', () => closeLangMenu());
    }

    // Fonction de mise à jour des textes dynamiques post-traduction
    function updateInterfaceAfterLangChange() {
            // Re-render programmatic strings if needed
            if(currentFormat === 'mp3') {
                elements.formatHint.innerHTML = window.t('format_hint_text');
            } else {
                elements.formatHint.innerHTML = window.t('format_m4b_hint_text');
            }
            if (!elements.finishedCard.classList.contains('hidden')) afficherBilan();
            if (elements.selectVoice.options.length > 0) updateVoiceSelect();
            afficherPagesEcartees();
            if (currentBookData && currentBookData.chapters.length > 0 && !isConverting) {
                // Update badge words label
                const totalWords = currentBookData.chapters.reduce((sum, ch) => sum + ch.text.split(/\s+/).filter(Boolean).length, 0);
                const totalMinutes = Math.round(totalWords / 150);
                // Les statistiques globales (statChapters, statWords, statEstTime) sont déjà traduites
                // par la fonction applyTranslations via leurs attributs data-i18n respectifs.
                // Nous n'avons pas besoin de réinjecter leur HTML ici.
                
                // Update chapter rows
                currentBookData.chapters.forEach((ch, idx) => {
                    const badge = document.getElementById(`chapter-badge-${idx}`);
                    if(badge) {
                        const wordCount = ch.text.split(/\s+/).length;
                        const statut = document.getElementById(`chapter-status-${idx}`)?.outerHTML || '';
                        badge.innerHTML = `${statut} &nbsp;${wordCount.toLocaleString('fr-FR')} ${window.t('stat_words')}`;
                    }
                });
            }
        }
        
        let savedLang = localStorage.getItem('audiolivreur_lang');
        if (!savedLang) {
            const browserLang = (navigator.language || navigator.userLanguage || 'fr').split('-')[0].toLowerCase();
            const availableLangs = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ru', 'zh', 'ja', 'ar'];
            savedLang = availableLangs.includes(browserLang) ? browserLang : 'en';
            localStorage.setItem('audiolivreur_lang', savedLang);
        }
        // Set initial UI state
        const initialOpt = document.querySelector(`.custom-select-option[data-value="${savedLang}"]`);
        if (initialOpt && langCurrent) {
            langCurrent.innerHTML = initialOpt.innerHTML;
            initialOpt.setAttribute('aria-selected', 'true');
        }
        // Les langues autres que fr/en se chargent à la demande : l'interface est remise à jour
        // à chaque événement languageChanged émis par i18n.js.
        window.addEventListener('languageChanged', updateInterfaceAfterLangChange);
        window.applyTranslations(savedLang);
        updateInterfaceAfterLangChange();

    // Toggle MP3 / M4B Format Handler avec textes super funs
    elements.toggleMp3.addEventListener('click', () => {
        currentFormat = 'mp3';
        elements.toggleMp3.classList.add('active');
        elements.toggleM4b.classList.remove('active');
        elements.toggleMp3.setAttribute('aria-pressed', 'true');
        elements.toggleM4b.setAttribute('aria-pressed', 'false');
        elements.formatHint.innerHTML = window.t('format_hint_text');
        if (elements.lblDownloadFormat) elements.lblDownloadFormat.textContent = `.zip MP3`;
        const m4bOpts = document.getElementById('m4bOptionsContainer');
        if (m4bOpts) m4bOpts.style.display = 'none';
        if (!elements.finishedCard.classList.contains('hidden')) afficherBilan();
    });

    elements.toggleM4b.addEventListener('click', () => {
        currentFormat = 'm4b';
        elements.toggleM4b.classList.add('active');
        elements.toggleMp3.classList.remove('active');
        elements.toggleM4b.setAttribute('aria-pressed', 'true');
        elements.toggleMp3.setAttribute('aria-pressed', 'false');
        elements.formatHint.innerHTML = window.t('format_m4b_hint_text');
        if (elements.lblDownloadFormat) elements.lblDownloadFormat.textContent = `.m4b Unique`;
        const m4bOpts = document.getElementById('m4bOptionsContainer');
        if (m4bOpts) m4bOpts.style.display = 'block';
        if (!elements.finishedCard.classList.contains('hidden')) afficherBilan();
    });
    // En ligne, le MP3 est le format de départ : le M4B demande l'application locale
    if (isGitHubPages) elements.toggleMp3.click();

    const sampleTextsByLang = {
        'fr': "Bonjour ! Ceci est un extrait de test de la voix sélectionnée pour votre livre audio.",
        'en': "Hello! This is a sample recording to test the selected neural voice for your audiobook.",
        'es': "¡Hola! Este es un fragmento de prueba para evaluar la voz seleccionada para tu libro hablado.",
        'de': "Hallo! Dies ist eine Hörprobe, um die ausgewählte Stimme für Ihr Hörbuch zu testen.",
        'it': "Ciao! Questo è un campione audio di prova per testare la voce selezionata per il tuo audiolibro.",
        'pt': "Olá! Este é um trecho de teste para avaliar a voz selecionada para o seu livro falado.",
        'nl': "Hallo! Dit is een proefopname om de geselecteerde stem voor uw luisterboek te testen.",
        'pl': "Cześć! To jest próbka dźwiękowa do przetestowania wybranego głosu dla Twojego audiobooka.",
        'ru': "Здравствуйте! Это тестовая аудиозапись для проверки выбранного голоса для вашей аудиокниги.",
        'ja': "こんにちは！これはオーディオブックの選択された音声を確認するためのテスト録音です。",
        'zh': "你好！这是用于测试您的有声读物所选语音的示例录音。",
        'ko': "안녕하세요! 오디오북에 선택한 음성을 테스트하기 위한 샘플 녹음입니다.",
        'ar': "مرحباً! هذا تسجيل عينة لاختبار الصوت العصبي المحدد للكتاب الصوتي الخاص بك.",
        'tr': "Merhaba! Bu, sesli kitabınız için seçilen sesi test etmek üzere hazırlanmış bir örnek kayıttır.",
        'hi': "नमस्कार! यह आपकी ऑडियोबुक के लिए चयनित आवाज का परीक्षण करने के लिए एक नमूना रिकॉर्डिंग है।"
    };

    function openModal(title, htmlContent) {
        elements.modalTitle.textContent = title;
        elements.modalBody.innerHTML = htmlContent;
        elements.modalOverlay.classList.remove('hidden');
    }

    function closeModal() {
        elements.modalOverlay.classList.add('hidden');
    }

    // Accessibilité des fenêtres modales : focus à l'ouverture, Tab confiné, Échap pour fermer,
    // retour du focus sur le bouton d'origine à la fermeture.
    const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    document.querySelectorAll('.modal-overlay, #cropperModal').forEach(overlay => {
        let opener = null;
        new MutationObserver(() => {
            const visible = !overlay.classList.contains('hidden');
            if (visible && !overlay.dataset.open) {
                overlay.dataset.open = '1';
                opener = document.activeElement;
                const first = overlay.querySelector('.modal-close-btn') || overlay.querySelector(FOCUSABLE);
                if (first) setTimeout(() => first.focus(), 0);
            } else if (!visible && overlay.dataset.open) {
                delete overlay.dataset.open;
                if (opener && document.contains(opener)) opener.focus();
            }
        }).observe(overlay, { attributes: true, attributeFilter: ['class'] });
        overlay.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const cancel = overlay.querySelector('#btnCancelCrop');
                if (cancel) cancel.click(); else overlay.classList.add('hidden');
                return;
            }
            if (e.key !== 'Tab') return;
            const items = [...overlay.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null);
            if (!items.length) return;
            const first = items[0], last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        });
    });

    elements.btnCloseModal.addEventListener('click', closeModal);
    elements.modalOverlay.addEventListener('click', (e) => {
        if (e.target === elements.modalOverlay) closeModal();
    });

    elements.btnOpenModalHow.addEventListener('click', () => {
        openModal(
            window.t('modal_how_title') || "📖 Comment ça marche ?", 
            window.t('modal_how_body') || "<p>Contenu non chargé</p>"
        );
    });

    elements.btnOpenModalLegal.addEventListener('click', async () => {
        openModal(
            window.t('modal_legal_title'),
            window.t(isGitHubPages ? 'modal_legal_body_web' : 'modal_legal_body_local')
        );
        if (!isGitHubPages || !await VoixPageClient.estTelechargee(VoixPageClient.MODELES.fr.id)) return;
        const bouton = document.createElement('button');
        bouton.className = 'pill-btn';
        bouton.id = 'btnSupprimerVoix';
        bouton.textContent = window.t('voix_supprimer');
        bouton.addEventListener('click', async () => {
            await VoixPageClient.supprimer();
            bouton.replaceWith(document.createTextNode(window.t('voix_supprimee')));
            elements.btnCloseModal.focus();  // le bouton disparaît : sans cela, Échap ne fermerait plus
        });
        elements.modalBody.appendChild(bouton);
    });

    elements.btnOpenModalContact.addEventListener('click', () => {
        openModal(
            window.t('modal_contact_title') || "⚡ Contacter le Créateur", 
            window.t('modal_contact_body') || "<p>Contenu non chargé</p>"
        );
    });

    elements.btnOpenModalCredits.addEventListener('click', () => {
        openModal(
            window.t('modal_credits_title') || "✨ Crédits & Open-Source", 
            window.t('modal_credits_body') || "<p>Contenu non chargé</p>"
        );
    });

    // Ce que fait la voix choisie : 'serveur' (application locale), 'page' (MP3 calculé dans
    // le navigateur) ou 'lecture' (lecture à voix haute, sans fichier).
    function modeVoix() {
        if (!isGitHubPages) return 'serveur';
        return VoixPageClient.modele(elements.selectVoice.value) ? 'page' : 'lecture';
    }

    function updateVoiceSelect() {
        const lang = elements.selectLanguage.value;
        const precedente = elements.selectVoice.value;
        elements.selectVoice.innerHTML = '';
        const ajouter = (parent, valeur, texte, enLigne = false) => {
            const opt = document.createElement('option');
            opt.value = valeur;
            opt.textContent = texte;
            if (enLigne) opt.dataset.enLigne = '1';
            parent.appendChild(opt);
        };
        const groupe = (cle) => {
            const g = document.createElement('optgroup');
            g.label = window.t(cle);
            elements.selectVoice.appendChild(g);
            return g;
        };

        if (isGitHubPages) {
            const modele = VoixPageClient.MODELES[lang];
            if (modele && VoixPageClient.estDisponible()) ajouter(groupe('voix_groupe_fichier'), modele.id, `🎧 ${modele.nom}`);
            const lecture = groupe('voix_groupe_lecture');
            lecteur.getVoices(lang).forEach(v => ajouter(lecture, v.ShortName, v.LocalName, v.enLigne));
        } else {
            ttsClient.getVoices(lang).forEach(v => ajouter(elements.selectVoice, v.ShortName, v.LocalName));
        }

        const options = Array.from(elements.selectVoice.options);
        let preferred = options.find(o => precedente && o.value === precedente);
        if (!isGitHubPages) {
            if (!preferred) preferred = options.find(o => o.value.includes('VivienneMultilingual'));
            if (!preferred) preferred = options.find(o => o.value.toLowerCase().includes('multilingual'));
            if (!preferred) preferred = options.find(o => o.value.includes('Remy'));
        }
        if (!preferred && options.length > 0) preferred = options[0];

        if (preferred) {
            preferred.selected = true;
        }
        afficherModeVoix();
    }

    // Dit sous la voix si le texte part sur Internet et si un fichier sera créé,
    // et ne montre que les réglages qui servent.
    function afficherModeVoix() {
        const mode = modeVoix();
        const option = elements.selectVoice.selectedOptions[0];
        let avis;
        if (mode === 'page') avis = window.t('avis_page');
        else if (mode === 'serveur') {
            avis = window.t(/^(kokoro|piper)_/.test(elements.selectVoice.value) ? 'avis_locale' : 'avis_microsoft');
        } else {
            avis = window.t(option?.dataset.enLigne ? 'avis_lecture_en_ligne' : 'avis_lecture');
            if (!VoixPageClient.MODELES[elements.selectLanguage.value]) avis += ` ${window.t('avis_sans_fichier')}`;
        }
        elements.voiceNotice.textContent = avis;

        const cle = { serveur: 'start_btn', page: 'creer_btn', lecture: 'lire_btn' }[mode];
        elements.lblStart.setAttribute('data-i18n', cle);
        elements.lblStart.textContent = window.t(cle);

        document.getElementById('formatBox').classList.toggle('hidden', mode === 'lecture');
        document.getElementById('transitionBox').classList.toggle('hidden', mode === 'lecture');
        document.getElementById('pitchBox').classList.toggle('hidden', mode === 'page');
        if (isGitHubPages && currentBookData && !isConverting) {
            currentBookData.chapters.forEach((_, idx) => preparerBoutonLecture(idx));
        }
    }

    if (elements.selectLanguage) {
        elements.selectLanguage.value = savedLang;
    }
    updateVoiceSelect();
    elements.selectLanguage.addEventListener('change', updateVoiceSelect);
    elements.selectVoice.addEventListener('change', afficherModeVoix);
    
    // For Web Speech API to reload voices when they become available
    if (isGitHubPages && window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = updateVoiceSelect;
    }

    elements.rangeRate.addEventListener('input', (e) => {
        elements.valRate.textContent = `${e.target.value >= 0 ? '+' : ''}${e.target.value}%`;
    });
    elements.rangePitch.addEventListener('input', (e) => {
        elements.valPitch.textContent = `${e.target.value >= 0 ? '+' : ''}${e.target.value}Hz`;
    });

    function log(msg, type = 'info') {
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        const timeStr = new Date().toLocaleTimeString();
        entry.textContent = `[${timeStr}] ${msg}`;
        elements.consoleLogs.appendChild(entry);
        elements.consoleLogs.scrollTop = elements.consoleLogs.scrollHeight;
        if (type === 'success' || type === 'error') announce(msg);
    }

    // Annonce un message aux lecteurs d'écran (zone aria-live #srStatus)
    function announce(msg) {
        const region = document.getElementById('srStatus');
        if (!region) return;
        region.textContent = '';
        setTimeout(() => { region.textContent = msg; }, 50);
    }

    function showToast(msg, isError = false) {
        let toast = document.getElementById('appToast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'appToast';
            toast.setAttribute('role', 'status');
            toast.setAttribute('aria-live', 'polite');
            toast.style.cssText = 'position:fixed; bottom:20px; right:20px; z-index:9999; padding:12px 20px; border-radius:10px; font-weight:700; font-family:sans-serif; border:3px solid #0f0f0f; box-shadow:4px 4px 0px #0f0f0f; transition:all 0.3s; opacity:0; transform:translateY(20px);';
            document.body.appendChild(toast);
        }
        toast.style.background = isError ? '#ff6b6b' : '#51cf66';
        toast.style.color = '#0f0f0f';
        toast.innerHTML = (isError ? '⚠️ ' : '✅ ') + msg;
        toast.style.opacity = '1';
        toast.style.transform = 'translateY(0)';
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(20px)';
        }, 4000);
    }

    // Les anciennes transitions chime4 à chime15 étaient des copies des trois sons de base :
    // chime4, 7, 10, 13 = chime1 ; chime5, 8, 11, 14 = chime2 ; chime6, 9, 12, 15 = chime3.
    function normalizeChime(value) {
        const m = /^chime(\d+)$/.exec(value || '');
        return m ? `chime${((parseInt(m[1], 10) - 1) % 3) + 1}` : value;
    }

    if (elements.selectTransition) {
        elements.selectTransition.addEventListener('change', (e) => {
            const val = e.target.value;
            if (val && val.startsWith('chime')) {
                const audio = new Audio(`assets/sounds/${val}.mp3`);
                audio.play().catch(err => console.log("Audio preview failed:", err));
            }
        });
    }


    elements.btnTestVoice.addEventListener('click', async () => {
        const lang = elements.selectLanguage.value;
        const voice = elements.selectVoice.value;
        const rate = parseInt(elements.rangeRate.value);
        const pitch = parseInt(elements.rangePitch.value);

        const mode = modeVoix();
        if (mode === 'page' && !await accordVoix()) return;

        const afficherEtat = (texte) => {
            elements.btnTestVoice.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span></span>`;
            elements.btnTestVoice.lastElementChild.textContent = texte;
        };
        elements.btnTestVoice.disabled = true;
        afficherEtat(window.t('voix_preparation'));

        try {
            const testText = sampleTextsByLang[lang] || sampleTextsByLang['fr'];
            if (mode === 'page') {
                await ttsClient.preparer(voice, (recu, total) => afficherEtat(texteTelechargement(recu, total)));
                afficherEtat(window.t('voix_preparation'));
            }
            await (mode === 'lecture' ? lecteur : ttsClient).testVoice(testText, { voice, rate, pitch, langue: lang }, (status) => {
                if (voice.startsWith('kokoro_') && status.includes('Connexion')) {
                    elements.btnTestVoice.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Chargement IA (1er lancement lent)...`;
                } else {
                    elements.btnTestVoice.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${status}`;
                }
            });
            if (mode !== 'lecture') showToast(window.t('toast_test_playing') || "Lecture audio en cours...");
        } catch (err) {
            if (err.name === 'AbortError') return;
            console.warn("Test vocal : ", err);
            showToast(escapeHtml(mode === 'page' ? window.t('voix_err_chargement', { err: err.message })
                : mode === 'lecture' ? window.t('lecture_err', { err: err.message })
                : window.t('toast_test_err')), true);
        } finally {
            elements.btnTestVoice.disabled = false;
            elements.btnTestVoice.innerHTML = `<i class="fa-solid fa-volume-high"></i> <span data-i18n="test_voice_btn">${window.t('test_voice_btn')}</span>`;
        }
    });

    elements.btnBrowse.addEventListener('click', () => elements.fileInput.click());

    elements.fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) handleFileSelect(e.target.files[0]);
    });

    ['dragenter', 'dragover'].forEach(name => {
        elements.dropzone.addEventListener(name, (e) => {
            e.preventDefault();
            elements.dropzone.classList.add('dragover');
        });
    });

    ['dragleave', 'drop'].forEach(name => {
        elements.dropzone.addEventListener(name, (e) => {
            e.preventDefault();
            elements.dropzone.classList.remove('dragover');
        });
    });

    elements.dropzone.addEventListener('drop', (e) => {
        if (e.dataTransfer.files.length > 0) handleFileSelect(e.dataTransfer.files[0]);
    });

    function detectLanguageSimple(text) {
        if (!text) return null;
        text = text.toLowerCase();
        const counters = { fr: 0, en: 0, es: 0, de: 0, it: 0, pt: 0, nl: 0 };
        const stopwords = {
            fr: ["le", "la", "les", "un", "une", "et", "dans", "pour", "qui", "que", "je", "tu", "il", "est", "pas", "sur", "avec", "ce", "se"],
            en: ["the", "and", "to", "of", "a", "in", "is", "that", "it", "with", "as", "for", "on", "was", "at", "this", "be"],
            es: ["el", "la", "los", "las", "un", "una", "y", "en", "para", "que", "de", "con", "por", "como", "su", "lo"],
            de: ["der", "die", "das", "und", "in", "zu", "den", "auf", "mit", "von", "ist", "für", "nicht", "ein", "sich"],
            it: ["il", "la", "i", "le", "e", "in", "di", "che", "per", "con", "non", "un", "una", "si"],
            pt: ["o", "a", "os", "as", "um", "uma", "e", "em", "para", "que", "de", "com", "por", "não", "se"],
            nl: ["de", "het", "een", "en", "in", "van", "te", "dat", "op", "is", "voor", "met", "niet", "zich"]
        };

        const words = text.split(/[\s,.;:!?()'"]+/).slice(0, 1000);
        for (const w of words) {
            if (!w || w.length < 2) continue;
            for (const lang in stopwords) {
                if (stopwords[lang].includes(w)) counters[lang]++;
            }
        }

        let bestLang = null;
        let maxCount = 5;
        for (const lang in counters) {
            if (counters[lang] > maxCount) {
                maxCount = counters[lang];
                bestLang = lang;
            }
        }
        return bestLang;
    }

    async function handleFileSelect(file) {
        try {
            log(window.t('msg_parsing'), 'info');
            elements.dropzone.innerHTML = `
                <div class="dropzone-icon-box"><i class="fa-solid fa-spinner fa-spin"></i></div>
                <h2>${window.t('funny_3')}</h2>
                <p style="color:var(--text-muted); font-weight:500;">${window.t('msg_parsing')}</p>
            `;

            currentBookData = await FileParser.parse(file);
            document.getElementById('coverContainer').style.height = '';
            log(window.t('msg_book_ready', { chapters: currentBookData.chapters.length, words: 0 }), 'success');

            // Auto-détection de la langue
            if (currentBookData.chapters.length > 0) {
                const sampleText = currentBookData.chapters[Math.floor(currentBookData.chapters.length / 2)].text || currentBookData.chapters[0].text;
                const detectedLang = detectLanguageSimple(sampleText);
                if (detectedLang && elements.selectLanguage.value !== detectedLang) {
                    elements.selectLanguage.value = detectedLang;
                    elements.selectLanguage.dispatchEvent(new Event('change')); // Met à jour la liste des voix
                    log(window.t('toast_lang_detected', { lang: elements.selectLanguage.options[elements.selectLanguage.selectedIndex].text }) || `🌍 Langue détectée automatiquement : ${elements.selectLanguage.options[elements.selectLanguage.selectedIndex].text}`, 'info');
                }
            }

            elements.metaTitle.value = currentBookData.title;
            elements.metaAuthor.value = currentBookData.author;
            
            const totalWords = currentBookData.chapters.reduce((sum, ch) => sum + ch.text.split(/\s+/).filter(Boolean).length, 0);
            elements.statChapters.textContent = currentBookData.chapters.length;
            elements.statWords.textContent = totalWords.toLocaleString('fr-FR');
            const totalMinutes = Math.round(totalWords / 150);
            const minLabel = window.t('stat_time_min') || "min";
            elements.statEstTime.textContent = totalMinutes > 60 ? `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60} ${minLabel}` : `${totalMinutes} ${minLabel}`;

            if (currentBookData.coverUrl) {
                elements.coverPreview.src = currentBookData.coverUrl;
                elements.coverPreview.classList.remove('hidden');
                elements.coverPlaceholderIcon.classList.add('hidden');
                if (elements.btnCropCover) elements.btnCropCover.classList.remove('hidden');
            } else {
                elements.coverPreview.classList.add('hidden');
                elements.coverPlaceholderIcon.classList.remove('hidden');
                if (elements.btnCropCover) elements.btnCropCover.classList.add('hidden');
            }

            etatsChapitres = [];
            afficherChapitres();
            afficherPagesEcartees();

            currentProjectId = 'proj_' + Date.now();
            saveProjectToServer();

            // Expand advanced settings automatically on book load
            if (elements.advancedSettingsBlock && elements.advancedSettingsBlock.classList.contains('hidden')) {
                elements.advancedSettingsBlock.classList.remove('hidden');
                if (elements.lblToggleAdvanced) {
                    elements.lblToggleAdvanced.setAttribute('data-i18n', 'adv_settings_hide');
                    elements.lblToggleAdvanced.textContent = window.t('adv_settings_hide');
                }
            }

            elements.dropzoneCard.classList.add('hidden');
            elements.bookDetailsCard.classList.remove('hidden');

        } catch (err) {
            log(window.t('toast_parse_err', { err: err.message }) || `Erreur d'analyse : ${err.message}`, 'error');
            alert(window.t('toast_file_err', { err: err.message }) || `Impossible de lire le fichier : ${err.message}`);
            resetToDropzone();
        }
    }

    // Liste des chapitres ; « faits » contient les numéros des chapitres déjà créés
    function afficherChapitres(faits = new Set()) {
        elements.chaptersList.innerHTML = '';
        currentBookData.chapters.forEach((ch, idx) => {
            const item = document.createElement('div');
            item.className = 'chapter-row';
            item.id = `chapter-row-${idx}`;
            const wordCount = ch.text.split(/\s+/).filter(Boolean).length;
            const fait = faits.has(idx);
            item.innerHTML = `
                <span><strong>${idx + 1}.</strong> ${escapeHtml(ch.title)}</span>
                <div style="display:flex; align-items:center; gap:8px;">
                    <button type="button" class="chapter-play-btn" id="chapter-play-${idx}" style="${fait ? '' : 'display:none;'}" title="${escapeHtml(window.t('play_chapter_title'))}" aria-label="${escapeHtml(`${window.t('play_chapter_title')} : ${idx + 1}. ${ch.title}`)}" aria-pressed="false">
                        <span id="chapter-play-icon-${idx}"><i class="fa-solid fa-circle-play fa-xl" aria-hidden="true"></i></span>
                        <span id="chapter-play-time-${idx}" style="font-size:0.75rem; color:var(--text-muted); font-family:monospace; display:none;"></span>
                    </button>
                    <span id="chapter-badge-${idx}" class="pill-badge" style="font-size:0.75rem; transition: background-color 0.3s; ${fait ? 'background-color: var(--accent-mint);' : ''}">
                        <span id="chapter-status-${idx}">${fait ? '<i class="fa-solid fa-circle-check" style="color:var(--text-main)"></i>' : '<i class="fa-solid fa-clock" style="color:var(--text-muted)"></i>'}</span>
                        &nbsp;${wordCount.toLocaleString('fr-FR')} ${window.t('stat_words')}
                    </span>
                </div>
            `;
            elements.chaptersList.appendChild(item);
        });
        if (isGitHubPages) currentBookData.chapters.forEach((_, idx) => preparerBoutonLecture(idx));
    }

    // Signale les pages du fichier qui ne deviennent pas des chapitres
    function afficherPagesEcartees() {
        const pages = currentBookData?.ecartees || [];
        elements.noticePages.classList.toggle('hidden', pages.length === 0);
        elements.noticePages.textContent = pages.length === 0 ? '' : window.t('pages_ecartees', {
            n: pages.length,
            liste: pages.slice(0, 8).join(', ') + (pages.length > 8 ? ` ${window.t('bilan_autres', { n: pages.length - 8 })}` : '')
        });
    }

    // Sans fichier à écouter, le bouton d'un chapitre lance la lecture à voix haute à partir de lui
    function preparerBoutonLecture(idx) {
        const bouton = document.getElementById(`chapter-play-${idx}`);
        if (!bouton || generatedAudioFiles.some(f => f.index === idx)) return;
        const lecture = modeVoix() === 'lecture';
        bouton.style.display = lecture ? '' : 'none';
        const texte = window.t('lire_depuis');
        bouton.title = texte;
        bouton.setAttribute('aria-label', `${texte} : ${idx + 1}. ${currentBookData.chapters[idx].title}`);
        bouton.onclick = lecture ? () => lireLivre(idx) : null;
    }

    function resetToDropzone() {
        if (conversionEnCours) conversionEnCours.annulee = true;
        isConverting = false;
        if (isGitHubPages) { lecteur.arreter(); ttsClient.arreter(); }
        window.currentPlayingAudio?.pause();
        window.currentPlayingAudio = null;
        window.currentPlayingIndex = null;
        generatedAudioFiles = [];
        etatsChapitres = [];
        currentBookData = null;
        currentProjectId = null;
        
        // Collapse advanced settings on reset
        if (elements.advancedSettingsBlock && !elements.advancedSettingsBlock.classList.contains('hidden')) {
            elements.advancedSettingsBlock.classList.add('hidden');
            if (elements.lblToggleAdvanced) {
                elements.lblToggleAdvanced.setAttribute('data-i18n', 'adv_settings_show');
                elements.lblToggleAdvanced.textContent = window.t('adv_settings_show');
            }
        }
        
        if (elements.fileInput) {
            elements.fileInput.value = ''; // Reset the input so the same file can trigger 'change'
        }
        elements.dropzoneCard.classList.remove('hidden');
        elements.bookDetailsCard.classList.add('hidden');
        document.getElementById('actionButtonsRow').classList.remove('hidden');
        elements.progressCard.classList.add('hidden');
        elements.finishedCard.classList.add('hidden');
        
        elements.dropzone.innerHTML = `
            <div class="dropzone-icon-box"><i class="fa-solid fa-cloud-arrow-up"></i></div>
            <h2 data-i18n="dz_title">${window.t('dz_title') || "Glissez-déposez votre livre ici"}</h2>
            <p style="color:var(--text-muted); font-weight:500;" data-i18n="dz_formats">${window.t('dz_formats') || "Formats acceptés : <strong>EPUB, PDF, DOCX, TXT, MD</strong>"}</p>
            <button class="btn-main" id="btnBrowseReload" data-i18n="dz_browse_btn">
                ${window.t('dz_browse_btn') || "<i class=\"fa-solid fa-folder-open\"></i> Parcourir les fichiers"}
            </button>
        `;
        document.getElementById('btnBrowseReload')?.addEventListener('click', () => elements.fileInput.click());
    }

    elements.btnReset.addEventListener('click', resetToDropzone);
    elements.btnNewConversion.addEventListener('click', resetToDropzone);

    if (elements.metricsGrid) {
        const toggleConsole = () => {
            elements.consoleLogs.classList.toggle('hidden');
            elements.metricsGrid.setAttribute('aria-expanded', String(!elements.consoleLogs.classList.contains('hidden')));
        };
        elements.metricsGrid.addEventListener('click', toggleConsole);
        elements.metricsGrid.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleConsole(); }
        });
    }

    // Demande l'accord avant de télécharger la voix ; vrai si elle est déjà là ou acceptée
    async function accordVoix(proposerLecture = false) {
        if (await VoixPageClient.estTelechargee(elements.selectVoice.value)) return true;
        return new Promise((resolve) => {
            openModal(window.t('accord_titre'), window.t('accord_texte'));
            let reponse = false;
            const boutons = document.createElement('div');
            boutons.style.cssText = 'display:flex; gap:0.8rem; flex-wrap:wrap; margin-top:1rem;';
            const ajouter = (id, cle, classe, valeur) => {
                const b = document.createElement('button');
                b.id = id;
                b.className = `btn-main ${classe}`;
                b.textContent = window.t(cle);
                b.addEventListener('click', () => { reponse = valeur; closeModal(); });
                boutons.appendChild(b);
            };
            ajouter('btnAccordVoix', 'accord_oui', 'yellow', true);
            if (proposerLecture) ajouter('btnAccordLecture', 'accord_lire', 'purple', 'lecture');
            elements.modalBody.appendChild(boutons);
            // Fermer la fenêtre, de n'importe quelle façon, sans accepter : rien n'est téléchargé
            const observateur = new MutationObserver(() => {
                if (!elements.modalOverlay.classList.contains('hidden')) return;
                observateur.disconnect();
                resolve(reponse);
            });
            observateur.observe(elements.modalOverlay, { attributes: true, attributeFilter: ['class'] });
        });
    }

    const texteTelechargement = (recu, total) => window.t('voix_telechargement', {
        recu: Math.floor(recu / 1e6), total: Math.round(total / 1e6)
    });

    // Prépare l'écran de suivi, commun à la conversion et à la lecture à voix haute
    function ouvrirSuivi(cleTitre, cleArret, avecMesures) {
        document.getElementById('actionButtonsRow').classList.add('hidden');
        elements.finishedCard.classList.add('hidden');
        elements.bookDetailsCard.classList.remove('hidden');
        elements.progressCard.classList.remove('hidden');
        elements.metricsGrid.classList.toggle('hidden', !avecMesures);
        const titre = document.getElementById('progTitle');
        titre.setAttribute('data-i18n', cleTitre);
        titre.textContent = window.t(cleTitre);
        const arret = document.getElementById('lblCancel');
        arret.setAttribute('data-i18n', cleArret);
        arret.textContent = window.t(cleArret);
        majProgression(0);
    }

    function majProgression(percent) {
        elements.progressBarFill.style.width = `${percent}%`;
        elements.progressPercentText.textContent = `${percent}%`;
        document.getElementById('progressBar').setAttribute('aria-valuenow', String(percent));
    }

    function marquerChapitre(i, etat) {
        const [bordure, fond, icone] = {
            attente: ['', '', '<i class="fa-solid fa-clock" style="color:var(--text-muted)"></i>'],
            encours: ['2px solid var(--accent-blue)', '', '<i class="fa-solid fa-spinner fa-spin" style="color:var(--text-main)"></i>'],
            fait: ['2px solid var(--accent-mint)', 'var(--accent-mint)', '<i class="fa-solid fa-check" style="color:var(--text-main)"></i>'],
            vide: ['', '', '<span aria-hidden="true">∅</span>'],
            erreur: ['2px solid var(--accent-pink)', 'var(--accent-pink)', '<i class="fa-solid fa-triangle-exclamation" style="color:var(--text-main)"></i>']
        }[etat];
        const row = document.getElementById(`chapter-row-${i}`);
        const badge = document.getElementById(`chapter-badge-${i}`);
        const stat = document.getElementById(`chapter-status-${i}`);
        if (row) row.style.border = bordure;
        if (badge) badge.style.backgroundColor = fond;
        if (stat) stat.innerHTML = icone;
    }

    elements.btnStartConversion.addEventListener('click', async () => {
        if (!currentBookData || isConverting) return;
        if (modeVoix() === 'lecture') { lireLivre(0); return; }
        if (modeVoix() === 'page') {
            const accord = await accordVoix(true);
            if (accord === 'lecture') {
                const voix = [...elements.selectVoice.options].find(o => !VoixPageClient.modele(o.value));
                if (voix) { voix.selected = true; afficherModeVoix(); lireLivre(0); }
                return;
            }
            if (!accord || !currentBookData || isConverting) return;
        }

        generatedAudioFiles = [];
        erreursChapitres = [];
        // Un chapitre sans une seule lettre ne peut pas donner de son : il n'est ni réussi ni manquant
        etatsChapitres = currentBookData.chapters.map(ch => Bilan.aDuTexte(ch.text) ? 'attente' : 'vide');
        reglagesConversion = {
            voice: elements.selectVoice.value,
            rate: parseInt(elements.rangeRate.value),
            pitch: parseInt(elements.rangePitch.value),
            transition: elements.selectTransition.value
        };
        log(window.t('msg_start_synth', { title: elements.metaTitle.value || 'Audiobook' }), 'info');
        log(`💡 ${getRandomFunnyMessage()}`, 'info');
        await convertirChapitres();
    });

    // Relance seulement les chapitres manquants, avec la même voix ; les autres sont gardés
    elements.btnRelancer.addEventListener('click', () => {
        if (currentBookData && !isConverting) convertirChapitres();
    });

    // Fermer l'onglet pendant une conversion perdrait les chapitres déjà créés
    window.addEventListener('beforeunload', (e) => {
        if (isConverting && conversionEnCours && !conversionEnCours.lecture) e.preventDefault();
    });

    // MP3 de silence pur généré localement (environ 1.5 sec)
    const SILENCE_MP3_B64 = "//UQQAAAAAD/+xDEAAPAAAGkAAAAIAAANIAAAARMQU1FMy4xMDEgKGJldGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMQpg8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxFMDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDEfIPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMSmA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxM+DwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDE1gPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMTWA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxNYDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDE1gPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMTWA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxNYDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDE1gPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMTWA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxNYDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDE1gPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMTWA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxNYDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDE1gPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMTWA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxNYDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDE1gPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMTWA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxNYDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDE1gPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMTWA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxNYDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDE1gPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMTWA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxNYDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDE1gPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMTWA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxNYDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDE1gPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMTWA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxNYDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDE1gPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMTWA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxNYDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDE1gPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMTWA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxNYDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMSAoYmX/+xDE1gPAAAGkAAAAIAAANIAAAAR0YSAzKVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAxIChiZf/7EMTWA8AAAaQAAAAgAAA0gAAABHRhIDMpVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDEgKGJl//sQxNYDwAABpAAAACAAADSAAAAEdGEgMylVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+xDE1gPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7EMTWA8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//sQxNYDwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+xDE1gPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7EMTWA8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV";

    async function tagAudioBlob(blob, title, author, bookTitle, trackNum, coverUrl) {
        await FileParser.loadLibrary('id3').catch(() => null);
        if (typeof ID3Writer === 'undefined') return blob;
        try {
            const arrayBuffer = await blob.arrayBuffer();
            const writer = new ID3Writer(arrayBuffer);
            writer.setFrame('TIT2', title)
                  .setFrame('TPE1', [author])
                  .setFrame('TALB', bookTitle)
                  .setFrame('TRCK', trackNum);
                  
            if (coverUrl) {
                const coverResp = await fetch(coverUrl);
                const coverBuffer = await coverResp.arrayBuffer();
                writer.setFrame('APIC', {
                    type: 3, // front cover
                    data: coverBuffer,
                    description: 'Cover',
                    useUnicodeEncoding: false
                });
            }
            writer.addTag();
            return new Blob([writer.arrayBuffer], { type: 'audio/mp3' });
        } catch(err) {
            console.warn("Erreur d'injection ID3 de la pochette : ", err);
            return blob;
        }
    }

    // Convertit tous les chapitres qui ne sont pas encore faits, puis affiche le bilan
    async function convertirChapitres() {
        const conversion = conversionEnCours = { annulee: false };
        const livre = currentBookData;
        const { voice, rate, pitch, transition } = reglagesConversion;
        const totalChapters = livre.chapters.length;
        const compterMots = (i) => livre.chapters[i].text.split(/\s+/).filter(Boolean).length;
        const aFaire = Bilan.faireBilan(etatsChapitres).manquants;
        isConverting = true;

        ouvrirSuivi('prog_title', 'cancel_btn', true);
        etatsChapitres.forEach((etat, i) => marquerChapitre(i, etat === 'erreur' ? 'attente' : etat));

        const totalWordsOverall = aFaire.reduce((sum, i) => sum + compterMots(i), 0);
        let processedWordsOverall = 0;
        elements.metricWords.textContent = `0 / ${totalWordsOverall.toLocaleString('fr-FR')}`;
        elements.metricEta.textContent = '--:--';

        let echecVoix = null;
        if (isGitHubPages) {
            // La voix se charge une fois pour toutes : sans elle, inutile d'essayer chaque chapitre
            elements.progressStatusText.textContent = window.t('voix_preparation');
            try {
                await ttsClient.preparer(voice, (recu, total) => {
                    elements.progressStatusText.textContent = texteTelechargement(recu, total);
                    majProgression(Math.round((recu / total) * 100));
                });
            } catch (err) {
                echecVoix = window.t('voix_err_chargement', { err: err.message });
            }
            if (conversion.annulee) return;
            majProgression(0);
        }

        const startTime = Date.now();
        const maxThreads = isGitHubPages ? VoixPageClient.calculsSimultanes() : (parseInt(elements.selectThreads.value) || 5);
        let suivant = 0;

        const creerChapitre = async (i) => {
            const chapter = livre.chapters[i];
            const chapWords = compterMots(i);
            let audioBlob = await ttsClient.synthesize(chapter.text, { voice, rate, pitch, transition });

            // La voix calculée dans la page ajoute elle-même la transition, dans le même MP3
            if (!isGitHubPages && transition !== 'none') {
                const silenceBytes = Uint8Array.from(atob(SILENCE_MP3_B64), c => c.charCodeAt(0));
                const silenceBlob = new Blob([silenceBytes], { type: 'audio/mp3' });
                if (transition === 'silence') {
                    audioBlob = new Blob([audioBlob, silenceBlob], { type: 'audio/mp3' });
                } else if (transition.startsWith('chime')) {
                    try {
                        const res = await fetch(`assets/sounds/${transition}.mp3`);
                        // On ajoute 1.5s de silence AVANT la clochette
                        if (res.ok) audioBlob = new Blob([audioBlob, silenceBlob, await res.blob()], { type: 'audio/mp3' });
                    } catch (e) {
                        console.error("Failed to load chime", e);
                    }
                }
            }

            const rawAudioBlob = audioBlob;
            audioBlob = await tagAudioBlob(
                audioBlob,
                chapter.title,
                elements.metaAuthor.value || 'Inconnu',
                elements.metaTitle.value || 'Audiobook',
                `${i + 1}/${totalChapters}`,
                livre.coverUrl
            );
            if (conversion.annulee) return;

            const safeTitle = chapter.title.replace(/[^\p{L}\p{N}\s-]/gu, "").trim();
            const filename = `${(i + 1).toString().padStart(3, '0')}_${safeTitle || window.t('chapter_default')}.mp3`;
            generatedAudioFiles = Bilan.rangerChapitre(generatedAudioFiles,
                { filename, title: chapter.title, blob: audioBlob, rawBlob: rawAudioBlob, index: i });
            etatsChapitres[i] = 'fait';
            saveProjectToServer();
            processedWordsOverall += chapWords;

            const elapsedSec = (Date.now() - startTime) / 1000;
            const speed = processedWordsOverall / elapsedSec;
            const etaSec = speed > 0 ? Math.round((totalWordsOverall - processedWordsOverall) / speed) : 0;
            majProgression(Math.round((processedWordsOverall / totalWordsOverall) * 100));
            elements.metricWords.textContent = `${processedWordsOverall.toLocaleString('fr-FR')} / ${totalWordsOverall.toLocaleString('fr-FR')}`;
            elements.metricSpeed.textContent = `${Math.round(speed).toLocaleString('fr-FR')} ${window.t('metric_speed_val')}`;
            const mins = Math.floor((etaSec % 3600) / 60);
            elements.metricEta.textContent = etaSec >= 3600
                ? `${Math.floor(etaSec / 3600)}h ${mins}m ${etaSec % 60}s` : `${mins}m ${etaSec % 60}s`;

            marquerChapitre(i, 'fait');
            bindPlayButton(i, audioBlob);
            log(window.t('msg_chap_done', { i: i + 1, total: totalChapters, words: chapWords.toLocaleString('fr-FR') }), 'success');
        };

        const workerTask = async () => {
            while (suivant < aFaire.length && !conversion.annulee) {
                const i = aFaire[suivant++];
                let statusMsg = window.t('msg_chap_progress', { i: i + 1, total: totalChapters, funny: getRandomFunnyMessage() });
                if (voice.startsWith('kokoro_') && i === 0) {
                    statusMsg += " ⏳ (Initialisation IA Kokoro... Cela peut prendre plusieurs minutes au 1er lancement)";
                }
                elements.progressStatusText.textContent = statusMsg;
                marquerChapitre(i, 'encours');
                try {
                    if (echecVoix) throw new Error(echecVoix);
                    await creerChapitre(i);
                } catch (err) {
                    if (conversion.annulee) return;
                    etatsChapitres[i] = 'erreur';
                    erreursChapitres[i] = err.message;
                    log(window.t('msg_chap_err', { i: i + 1, err: err.message }), 'error');
                    marquerChapitre(i, 'erreur');
                }
            }
        };

        await Promise.all(Array.from({ length: maxThreads }, () => workerTask()));
        if (conversion.annulee) return;
        isConverting = false;
        if (isGitHubPages) ttsClient.arreter();  // libère la mémoire ; la voix reste gardée sur l'appareil

        elements.progressCard.classList.add('hidden');
        elements.bookDetailsCard.classList.add('hidden');
        document.getElementById('actionButtonsRow').classList.remove('hidden');
        elements.finishedCard.classList.remove('hidden');
        afficherBilan();
        const { etat } = Bilan.faireBilan(etatsChapitres);
        log(elements.finTitle.textContent, etat === 'complet' ? 'success' : 'error');
        elements.finTitle.focus();
    }

    // Écran de fin : complet, incomplet (avec les chapitres manquants) ou échec
    function afficherBilan() {
        if (!currentBookData || !etatsChapitres.length) return;
        const bilan = Bilan.faireBilan(etatsChapitres);
        const nommer = (i) => `${i + 1}. ${currentBookData.chapters[i].title}`;
        const compte = { n: bilan.obtenus, total: bilan.attendus };

        elements.finIcon.textContent = { complet: '🎉', incomplet: '⚠️', echec: '❌' }[bilan.etat];
        elements.finTitle.textContent = window.t({ complet: 'fin_title', incomplet: 'bilan_incomplet_title', echec: 'bilan_echec_title' }[bilan.etat]);
        elements.finDesc.textContent = window.t({ complet: 'bilan_complet', incomplet: 'bilan_incomplet', echec: 'bilan_echec' }[bilan.etat], compte);

        elements.finManquants.innerHTML = '';
        const ligne = (texte) => {
            const li = document.createElement('li');
            li.textContent = texte;
            elements.finManquants.appendChild(li);
        };
        bilan.manquants.slice(0, 15).forEach(i => ligne(`${nommer(i)}${erreursChapitres[i] ? ` — ${erreursChapitres[i]}` : ''}`));
        if (bilan.manquants.length > 15) ligne(window.t('bilan_autres', { n: bilan.manquants.length - 15 }));
        elements.finManquants.classList.toggle('hidden', bilan.manquants.length === 0);

        elements.finVides.textContent = bilan.vides.length ? window.t('bilan_vides', { liste: bilan.vides.map(nommer).join(', ') }) : '';
        elements.btnRelancer.classList.toggle('hidden', bilan.manquants.length === 0);
        document.getElementById('lblRelancer').textContent = window.t('relancer_btn', { n: bilan.manquants.length });

        elements.btnDownloadAudiobook.classList.toggle('hidden', bilan.etat === 'echec');
        elements.btnDownloadMp3Zip.classList.toggle('hidden', bilan.etat === 'echec' || currentFormat !== 'm4b');
        elements.btnDownloadAudiobook.innerHTML = libelleTelechargement();
    }

    const estIncomplet = () => Bilan.faireBilan(etatsChapitres).etat !== 'complet';
    const libelleTelechargement = () => `<i class="fa-solid fa-file-audio"></i> <span>${window.t(estIncomplet() ? 'save_partiel_btn' : 'save_audio_btn')}</span> (<span id="lblDownloadFormat">${currentFormat === 'm4b' ? '.m4b' : '.zip'}</span>)`;
    // Un fichier incomplet le dit dans son nom
    const suffixeFichier = () => estIncomplet() ? ` (${window.t('suffixe_incomplet')})` : '';

    // Lecture à voix haute à partir d'un chapitre, avec les voix du navigateur : aucun fichier n'est créé
    async function lireLivre(depuis) {
        if (isConverting || !currentBookData) return;
        const lecture = conversionEnCours = { annulee: false, lecture: true };
        const { chapters } = currentBookData;
        const options = {
            voice: elements.selectVoice.value,
            langue: elements.selectLanguage.value,
            rate: parseInt(elements.rangeRate.value),
            pitch: parseInt(elements.rangePitch.value)
        };
        isConverting = true;
        ouvrirSuivi('lecture_title', 'lecture_arret', false);
        let message = window.t('lecture_finie');
        let erreur = false;
        try {
            for (let i = depuis; i < chapters.length; i++) {
                elements.progressStatusText.textContent = window.t('lecture_chapitre', { i: i + 1, total: chapters.length, titre: chapters[i].title });
                majProgression(Math.round((i / chapters.length) * 100));
                chapters.forEach((_, n) => marquerChapitre(n, n === i ? 'encours' : 'attente'));
                await lecteur.lire(chapters[i].text, options);
                if (lecture.annulee) return;
            }
        } catch (err) {
            if (lecture.annulee) return;
            if (err.name !== 'AbortError') {
                message = window.t('lecture_err', { err: err.message });
                erreur = true;
            } else message = null;
        }
        fermerLecture();
        if (message) showToast(escapeHtml(message), erreur);
    }

    function fermerLecture() {
        isConverting = false;
        elements.progressCard.classList.add('hidden');
        document.getElementById('actionButtonsRow').classList.remove('hidden');
        currentBookData?.chapters.forEach((_, i) => marquerChapitre(i, 'attente'));
    }

    elements.btnCancelConversion.addEventListener('click', () => {
        if (conversionEnCours?.lecture) {
            conversionEnCours.annulee = true;
            lecteur.arreter();
            fermerLecture();
        } else if (confirm("Voulez-vous vraiment annuler la conversion ?")) {
            resetToDropzone();
        }
    });

    async function generateZipArchive() {
        await FileParser.loadLibrary('jszip');
        const zip = new JSZip();
        const folder = zip.folder(elements.metaTitle.value || "Audiobook");
        generatedAudioFiles.forEach(item => {
            folder.file(item.filename, item.blob);
        });

        const zipBlob = await zip.generateAsync({ type: "blob" });
        const downloadUrl = URL.createObjectURL(zipBlob);

        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `${elements.metaTitle.value || 'Audiobook'}_MP3s${suffixeFichier()}.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }

    elements.btnDownloadAudiobook.addEventListener('click', async () => {
        if (generatedAudioFiles.length === 0) return;

        elements.btnDownloadAudiobook.disabled = true;
        elements.btnDownloadAudiobook.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Emballage du paquet audio... 🎁`;

        try {
            if (currentFormat === 'm4b') {
                const author = elements.metaAuthor.value || window.t('unknown_author') || 'Auteur inconnu';
                const title = elements.metaTitle.value || window.t('unknown_title') || 'Audiobook';
                
                // Seul le serveur local sait assembler un vrai M4B, avec FFmpeg
                const serveur = await fetch(`${LOCAL_API}/api/ping`).then(r => r.ok ? r.json() : null).catch(() => null);
                let downloadUrl = null;

                if (serveur && serveur.ffmpeg !== false) {
                    elements.btnDownloadAudiobook.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Création M4B Studio (FFmpeg)... 🎁`;
                    const formData = new FormData();
                    formData.append('title', title);
                    formData.append('author', author);
                    const codecVal = document.querySelector('input[name="m4bMergeCodec"]:checked')?.value || 'aac';
                    formData.append('codec', codecVal);
                    
                    log("🎁 Envoi des chapitres au serveur pour fusion M4B (FFmpeg)...", 'info');
                    if (codecVal === 'aac') {
                        log("⚙️ Encodage parallèle en AAC activé. Le serveur convertit vos chapitres à toute vitesse...", 'info');
                    } else {
                        log("⚡ Copie ultra-rapide sans ré-encodage activée...", 'info');
                    }
                    
                    if (currentBookData.coverUrl) {
                        const coverBlob = await fetch(currentBookData.coverUrl).then(r => r.blob()).catch(() => null);
                        if (coverBlob) formData.append('cover', coverBlob, 'cover.jpg');
                    }
                    generatedAudioFiles.forEach((item, i) => {
                        formData.append('chapters', item.rawBlob || item.blob, `chap_${i}.mp3`);
                        formData.append('chapter_titles', item.title || `Chapitre ${i+1}`);
                    });

                    const mergeRes = await fetch(`${LOCAL_API}/api/merge_m4b`, {
                        method: 'POST',
                        body: formData
                    });
                    if (!mergeRes.ok) {
                        log("❌ Erreur de fusion M4B sur le serveur.", 'error');
                        const detail = await mergeRes.json().then(d => d.detail).catch(() => null);
                        throw new Error(detail || "Erreur du serveur lors de la fusion M4B");
                    }
                    const m4bBlob = await mergeRes.blob();
                    downloadUrl = URL.createObjectURL(m4bBlob);
                    log("✅ Livre M4B généré avec succès ! Le téléchargement démarre.", 'success');
                } else {
                    alert(window.t('m4b_indisponible'));
                    return;
                }

                const a = document.createElement('a');
                a.href = downloadUrl;
                a.download = `${author} - ${title}${suffixeFichier()}.m4b`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);

            } else {
                await generateZipArchive();
            }

        } catch (err) {
            alert(`Erreur d'exportation : ${err.message}`);
        } finally {
            elements.btnDownloadAudiobook.disabled = false;
            elements.btnDownloadAudiobook.innerHTML = libelleTelechargement();
        }
    });

    if (elements.btnDownloadMp3Zip) {
        elements.btnDownloadMp3Zip.addEventListener('click', async () => {
            if (generatedAudioFiles.length === 0) return;
            elements.btnDownloadMp3Zip.disabled = true;
            elements.btnDownloadMp3Zip.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Emballage...`;
            try {
                await generateZipArchive();
            } catch (err) {
                alert(`Erreur d'exportation : ${err.message}`);
            } finally {
                elements.btnDownloadMp3Zip.disabled = false;
                elements.btnDownloadMp3Zip.innerHTML = `<i class="fa-solid fa-file-zipper"></i> <span data-i18n="save_zip_btn">${window.t('save_zip_btn') || "Télécharger en MP3 (.zip)"}</span>`;
            }
        });
    }

    elements.btnDownloadTranscript.addEventListener('click', () => {
        if (!currentBookData) return;
        let fullTranscript = `=== ${elements.metaTitle.value} ===\nAuteur: ${elements.metaAuthor.value}\n\n`;
        currentBookData.chapters.forEach(ch => {
            const textTrim = ch.text.trim();
            const titleTrim = ch.title.trim();
            if (textTrim.toLowerCase().startsWith(titleTrim.toLowerCase())) {
                fullTranscript += `${textTrim}\n\n`;
            } else {
                fullTranscript += `--- ${titleTrim} ---\n\n${textTrim}\n\n`;
            }
        });

        const blob = new Blob([fullTranscript], { type: "text/plain;charset=utf-8" });
        const downloadUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `${elements.metaTitle.value || 'Audiobook'}_Transcript.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    });

    // Cropper Logic
    let cropperInstance = null;
    const cropperModal = document.getElementById('cropperModal');
    const cropperImage = document.getElementById('cropperImage');
    const btnCancelCrop = document.getElementById('btnCancelCrop');
    const btnApplyCrop = document.getElementById('btnApplyCrop');

    if (elements.btnCropCover) {
        elements.btnCropCover.addEventListener('click', async () => {
            if (!currentBookData || !currentBookData.coverUrl) return;
            try {
                await FileParser.loadLibrary('cropper');
            } catch (e) {
                log("❌ Outil de recadrage indisponible.", 'error');
                return;
            }
            cropperImage.src = currentBookData.coverUrl;
            cropperModal.classList.remove('hidden');
            
            if (cropperInstance) cropperInstance.destroy();
            cropperInstance = new Cropper(cropperImage, {
                aspectRatio: 1,
                viewMode: 1,
                autoCropArea: 1,
                background: false
            });
        });
    }
    if (elements.coverPreview) {
        elements.coverPreview.addEventListener('error', () => {
            elements.coverPreview.classList.add('hidden');
            elements.coverPlaceholderIcon.classList.remove('hidden');
            if (elements.btnCropCover) elements.btnCropCover.classList.add('hidden');
            if (currentBookData) currentBookData.coverUrl = null;  // illisible : ne pas la joindre aux fichiers audio
        });
    }

    if (btnCancelCrop) {
        btnCancelCrop.addEventListener('click', () => {
            cropperModal.classList.add('hidden');
            if (cropperInstance) {
                cropperInstance.destroy();
                cropperInstance = null;
            }
        });
    }

    if (btnApplyCrop) {
        btnApplyCrop.addEventListener('click', () => {
            if (!cropperInstance) return;
            const canvas = cropperInstance.getCroppedCanvas({
                width: 800,
                height: 800
            });
            const newCoverUrl = canvas.toDataURL('image/jpeg', 0.9);
            currentBookData.coverUrl = newCoverUrl;
            elements.coverPreview.src = newCoverUrl;
            document.getElementById('coverContainer').style.height = '140px';
            
            cropperModal.classList.add('hidden');
            cropperInstance.destroy();
            cropperInstance = null;
        });
    }

    function bindPlayButton(idx, blob) {
        const playBtn = document.getElementById(`chapter-play-${idx}`);
        if (!playBtn) return;
        
        const titreEcoute = window.t('play_chapter_title');
        playBtn.style.display = '';
        playBtn.title = titreEcoute;
        playBtn.setAttribute('aria-label', `${titreEcoute} : ${idx + 1}. ${currentBookData.chapters[idx].title}`);
        playBtn.onclick = () => {
            const timeSpan = document.getElementById(`chapter-play-time-${idx}`);
            const playIcon = document.getElementById(`chapter-play-icon-${idx}`);
            const formatTime = (secs) => {
                if (isNaN(secs) || secs === Infinity) return '00:00';
                const mins = Math.floor(secs / 60);
                const s = Math.floor(secs % 60);
                return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
            };
            
            if (window.currentPlayingAudio) {
                window.currentPlayingAudio.pause();
                if (window.currentPlayingAudioBtn) {
                    const prevIdx = window.currentPlayingIndex;
                    const prevIcon = document.getElementById(`chapter-play-icon-${prevIdx}`);
                    const prevTime = document.getElementById(`chapter-play-time-${prevIdx}`);
                    if (prevIcon) prevIcon.innerHTML = '<i class="fa-solid fa-circle-play fa-xl" aria-hidden="true"></i>';
                    if (prevTime) {
                        prevTime.style.display = 'none';
                        prevTime.textContent = '';
                    }
                }
                document.getElementById(`chapter-play-${window.currentPlayingIndex}`)?.setAttribute('aria-pressed', 'false');
                if (window.currentPlayingIndex === idx) {
                    window.currentPlayingAudio = null;
                    window.currentPlayingIndex = null;
                    return;
                }
            }
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            audio.play();
            window.currentPlayingAudio = audio;
            window.currentPlayingIndex = idx;
            window.currentPlayingAudioBtn = playBtn;
            playBtn.setAttribute('aria-pressed', 'true');
            
            if (playIcon) playIcon.innerHTML = '<i class="fa-solid fa-circle-pause fa-xl" aria-hidden="true"></i>';
            if (timeSpan) {
                timeSpan.style.display = 'inline';
                timeSpan.textContent = '00:00 / --:--';
            }
            
            audio.ontimeupdate = () => {
                if (timeSpan) {
                    timeSpan.textContent = `${formatTime(audio.currentTime)} / ${formatTime(audio.duration)}`;
                }
            };
            audio.onloadedmetadata = () => {
                if (timeSpan) {
                    timeSpan.textContent = `${formatTime(audio.currentTime)} / ${formatTime(audio.duration)}`;
                }
            };
            audio.onended = () => {
                playBtn.setAttribute('aria-pressed', 'false');
                if (playIcon) playIcon.innerHTML = '<i class="fa-solid fa-circle-play fa-xl" aria-hidden="true"></i>';
                if (timeSpan) {
                    timeSpan.style.display = 'none';
                    timeSpan.textContent = '';
                }
                window.currentPlayingAudio = null;
                window.currentPlayingIndex = null;
            };
        };
    }

    async function saveProjectToServer() {
        if (!currentBookData || !currentProjectId || isGitHubPages) return;
        
        let coverBase64 = "";
        if (elements.coverPreview && !elements.coverPreview.classList.contains('hidden')) {
            coverBase64 = elements.coverPreview.src;
        }
        
        const projectData = {
            id: currentProjectId,
            title: elements.metaTitle.value || currentBookData.title || "Livre sans titre",
            author: elements.metaAuthor.value || currentBookData.author || "Auteur inconnu",
            cover: coverBase64.startsWith("data:") ? coverBase64 : "",
            settings: {
                voice: elements.selectVoice.value,
                rate: parseInt(elements.rangeRate.value),
                pitch: parseInt(elements.rangePitch.value),
                threads: parseInt(elements.selectThreads?.value || '10', 10),
                transition: elements.selectTransition.value
            },
            chapters: currentBookData.chapters.map(ch => ({ title: ch.title, text: ch.text })),
            generatedChapters: generatedAudioFiles.map(item => item.index)
        };
        
        try {
            await fetch('/api/projects', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(projectData)
            });
        } catch (e) {
            console.error("Failed to save project on server", e);
        }
    }

    async function loadProjectsList() {
        if (isGitHubPages) return;
        try {
            const res = await fetch('/api/projects');
            const projects = await res.json();
            
            elements.historyListContainer.innerHTML = '';
            if (projects.length === 0) {
                elements.historyListContainer.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 2rem;" data-i18n="history_empty">${window.t('history_empty')}</div>`;
                return;
            }
            
            projects.forEach(p => {
                const row = document.createElement('div');
                row.className = 'chapter-row';
                row.style.display = 'flex';
                row.style.alignItems = 'center';
                row.style.justifyContent = 'space-between';
                row.style.gap = '1rem';
                row.style.padding = '0.8rem';
                
                const hasCover = typeof p.cover === "string" && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(p.cover);
                const coverImg = hasCover ? `<img src="${escapeHtml(p.cover)}" alt="" style="width: 50px; height: 75px; object-fit: cover; border: 2px solid var(--border-black); border-radius: 4px;" />` : `<div style="width: 50px; height: 75px; background: var(--bg-card); border: 2px solid var(--border-black); border-radius: 4px; display: flex; align-items: center; justify-content: center;"><i class="fa-solid fa-book fa-lg" style="color: var(--text-muted);"></i></div>`;
                
                const pct = p.totalChapters > 0 ? Math.round((p.generatedChapters.length / p.totalChapters) * 100) : 0;
                
                row.innerHTML = `
                    <div style="display: flex; align-items: center; gap: 1rem; flex: 1; min-width: 0;">
                        ${coverImg}
                        <div style="min-width: 0;">
                            <strong style="display: block; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">${escapeHtml(p.title)}</strong>
                            <span style="display: block; font-size: 0.8rem; color: var(--text-muted); text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">${escapeHtml(p.author)}</span>
                            <span style="font-size: 0.75rem; font-weight: bold; color: var(--accent-purple); display: block; margin-top: 4px;">
                                ${window.t('progress_label')} : ${p.generatedChapters.length}/${p.totalChapters} (${pct}%)
                            </span>
                        </div>
                    </div>
                    <div style="display: flex; gap: 8px;">
                        <button class="pill-btn green btn-load-proj" data-id="${escapeHtml(p.id)}" style="padding: 0.4rem 0.8rem; font-size: 0.8rem;">
                            <i class="fa-solid fa-folder-open"></i> ${window.t('history_load')}
                        </button>
                        <button class="pill-btn red btn-delete-proj" data-id="${escapeHtml(p.id)}" aria-label="${escapeHtml(`${window.t('history_delete')} : ${p.title}`)}" style="padding: 0.4rem 0.6rem; font-size: 0.8rem;">
                            <i class="fa-solid fa-trash" aria-hidden="true"></i>
                        </button>
                    </div>
                `;
                elements.historyListContainer.appendChild(row);
            });
            
            // Add click listeners
            elements.historyListContainer.querySelectorAll('.btn-load-proj').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const id = btn.getAttribute('data-id');
                    await loadProject(id);
                });
            });
            
            elements.historyListContainer.querySelectorAll('.btn-delete-proj').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const id = btn.getAttribute('data-id');
                    if (confirm(window.t('history_delete_confirm'))) {
                        await deleteProject(id);
                        await loadProjectsList();
                    }
                });
            });
            
        } catch (e) {
            console.error("Failed to load projects list", e);
        }
    }

    async function deleteProject(id) {
        try {
            await fetch(`/api/projects/${id}`, { method: 'DELETE' });
        } catch (e) {
            console.error("Failed to delete project", e);
        }
    }

    async function loadProject(id) {
        if (isConverting && !confirm("Voulez-vous vraiment annuler la conversion ?")) return;
        try {
            const res = await fetch(`/api/projects/${id}`);
            if (!res.ok) throw new Error("Failed to fetch project");
            const data = await res.json();

            // Arrête la conversion en cours : ses chapitres ne doivent pas se mêler à ce projet
            resetToDropzone();
            currentProjectId = data.id;
            currentBookData = {
                title: data.title,
                author: data.author,
                chapters: data.chapters,
                coverUrl: data.cover || null
            };
            
            // Restore settings
            if (data.settings) {
                elements.selectVoice.value = data.settings.voice || "";
                elements.rangeRate.value = data.settings.rate || 0;
                elements.valRate.textContent = `${data.settings.rate >= 0 ? '+' : ''}${data.settings.rate}%`;
                elements.rangePitch.value = data.settings.pitch || 0;
                elements.valPitch.textContent = `${data.settings.pitch >= 0 ? '+' : ''}${data.settings.pitch}Hz`;
                if (elements.selectThreads) { elements.selectThreads.value = String(data.settings.threads || 10); if (!elements.selectThreads.value) elements.selectThreads.value = '10'; }
                elements.selectTransition.value = normalizeChime(data.settings.transition || "chime3");
                
                const matchedLang = data.settings.voice.startsWith("kokoro_") ? "fr" : (data.settings.voice.startsWith("piper_") ? "fr" : data.settings.voice.split('-').slice(0, 2).join('-'));
                elements.selectLanguage.value = matchedLang.split('-')[0];
                elements.selectLanguage.dispatchEvent(new Event('change'));
                elements.selectVoice.value = data.settings.voice;
                afficherModeVoix();
            }
            
            // Populate meta details card
            elements.metaTitle.value = currentBookData.title;
            elements.metaAuthor.value = currentBookData.author;
            
            const totalWords = currentBookData.chapters.reduce((sum, ch) => sum + ch.text.split(/\s+/).filter(Boolean).length, 0);
            elements.statChapters.textContent = currentBookData.chapters.length;
            elements.statWords.textContent = totalWords.toLocaleString('fr-FR');
            const totalMinutes = Math.round(totalWords / 150);
            const minLabel = window.t('stat_time_min') || "min";
            elements.statEstTime.textContent = totalMinutes > 60 ? `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60} ${minLabel}` : `${totalMinutes} ${minLabel}`;
            
            if (currentBookData.coverUrl) {
                elements.coverPreview.src = currentBookData.coverUrl;
                elements.coverPreview.classList.remove('hidden');
                elements.coverPlaceholderIcon.classList.add('hidden');
                if (elements.btnCropCover) elements.btnCropCover.classList.remove('hidden');
            } else {
                elements.coverPreview.classList.add('hidden');
                elements.coverPlaceholderIcon.classList.remove('hidden');
                if (elements.btnCropCover) elements.btnCropCover.classList.add('hidden');
            }
            
            // Build chapters list UI and restore completed chapters
            const generatedSet = new Set(data.generatedChapters || []);
            generatedAudioFiles = [];
            etatsChapitres = [];
            afficherChapitres(generatedSet);
            afficherPagesEcartees();
            const livreCharge = currentBookData;

            currentBookData.chapters.forEach((ch, idx) => {
                if (generatedSet.has(idx)) {
                    // Fetch completed chapter blob in background
                    (async () => {
                        try {
                            const filename = `chap_${idx}.mp3`;
                            const payload = {
                                text: ch.text,
                                voice: elements.selectVoice.value,
                                rate: parseInt(elements.rangeRate.value),
                                pitch: parseInt(elements.rangePitch.value)
                            };
                            const response = await fetch('/api/tts', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(payload)
                            });
                            if (response.ok) {
                                const audioBlob = await response.blob();
                                // Entre-temps, une conversion a pu commencer ou le livre changer
                                if (currentBookData !== livreCharge || etatsChapitres.length) return;
                                generatedAudioFiles = Bilan.rangerChapitre(generatedAudioFiles, {
                                    filename: filename,
                                    title: ch.title,
                                    blob: audioBlob,
                                    rawBlob: audioBlob,
                                    index: idx
                                });
                                bindPlayButton(idx, audioBlob);
                            }
                        } catch (err) {
                            console.error(`Failed to pre-fetch chapter ${idx} audio:`, err);
                        }
                    })();
                }
            });
            
            // Switch views
            elements.dropzoneCard.classList.add('hidden');
            elements.bookDetailsCard.classList.remove('hidden');
            elements.historyModalOverlay.classList.add('hidden');
            
        } catch (e) {
            console.error("Failed to load project", e);
            alert("Erreur lors du chargement du projet.");
        }
    }

    if (elements.btnHistory) {
        elements.btnHistory.addEventListener('click', () => {
            elements.historyModalOverlay.classList.remove('hidden');
            loadProjectsList();
        });
    }
    
    if (elements.btnCloseHistoryModal) {
        elements.btnCloseHistoryModal.addEventListener('click', () => {
            elements.historyModalOverlay.classList.add('hidden');
        });
    }
    
    if (elements.historyModalOverlay) {
        elements.historyModalOverlay.addEventListener('click', (e) => {
            if (e.target === elements.historyModalOverlay) {
                elements.historyModalOverlay.classList.add('hidden');
            }
        });
    }

    if (elements.btnToggleAdvanced) {
        elements.btnToggleAdvanced.addEventListener('click', () => {
            if (!elements.advancedSettingsBlock) return;
            const isHidden = elements.advancedSettingsBlock.classList.contains('hidden');
            if (isHidden) {
                elements.advancedSettingsBlock.classList.remove('hidden');
                if (elements.lblToggleAdvanced) {
                    elements.lblToggleAdvanced.setAttribute('data-i18n', 'adv_settings_hide');
                    elements.lblToggleAdvanced.textContent = window.t('adv_settings_hide');
                }
            } else {
                elements.advancedSettingsBlock.classList.add('hidden');
                if (elements.lblToggleAdvanced) {
                    elements.lblToggleAdvanced.setAttribute('data-i18n', 'adv_settings_show');
                    elements.lblToggleAdvanced.textContent = window.t('adv_settings_show');
                }
            }
        });
    }

    // Also auto-expand advanced settings when a project is loaded from history
    const originalLoadProject = loadProject;
    loadProject = async function(id) {
        await originalLoadProject(id);
        if (elements.advancedSettingsBlock && elements.advancedSettingsBlock.classList.contains('hidden')) {
            elements.advancedSettingsBlock.classList.remove('hidden');
            if (elements.lblToggleAdvanced) {
                elements.lblToggleAdvanced.setAttribute('data-i18n', 'adv_settings_hide');
                elements.lblToggleAdvanced.textContent = window.t('adv_settings_hide');
            }
        }
    };

});
