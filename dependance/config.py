"""Réglages partagés du serveur local AudioLivreur."""
import os
import re
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
CACHE_DIR = BASE_DIR / "cache"
PROJECTS_DIR = BASE_DIR / "projects"

# Noms autorisés pour les identifiants de projet et les voix locales :
# lettres, chiffres, tiret, point et souligné, sans « .. » ni séparateur de dossier.
SAFE_NAME = re.compile(r"^[A-Za-z0-9_\-][A-Za-z0-9_.\-]{0,127}$")


def is_safe_name(value: str) -> bool:
    return bool(value) and bool(SAFE_NAME.match(value)) and ".." not in value


def model_dirs():
    """Dossiers où chercher les modèles Kokoro et Piper, dans l'ordre.

    1. la variable d'environnement AUDIOLIVREUR_MODELS (plusieurs dossiers séparés par « ; ») ;
    2. dependance/models ;
    3. le dossier Documents de l'utilisateur courant ;
    4. dependance/cache (emplacement historique).
    """
    dirs = []
    env = os.environ.get("AUDIOLIVREUR_MODELS", "")
    dirs += [Path(p) for p in env.split(os.pathsep) if p.strip()]
    dirs += [BASE_DIR / "models", Path.home() / "Documents", CACHE_DIR]
    return dirs


def find_model_file(filename: str):
    """Renvoie le premier chemin existant pour ce fichier de modèle, ou None."""
    for d in model_dirs():
        candidate = d / filename
        if candidate.is_file():
            return candidate
    return None
