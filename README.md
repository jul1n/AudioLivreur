<div align="center">
  <img src="https://img.icons8.com/?size=256&id=w5oD-3a21k0T&format=png" alt="AudioLivreur Logo" width="120">
  <h1>🎧 AudioLivreur</h1>
  <p><b>Vos livres, lus à voix haute ou transformés en livres audio.</b></p>
  <p>Transformez n'importe quel livre (EPUB, PDF, Word) en un livre audio.</p>

  <a href="#fonctionnalités"><strong>Explorer les fonctionnalités »</strong></a>
  <br>
  <a href="https://jul1n.github.io/AudioLivreur/">Version web</a> · <a href="https://github.com/jul1n/AudioLivreur/releases/latest">Télécharger la version pour ordinateur</a>
  <br>
  <br>

  [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
  [![Python](https://img.shields.io/badge/Python-3.10%2B-blue.svg)](https://www.python.org/)
  [![FastAPI](https://img.shields.io/badge/FastAPI-0.100%2B-00a393.svg)](https://fastapi.tiangolo.com/)

</div>

---

## 🚀 Pourquoi choisir AudioLivreur ?

Vous avez des dizaines d'ebooks ou de documents PDF que vous n'avez pas le temps de lire ? **AudioLivreur** est conçu pour vous. Fini les voix robotiques insupportables et les services Cloud coûteux. Nous mettons la puissance des **voix neuronales** directement entre vos mains, avec une simplicité d'utilisation déconcertante.

### ✨ Les 4 Piliers d'AudioLivreur

1. **🎙️ Voix Neuronales Hyper-Réalistes & Mode Hors-ligne**  
   Oubliez les synthèses vocales robotiques. AudioLivreur utilise les algorithmes de pointe de *Microsoft Edge TTS* (le texte est alors envoyé à Microsoft), ainsi que les modèles **Kokoro-TTS** et **Piper**, qui fonctionnent **hors ligne** sur votre machine, sans envoi de données.
2. **⚡ Vitesse Foudroyante & Reprises Instantanées**  
   Générez un livre de 400 pages en quelques minutes grâce au traitement multi-threads parallèle (jusqu'à 20 processus). Si la génération s'interrompt, l'application reprend là où elle s'est arrêtée en une fraction de seconde grâce au cache intelligent.
3. **🔒 Vous savez ce qui part et ce qui reste**  
   Le livre est ouvert et découpé sur votre appareil. Le texte ne part que si vous choisissez une voix en ligne : voir [Vie privée](#vie-privée).
4. **📦 Exports Optimisés (MP3 / M4B avec Chapitres)**  
   Exportez vos livres au format classique **Archive ZIP (MP3 par chapitre)**, ou en fichier **M4B Unique** avec chapitrage intégré. Le serveur gère le transcodage AAC parallèle et le cache intelligent des pistes AAC pour une vitesse de fusion maximale.

---

## 🎯 Fonctionnalités Clés

- **Formats supportés** : `EPUB`, `PDF`, `DOCX`, `TXT`, `MD`. Le texte et les chapitres sont extraits automatiquement.
- **Moteurs TTS locaux** : Intégration transparente de **Kokoro** (Qualité Studio) et **Piper** (Super-rapide sur CPU) pour une utilisation sans connexion internet.
- **Bilan clair** : à la fin, l'application dit si le livre est complet, incomplet (et quels chapitres manquent) ou en échec, et peut relancer seulement ce qui manque.
- **Écoute progressive** : Écoutez chaque chapitre dès qu'il est terminé directement depuis la file d'attente de génération avec affichage du décompte de temps.
- **Fusion M4B avancée** : Choisissez entre le mode standard (Encodage AAC de haute compatibilité) et le mode ultra-rapide (Copie directe).
- **Support multilingue** : Interface et voix disponibles dans 10 langues traduites (Français, Anglais, Espagnol, Allemand, Italien, Portugais, Russe, Chinois, Japonais, Arabe).
- **Transitions immersives** : Ajoutez entre vos chapitres une des 3 clochettes de transition, ou un silence.
- **Métadonnées intégrées** : Couverture, Auteur, Titre et Numéro de chapitre sont injectés automatiquement dans les fichiers audio.
- **Design "Neubrutalist"** : Une interface utilisateur moderne, fluide et réactive.

---

## 🧭 Quelle version choisir ?

| | [Version web](https://jul1n.github.io/AudioLivreur/) | Application locale (ce dépôt) | [Programme Windows et Mac](https://github.com/jul1n/AudioLivreur/releases/latest) |
|---|---|---|---|
| Installation | aucune | Python | un fichier à télécharger |
| Lecture à voix haute | oui, voix de l'appareil | non | non |
| Fichier audio | MP3, en français seulement, avec une voix à télécharger (environ 70 Mo) | MP3 et M4B, 10 langues | MP3 et M4B |

Le programme Windows et Mac est développé à part, sur la branche `desktop-version`.

### Vie privée

| Voix choisie | Ce qui part |
|---|---|
| Version web, voix « Siwis » | rien du livre : le son est calculé dans le navigateur. La voix est téléchargée depuis huggingface.co, après votre accord |
| Version web, voix installée sur l'appareil | rien |
| Version web, voix marquée ☁️ | le texte lu, envoyé au fournisseur de la voix (Microsoft ou Google, selon le navigateur) |
| Application locale, voix Microsoft | **tout le texte du livre**, envoyé à Microsoft |
| Application locale, voix Kokoro ou Piper | rien |

L'application locale garde sur votre ordinateur les livres ouverts (`dependance/projects/`) et les sons déjà créés (`dependance/cache/`).

---

## 🛠️ Installation Rapide

Pour commencer à écouter vos livres en quelques minutes :

### 1. Prérequis
- [Python 3.10+](https://www.python.org/downloads/)
- Optionnel : [FFmpeg](https://ffmpeg.org/download.html), nécessaire pour l'export **M4B** (`winget install Gyan.FFmpeg` sous Windows). Sans FFmpeg, l'export MP3 (ZIP) fonctionne.

### 2. Lancer (Windows)
Double-cliquez sur `AudioLivreur_Lancer.bat` : il installe les dépendances de `dependance/requirements.txt`, démarre le serveur et ouvre **`http://127.0.0.1:8000`**.

### 3. Lancer (manuellement)
```bash
git clone https://github.com/jul1n/AudioLivreur.git
cd AudioLivreur/dependance
python -m pip install -r requirements.txt
python server.py
```
Ouvrez ensuite **`http://127.0.0.1:8000`**.

### 4. Voix hors ligne (facultatif)
Les voix **Kokoro** et **Piper** fonctionnent sans Internet, sans PyTorch (moteur ONNX) :
```bash
python -m pip install -r requirements-voix-locales.txt
```
Fichiers de modèles à télécharger :
- **Kokoro** : `kokoro-v1.0.int8.onnx` (ou `kokoro-v1.0.onnx`) et `voices-v1.0.bin`, depuis les [fichiers de modèle de kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0). L'ancien modèle PyTorch (`kokoro-v1_0.pth`) reste utilisable si vous installez `kokoro` et `torch`.
- **Piper** : `fr_FR-…-medium.onnx` + `.onnx.json`, depuis [piper-voices](https://huggingface.co/rhasspy/piper-voices).

Ils sont cherchés, dans l'ordre, dans :
1. le ou les dossiers de la variable d'environnement `AUDIOLIVREUR_MODELS` ;
2. `dependance/models/` ;
3. le dossier **Documents** de l'utilisateur ;
4. `dependance/cache/`.

Les voix locales sont encodées en MP3 (24 kHz, ≈ 56 kbit/s), comme les voix Microsoft.

### Réglages (variables d'environnement)
| Variable | Rôle | Défaut |
|---|---|---|
| `AUDIOLIVREUR_PORT` | Port du serveur | `8000` |
| `AUDIOLIVREUR_MODELS` | Dossiers des modèles Kokoro/Piper | — |
| `AUDIOLIVREUR_CACHE_MAX_MB` | Taille maximale du cache audio | `2048` |
| `AUDIOLIVREUR_CACHE_MAX_DAYS` | Durée de conservation du cache | `60` |
| `AUDIOLIVREUR_SEGMENT_CHARS` | Taille des segments de texte synthétisés en parallèle (voix Microsoft) | `600` |
| `AUDIOLIVREUR_EDGE_CONNECTIONS` | Connexions simultanées au plus vers Microsoft | `12` |
| `AUDIOLIVREUR_AAC_BITRATE` | Débit audio du livre M4B | `64k` |

### Sécurité
Le serveur n'écoute que sur `127.0.0.1`. Il refuse les requêtes venant d'autres sites web ; seul le site publié `jul1n.github.io` peut utiliser la détection du serveur et la fusion M4B.

La page a une politique de sécurité stricte (`Content-Security-Policy`, en tête de `dependance/index.html`) : tout le code vient du site lui-même. La voix calculée dans la page demande deux exceptions : `'wasm-unsafe-eval'`, pour exécuter du WebAssembly (cela n'autorise pas `eval`), et les adresses `huggingface.co` et `*.hf.co`, pour télécharger la voix. Son empreinte est vérifiée avant usage.

---

## 💡 Comment ça marche ?

1. **Glissez votre fichier** : Déposez votre EPUB, PDF ou DOCX directement dans l'interface.
2. **Faites vos réglages** : Choisissez la voix qui vous plaît (testez-la en direct !), réglez la vitesse et optez pour des transitions sonores.
3. **Lancez** : suivez la progression des chapitres, puis téléchargez votre livre audio.

---

## 🧑‍💻 Développement

```bash
node --test
```
lance les tests (Node 22 ou plus récent, aucune dépendance à installer).

**Mettre le site à jour.** La branche `gh-pages` contient le dossier `dependance/`, sans les fichiers Python, plus un `README.md`, `presentation.html` et `LICENSE` qui lui sont propres. Tout ce qui y est fusionné est publié aussitôt. Depuis une branche partie de `gh-pages` :
```bash
git rm -rq --ignore-unmatch assets css js index.html
git archive master:dependance | tar -x --exclude='*.py' --exclude='requirements*.txt'
git add -A
```

---

## 🤝 Contribution & Open-Source

Imaginé et conçu par [Julien](https://github.com/jul1n). AudioLivreur est un projet Open-Source qui a pour vocation de rendre la culture et la lecture accessibles à tous, sans barrière technologique ni tarifaire.

N'hésitez pas à :
- Ouvrir une **Issue** si vous avez une idée géniale.
- Proposer une **Pull Request** pour améliorer le code.
- Laisser une **Étoile (⭐)** sur GitHub si ce projet vous a été utile !

## 📄 Licence

Le code d'AudioLivreur est sous [licence MIT](LICENSE).

Elle ne couvre pas :
- les livres que vous convertissez, ni les fichiers audio qui en sont tirés : les droits de leurs auteurs et éditeurs s'appliquent ;
- les voix (Microsoft, Kokoro, Piper, Siwis, voix de votre appareil), soumises aux conditions de leurs fournisseurs ;
- les bibliothèques, polices et icônes de tiers, qui gardent leur propre licence : voir [`LICENCES.md`](dependance/js/vendor/LICENCES.md). eSpeak NG, utilisé par la voix de la version web, est sous GPL-3.0.

---
<div align="center">
  <i>Propulsé par FastAPI, Edge TTS, JSZip, et de l'amour pour la lecture.</i>
</div>
