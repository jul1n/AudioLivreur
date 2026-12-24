# Bibliothèques et voix de tiers

Ces fichiers ne sont pas couverts par la licence MIT d'AudioLivreur : chacun garde la sienne.
Ils sont servis par la page elle-même, sans appel à un autre site.

| Fichier | Rôle | Licence | Source |
|---|---|---|---|
| `jszip-3.10.1.min.js` | lire les EPUB, créer les ZIP | MIT (ou GPL-3.0) | https://github.com/Stuk/jszip |
| `pdf-3.11.174.min.js`, `pdf.worker-3.11.174.min.js` | lire les PDF | Apache-2.0 (`pdfjs-LICENSE`) | https://github.com/mozilla/pdf.js |
| `mammoth-1.12.3.browser.min.js` | lire les DOCX | BSD-2-Clause (`mammoth-LICENSE`) | https://github.com/mwilliamson/mammoth.js |
| `browser-id3-writer-4.4.0.js` | titres et pochette des MP3 | MIT | https://github.com/egoroof/browser-id3-writer |
| `onnxruntime-web-1.31.1/` | calculer la voix (le `.wasm` est compressé avec gzip) | MIT, © Microsoft Corporation | https://github.com/microsoft/onnxruntime |
| `lamejs-1.2.7/` | encoder en MP3 (paquet npm `@breezystack/lamejs`) | LGPL-3.0 (`LICENSE`, `COPYING.LESSER`) | https://github.com/shijinyu/lamejs, d'après LAME : https://lame.sourceforge.io |
| `espeak-ng/` | passer du texte aux sons | GPL-3.0 (`COPYING`) | https://github.com/echogarden-project/espeak-ng-emscripten, d'après https://github.com/espeak-ng/espeak-ng |

## eSpeak NG : version modifiée

Les fichiers viennent du paquet npm `@echogarden/espeak-ng-emscripten` 0.3.5. Le 24 décembre 2026, les
données ont été réduites au français et à l'anglais, et la liste des fichiers dans `espeak-ng.js` ajustée
en conséquence ; le programme compilé n'a pas changé. La modification se refait avec
[`espeak-ng/reduire.py`](https://github.com/jul1n/AudioLivreur/blob/master/dependance/js/vendor/espeak-ng/reduire.py).

## Voix « Siwis »

Le modèle `fr_FR-siwis-medium` n'est pas dans ce dépôt : la page le télécharge, après accord, depuis
[piper-voices](https://huggingface.co/rhasspy/piper-voices/tree/main/fr/fr_FR/siwis/medium). Seule sa
configuration est copiée (`assets/voix/`). Il a été entraîné avec les enregistrements
[SIWIS](https://datashare.ed.ac.uk/handle/10283/2353) (CC BY 4.0), à partir d'une voix anglaise
[Hi-Fi TTS](https://www.openslr.org/109/) (CC BY 4.0).
