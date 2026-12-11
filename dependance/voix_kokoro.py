"""Voix Kokoro hors ligne.

Deux moteurs possibles, choisis au premier appel :
1. kokoro-onnx (recommandé) : sans PyTorch, avec onnxruntime (déjà requis par Piper).
   Fichiers attendus dans un dossier de modèles (voir config.model_dirs) :
   kokoro-v1.0.int8.onnx (ou kokoro-v1.0.onnx) et voices-v1.0.bin.
2. kokoro + PyTorch (ancien moteur) : utilisé seulement si le premier n'est pas disponible,
   avec kokoro-v1_0.pth.
La sortie est encodée en MP3 (audio_utils), comme les voix Microsoft.
"""
import os
import re
import hashlib
import asyncio
from fastapi import HTTPException
from fastapi.responses import Response

from audio_utils import encode_mp3
from config import find_model_file

ONNX_MODELS = ("kokoro-v1.0.int8.onnx", "kokoro-v1.0.fp16.onnx", "kokoro-v1.0.onnx")
ONNX_VOICES = "voices-v1.0.bin"

engine = None        # "onnx" ou "torch"
onnx_model = None
pipeline = None


def _init_onnx() -> bool:
    global onnx_model
    try:
        from kokoro_onnx import Kokoro
    except ImportError:
        return False
    model_path = next((p for p in (find_model_file(m) for m in ONNX_MODELS) if p), None)
    voices_path = find_model_file(ONNX_VOICES)
    if not model_path or not voices_path:
        return False
    print(f"Kokoro (ONNX) : chargement de {model_path}")
    onnx_model = Kokoro(str(model_path), str(voices_path))
    return True


def _init_torch():
    global pipeline
    from kokoro import KPipeline
    from kokoro.model import KModel
    import torch
    local_model_path = find_model_file("kokoro-v1_0.pth")
    local_config_path = find_model_file("config.json")
    if local_model_path:
        print(f"Kokoro (PyTorch) : chargement de {local_model_path}")
        if local_config_path:
            local_model = KModel(model=str(local_model_path), config=str(local_config_path))
        else:
            local_model = KModel(model=str(local_model_path))
        pipeline = KPipeline(lang_code='f', model=local_model)
        for v in ('af_bella', 'ff_siwis'):
            local_voice = find_model_file(f"{v}.pt")
            if local_voice:
                pipeline.voices[v] = torch.load(local_voice, map_location='cpu', weights_only=True)
    else:
        pipeline = KPipeline(lang_code='f')


def init_kokoro():
    global engine
    if engine is not None:
        return
    print("Initialisation de Kokoro (local)... Cela peut prendre quelques instants au premier lancement.")
    if _init_onnx():
        engine = "onnx"
    else:
        try:
            _init_torch()
        except ImportError:
            raise ImportError("Kokoro indisponible : installez requirements-voix-locales.txt "
                              "et placez kokoro-v1.0.int8.onnx et voices-v1.0.bin dans un dossier de modèles.")
        engine = "torch"
    print(f"Kokoro prêt (moteur {engine}).")


def _synthesize(text: str, voice: str, speed: float):
    """Renvoie (échantillons, fréquence)."""
    if engine == "onnx":
        import numpy as np
        parts = [p for p in re.split(r"\n+", text) if p.strip()]
        chunks = []
        rate = 24000
        for part in parts:
            samples, rate = onnx_model.create(part, voice=voice, speed=speed, lang="fr-fr")
            chunks.append(samples)
        return (np.concatenate(chunks) if chunks else np.zeros(0, dtype="float32")), rate
    audio = []
    for _gs, _ps, chunk in pipeline(text, voice=voice, speed=speed, split_pattern=r'\n+'):
        audio.extend(chunk)
    return audio, 24000


async def generate_kokoro_tts(text: str, voice: str, rate: int, pitch: int, cache_dir: str):
    if engine is None:
        await asyncio.to_thread(init_kokoro)
    try:
        raw_key = f"{text}|{voice}|{rate}|{pitch}".encode('utf-8')
        cache_file = os.path.join(cache_dir, f"{hashlib.md5(raw_key).hexdigest()}.mp3")
        if os.path.exists(cache_file):
            with open(cache_file, "rb") as f:
                return Response(content=f.read(), media_type="audio/mpeg")

        # Edge TTS exprime la vitesse en pourcentage, Kokoro en multiplicateur (1.0 = normal)
        speed = max(0.5, min(2.0, 1.0 + (rate / 100.0)))
        real_voice = voice.replace("kokoro_", "")

        def _run():
            samples, sample_rate = _synthesize(text, real_voice, speed)
            if len(samples) == 0:
                raise RuntimeError("Le modèle n'a généré aucun audio.")
            return encode_mp3(samples, sample_rate)

        audio_bytes = await asyncio.to_thread(_run)
        with open(cache_file, "wb") as f:
            f.write(audio_bytes)
        return Response(content=audio_bytes, media_type="audio/mpeg")
    except Exception as e:
        print(f"Erreur de Synthèse Kokoro : {e}")
        raise HTTPException(status_code=500, detail="Erreur de synthèse Kokoro. Voir la fenêtre du serveur pour le détail.")
