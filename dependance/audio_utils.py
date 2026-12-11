"""Encodage des voix locales (Kokoro, Piper) en MP3, au même format que les voix Microsoft.

Les voix locales produisaient du WAV non compressé (≈ 172 Mo par heure). Le navigateur le
collait ensuite au silence et aux clochettes en MP3, ce qui donnait des fichiers mélangés.
On encode donc en MP3 mono 24 kHz, à environ 56 kbit/s (≈ 25 Mo par heure), grâce à
libsndfile (paquet soundfile), sans dépendance supplémentaire.
"""
import io

import numpy as np
import soundfile as sf

TARGET_RATE = 24000          # fréquence des voix Microsoft
MP3_COMPRESSION_LEVEL = 0.7  # ≈ 56 kbit/s à 24 kHz mono


def to_float_mono(samples) -> np.ndarray:
    audio = np.asarray(samples)
    if audio.dtype == np.int16:
        audio = audio.astype(np.float32) / 32768.0
    audio = audio.astype(np.float32, copy=False)
    if audio.ndim > 1:
        audio = audio.mean(axis=1)
    return np.clip(audio, -1.0, 1.0)


def resample(audio: np.ndarray, rate: int, target: int = TARGET_RATE) -> np.ndarray:
    if rate == target or audio.size == 0:
        return audio
    duration = audio.size / rate
    n_out = int(round(duration * target))
    x_old = np.linspace(0.0, duration, num=audio.size, endpoint=False)
    x_new = np.linspace(0.0, duration, num=n_out, endpoint=False)
    return np.interp(x_new, x_old, audio).astype(np.float32)


def encode_mp3(samples, rate: int) -> bytes:
    audio = resample(to_float_mono(samples), rate)
    buf = io.BytesIO()
    sf.write(buf, audio, TARGET_RATE, format="MP3",
             bitrate_mode="CONSTANT", compression_level=MP3_COMPRESSION_LEVEL)
    return buf.getvalue()
