# audiolivreur.ai — le site

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Cette branche est la version web d'AudioLivreur, publiée sur **https://jul1n.github.io/AudioLivreur/**.
Le code se modifie sur la branche [`master`](https://github.com/jul1n/AudioLivreur), dossier `dependance/`,
puis est recopié ici : la marche à suivre est dans son README, « Mettre le site à jour ».

## Ce que fait la version web

- Elle ouvre les fichiers EPUB, PDF, DOCX, TXT et MD sur votre appareil.
- Elle lit le livre à voix haute, avec les voix de votre appareil, sans créer de fichier.
- En français, elle crée aussi de vrais MP3, avec une voix à télécharger une fois (environ 70 Mo).
- À la fin, elle dit si le livre est complet et permet de relancer les chapitres manquants.

Pour le M4B, les autres langues et plus de voix, utilisez la
[version pour ordinateur](https://github.com/jul1n/AudioLivreur/releases/latest).

## Vie privée

Le livre n'est jamais envoyé à AudioLivreur. La voix qui crée les MP3 est calculée dans le navigateur ; elle
est téléchargée depuis huggingface.co, après votre accord. Une voix de lecture marquée ☁️ envoie le texte lu à
son fournisseur, Microsoft ou Google selon le navigateur ; une voix installée sur l'appareil n'envoie rien.

## Essayer en local

```bash
python -m http.server 8080
```
Ouvrez ensuite http://localhost:8080. Hors de `github.io`, la page se croit dans l'application locale et cherche
son serveur : pour essayer la version web, publiez-la sur GitHub Pages.

## Licence

Le code est sous [licence MIT](LICENSE). Elle ne couvre ni les livres que vous convertissez, ni les voix, ni
les bibliothèques, polices et icônes de tiers : voir [`LICENCES.md`](js/vendor/LICENCES.md).
