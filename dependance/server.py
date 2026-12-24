import os
import re
import json
import time
import shutil
import hashlib
import logging
import asyncio
import tempfile
import subprocess
from typing import List, Optional

import edge_tts
import uvicorn
from fastapi import FastAPI, HTTPException, Request, Form, UploadFile, File
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, Response, JSONResponse
from fastapi.middleware.gzip import GZipMiddleware
from pydantic import BaseModel, Field

from config import BASE_DIR, CACHE_DIR, PROJECTS_DIR, is_safe_name

APP_VERSION = "0.10.0"
HOST = "127.0.0.1"
PORT = int(os.environ.get("AUDIOLIVREUR_PORT", "8000"))

CACHE_DIR.mkdir(exist_ok=True)
PROJECTS_DIR.mkdir(exist_ok=True)

# Limites
MAX_TTS_CHARS = 100_000                   # texte envoyé en une fois à /api/tts
MAX_JSON_BODY = 50 * 1024 * 1024          # /api/projects (couverture en base64 comprise)
MAX_CHAPTER_BYTES = 300 * 1024 * 1024     # un fichier audio de chapitre
MAX_MERGE_BYTES = 4 * 1024 * 1024 * 1024  # total des fichiers envoyés pour une fusion
MAX_COVER_BYTES = 15 * 1024 * 1024
MAX_CHAPTERS = 2000
# Débit AAC du M4B : la voix source (MP3 Microsoft) est en 48 kbit/s mono, 64k mono suffit.
AAC_BITRATE = os.environ.get("AUDIOLIVREUR_AAC_BITRATE", "64k")
# Voix Microsoft : un chapitre long est découpé en segments synthétisés en parallèle.
EDGE_SEGMENT_CHARS = int(os.environ.get("AUDIOLIVREUR_SEGMENT_CHARS", "600"))
EDGE_MAX_CONNECTIONS = int(os.environ.get("AUDIOLIVREUR_EDGE_CONNECTIONS", "12"))
CACHE_MAX_BYTES = int(os.environ.get("AUDIOLIVREUR_CACHE_MAX_MB", "2048")) * 1024 * 1024
CACHE_MAX_AGE_DAYS = int(os.environ.get("AUDIOLIVREUR_CACHE_MAX_DAYS", "60"))

# Origines autorisées : la page locale elle-même, et le site publié sur GitHub Pages,
# qui n'utilise que la détection du serveur et la fusion M4B.
LOCAL_ORIGINS = {f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}"}
PAGES_ORIGINS = {"https://jul1n.github.io"}
PAGES_ALLOWED_PATHS = {"/api/ping", "/api/merge_m4b"}
ALLOWED_HOSTS = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}

log = logging.getLogger("audiolivreur")
logging.basicConfig(level=logging.WARNING, format="%(levelname)s %(message)s")
logging.getLogger("edge_tts").setLevel(logging.ERROR)

app = FastAPI(title="AudioLivreur Local API", version=APP_VERSION)


@app.middleware("http")
async def security_gate(request: Request, call_next):
    """Bloque les requêtes venues d'autres sites ou d'un autre nom d'hôte.

    - Host : seuls 127.0.0.1 et localhost sont acceptés (protège du « DNS rebinding »).
    - Origin : seule la page locale peut tout utiliser ; le site GitHub Pages peut
      seulement appeler /api/ping et /api/merge_m4b ; tout autre site est refusé,
      y compris pour les envois de formulaire qui échappent au contrôle CORS du navigateur.
    """
    host = (request.headers.get("host") or "").lower()
    if host not in ALLOWED_HOSTS:
        return JSONResponse({"detail": "Hôte non autorisé."}, status_code=403)

    origin = request.headers.get("origin")
    path = request.url.path
    pages_ok = origin in PAGES_ORIGINS and path in PAGES_ALLOWED_PATHS
    if origin and origin not in LOCAL_ORIGINS and not pages_ok:
        return JSONResponse({"detail": "Origine non autorisée."}, status_code=403)

    # Taille maximale des corps JSON (le multipart de la fusion est limité fichier par fichier)
    if request.method in ("POST", "PUT") and path in ("/api/tts", "/api/projects"):
        length = request.headers.get("content-length")
        if length and length.isdigit() and int(length) > MAX_JSON_BODY:
            return JSONResponse({"detail": "Requête trop volumineuse."}, status_code=413)

    # Pré-vol CORS du site GitHub Pages
    if request.method == "OPTIONS" and pages_ok:
        return Response(status_code=204, headers={
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Methods": "GET, POST",
            "Access-Control-Allow-Headers": "Content-Type",
            "Access-Control-Allow-Private-Network": "true",
            "Access-Control-Max-Age": "600",
            "Vary": "Origin",
        })

    response = await call_next(request)

    if pages_ok:
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Vary"] = "Origin"

    ctype = response.headers.get("content-type", "")
    if ("text/" in ctype or "javascript" in ctype) and "charset=" not in ctype.lower():
        response.headers["content-type"] = ctype + "; charset=utf-8"
    elif "charset=cp1252" in ctype.lower():
        response.headers["content-type"] = ctype.lower().replace("charset=cp1252", "charset=utf-8")

    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault("X-Frame-Options", "DENY")
    return response


app.add_middleware(GZipMiddleware, minimum_size=1024)


def server_error(context: str, exc: Exception) -> HTTPException:
    """Journalise le détail côté serveur et renvoie un message générique."""
    log.error("%s : %s", context, exc)
    return HTTPException(status_code=500, detail=f"{context}. Voir la fenêtre du serveur pour le détail.")


# ---------------------------------------------------------------------------
# Cache audio
# ---------------------------------------------------------------------------

def purge_cache():
    """Supprime les fichiers trop anciens, puis les plus anciens au-delà de la taille maximale."""
    try:
        now = time.time()
        files = []
        for entry in os.scandir(CACHE_DIR):
            if not entry.is_file() or entry.name.endswith((".onnx", ".onnx.json", ".pth", ".pt")):
                continue  # ne jamais toucher aux modèles éventuellement rangés ici
            st = entry.stat()
            last_use = max(st.st_atime, st.st_mtime)
            if now - last_use > CACHE_MAX_AGE_DAYS * 86400:
                os.remove(entry.path)
                continue
            files.append((last_use, st.st_size, entry.path))
        total = sum(f[1] for f in files)
        for _, size, path in sorted(files):
            if total <= CACHE_MAX_BYTES:
                break
            os.remove(path)
            total -= size
    except Exception as e:
        log.warning("Nettoyage du cache impossible : %s", e)


# ---------------------------------------------------------------------------
# Synthèse vocale
# ---------------------------------------------------------------------------

class TTSRequest(BaseModel):
    text: str = Field(..., max_length=MAX_TTS_CHARS)
    voice: str = Field("fr-FR-VivienneMultilingualNeural", max_length=128)
    rate: int = Field(0, ge=-100, le=200)
    pitch: int = Field(0, ge=-200, le=200)


def split_for_tts(text: str, limit: int = EDGE_SEGMENT_CHARS) -> List[str]:
    """Découpe le texte en segments d'au plus `limit` caractères, aux fins de paragraphe
    ou de phrase quand c'est possible, pour les synthétiser en parallèle."""
    text = text.strip()
    if len(text) <= limit:
        return [text] if text else []
    pieces = re.split(r"(\n\s*\n|(?<=[.!?…:;])\s+)", text)
    segments, current = [], ""
    for piece in pieces:
        if not piece:
            continue
        if len(current) + len(piece) > limit and current.strip():
            segments.append(current.strip())
            current = ""
        while len(piece) > limit:  # phrase géante sans ponctuation : coupe à un espace
            cut = piece.rfind(" ", 0, limit)
            cut = cut if cut > limit // 2 else limit
            segments.append(piece[:cut].strip())
            piece = piece[cut:]
        current += piece
    if current.strip():
        segments.append(current.strip())
    return segments


_edge_slots: Optional[asyncio.Semaphore] = None


async def edge_segment(text: str, voice: str, rate_str: str, pitch_str: str) -> bytes:
    global _edge_slots
    if _edge_slots is None:
        _edge_slots = asyncio.Semaphore(EDGE_MAX_CONNECTIONS)
    last_error = None
    for attempt in range(3):
        async with _edge_slots:
            try:
                data = bytearray()
                communicate = edge_tts.Communicate(text, voice, rate=rate_str, pitch=pitch_str)
                async for chunk in communicate.stream():
                    if chunk["type"] == "audio":
                        data.extend(chunk["data"])
                if data:
                    return bytes(data)
                last_error = "réponse vide"
            except Exception as e:  # coupure réseau ou limitation : on réessaie
                last_error = e
        await asyncio.sleep(1 + attempt * 2)
    raise RuntimeError(f"Segment non synthétisé : {last_error}")


@app.post("/api/tts")
async def generate_tts(req: TTSRequest):
    voice = req.voice
    for prefix in ("kokoro_", "piper_"):
        if voice.startswith(prefix) and not is_safe_name(voice[len(prefix):]):
            raise HTTPException(status_code=400, detail="Nom de voix invalide.")

    if voice.startswith("kokoro_"):
        try:
            from voix_kokoro import generate_kokoro_tts
        except ImportError:
            raise HTTPException(status_code=501, detail="Voix Kokoro indisponible : installez requirements-voix-locales.txt.")
        try:
            response = await generate_kokoro_tts(req.text, voice[len("kokoro_"):], req.rate, req.pitch, str(CACHE_DIR))
        except ImportError as e:
            log.warning("%s", e)
            raise HTTPException(status_code=501, detail="Voix Kokoro indisponible : voir README (voix locales).")
        return response

    if voice.startswith("piper_"):
        try:
            from voix_piper import generate_piper_tts
        except ImportError:
            raise HTTPException(status_code=501, detail="Voix Piper indisponible : installez requirements-voix-locales.txt.")
        response = await generate_piper_tts(req.text, voice[len("piper_"):], req.rate, req.pitch, str(CACHE_DIR))
        return response

    try:
        raw_key = f"{req.text}|{voice}|{req.rate}|{req.pitch}".encode("utf-8")
        cache_file = CACHE_DIR / f"{hashlib.md5(raw_key).hexdigest()}.mp3"
        if cache_file.exists():
            cached_data = cache_file.read_bytes()
            os.utime(cache_file)  # garde dans le cache les fichiers encore utilisés
            return Response(content=cached_data, media_type="audio/mpeg")

        rate_str = f"+{req.rate}%" if req.rate >= 0 else f"{req.rate}%"
        pitch_str = f"+{req.pitch}Hz" if req.pitch >= 0 else f"{req.pitch}Hz"
        segments = split_for_tts(req.text)
        if not segments:
            raise HTTPException(status_code=400, detail="Texte vide.")
        parts = await asyncio.gather(*(edge_segment(seg, voice, rate_str, pitch_str) for seg in segments))
        audio_data = b"".join(parts)
        if not audio_data:
            raise HTTPException(status_code=502, detail="Aucune donnée audio reçue de Microsoft.")
        cache_file.write_bytes(audio_data)
        return Response(content=audio_data, media_type="audio/mpeg")
    except HTTPException:
        raise
    except Exception as e:
        raise server_error("Erreur de synthèse", e)


@app.get("/api/ping")
async def ping():
    return {"status": "ok", "version": APP_VERSION, "ffmpeg": shutil.which("ffmpeg") is not None}


# ---------------------------------------------------------------------------
# Projets
# ---------------------------------------------------------------------------

class ProjectSaveRequest(BaseModel):
    id: str = Field(..., max_length=128)
    title: str = Field("", max_length=1000)
    author: str = Field("", max_length=1000)
    cover: str = ""  # image en data URL (base64)
    settings: dict = {}
    chapters: list = []
    generatedChapters: list = []


def project_path(project_id: str):
    if not is_safe_name(project_id):
        raise HTTPException(status_code=400, detail="Identifiant de projet invalide.")
    path = (PROJECTS_DIR / f"{project_id}.json").resolve()
    if path.parent != PROJECTS_DIR.resolve():
        raise HTTPException(status_code=400, detail="Identifiant de projet invalide.")
    return path


def safe_cover(value) -> str:
    """N'accepte qu'une image en data URL ; tout le reste est ignoré."""
    if isinstance(value, str) and value.startswith((
            "data:image/png;base64,", "data:image/jpeg;base64,",
            "data:image/webp;base64,", "data:image/gif;base64,")):
        return value
    return ""


@app.get("/api/projects")
async def list_projects():
    res = []
    for file in PROJECTS_DIR.glob("*.json"):
        try:
            data = json.loads(file.read_text(encoding="utf-8"))
            res.append({
                "id": data.get("id"),
                "title": data.get("title"),
                "author": data.get("author"),
                "cover": safe_cover(data.get("cover", "")),
                "settings": data.get("settings", {}),
                "totalChapters": len(data.get("chapters", [])),
                "generatedChapters": data.get("generatedChapters", []),
                "mtime": file.stat().st_mtime,
            })
        except Exception as e:
            log.warning("Projet illisible %s : %s", file.name, e)
    res.sort(key=lambda x: x["mtime"], reverse=True)
    return res


@app.post("/api/projects")
async def save_project(project: ProjectSaveRequest):
    path = project_path(project.id)
    data = project.model_dump() if hasattr(project, "model_dump") else project.dict()
    data["cover"] = safe_cover(data.get("cover"))
    try:
        tmp = path.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        os.replace(tmp, path)
        return {"status": "ok"}
    except Exception as e:
        raise server_error("Enregistrement du projet impossible", e)


@app.get("/api/projects/{project_id}")
async def get_project(project_id: str):
    path = project_path(project_id)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Projet introuvable.")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        data["cover"] = safe_cover(data.get("cover", ""))
        return data
    except Exception as e:
        raise server_error("Lecture du projet impossible", e)


@app.delete("/api/projects/{project_id}")
async def delete_project(project_id: str):
    path = project_path(project_id)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Projet introuvable.")
    try:
        path.unlink()
        return {"status": "ok"}
    except Exception as e:
        raise server_error("Suppression du projet impossible", e)


# ---------------------------------------------------------------------------
# Fusion M4B
# ---------------------------------------------------------------------------

def ffmeta_escape(value: str) -> str:
    """Échappe une valeur pour le format FFMETADATA1 (=, ;, #, \\ et retours à la ligne)."""
    value = (value or "").replace("\r", " ").replace("\n", " ")
    for ch in ("\\", "=", ";", "#"):
        value = value.replace(ch, "\\" + ch)
    return value[:500]


def save_upload(upload: UploadFile, dest: str, limit: int) -> bytes:
    """Copie un fichier envoyé sur disque en vérifiant sa taille ; renvoie son contenu."""
    data = bytearray()
    while True:
        chunk = upload.file.read(1024 * 1024)
        if not chunk:
            break
        data.extend(chunk)
        if len(data) > limit:
            raise HTTPException(status_code=413, detail="Fichier trop volumineux.")
    with open(dest, "wb") as f:
        f.write(data)
    return bytes(data)


@app.post("/api/merge_m4b")
async def merge_m4b(
    title: str = Form("Audiobook"),
    author: str = Form("Auteur inconnu"),
    codec: str = Form("aac"),
    cover: Optional[UploadFile] = File(None),
    chapters: List[UploadFile] = File(...),
    chapter_titles: List[str] = Form(...),
):
    if shutil.which("ffmpeg") is None or shutil.which("ffprobe") is None:
        raise HTTPException(status_code=500, detail="FFmpeg n'est pas installé sur cet ordinateur.")
    if codec not in ("aac", "copy"):
        raise HTTPException(status_code=400, detail="Codec inconnu.")
    if not chapters or len(chapters) > MAX_CHAPTERS:
        raise HTTPException(status_code=400, detail="Nombre de chapitres invalide.")

    temp_dir = tempfile.mkdtemp(prefix="audiolivreur_")
    try:
        cover_path = None
        if cover is not None:
            cover_path = os.path.join(temp_dir, "cover.jpg")
            save_upload(cover, cover_path, MAX_COVER_BYTES)

        chapter_paths, aac_paths, to_transcode = [], [], []
        total = 0
        for i, chap_file in enumerate(chapters):
            mp3_path = os.path.join(temp_dir, f"chap_{i}.mp3")
            file_bytes = save_upload(chap_file, mp3_path, MAX_CHAPTER_BYTES)
            total += len(file_bytes)
            if total > MAX_MERGE_BYTES:
                raise HTTPException(status_code=413, detail="Livre trop volumineux pour la fusion.")
            chapter_paths.append(mp3_path)
            if codec != "copy":
                cache_aac = CACHE_DIR / f"aac{AAC_BITRATE}_{hashlib.md5(file_bytes).hexdigest()}.aac"
                target_aac = os.path.join(temp_dir, f"chap_{i}.aac")
                if cache_aac.exists():
                    shutil.copy2(cache_aac, target_aac)
                else:
                    to_transcode.append((i, mp3_path, target_aac, cache_aac))
                aac_paths.append(target_aac)

        async def probe_duration(chap_path):
            proc = await asyncio.create_subprocess_exec(
                "ffprobe", "-v", "error", "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1", chap_path,
                stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
            out, _ = await proc.communicate()
            try:
                return float(out.decode().strip())
            except ValueError:
                return 0.0

        durations = await asyncio.gather(*(probe_duration(p) for p in chapter_paths))

        metadata_path = os.path.join(temp_dir, "metadata.txt")
        with open(metadata_path, "w", encoding="utf-8") as f:
            f.write(";FFMETADATA1\n")
            f.write(f"title={ffmeta_escape(title)}\n")
            f.write(f"artist={ffmeta_escape(author)}\n\n")
            current_ms = 0
            for i, duration_sec in enumerate(durations):
                end_ms = current_ms + int(duration_sec * 1000)
                chap_title = chapter_titles[i] if i < len(chapter_titles) else f"Chapitre {i + 1}"
                f.write(f"[CHAPTER]\nTIMEBASE=1/1000\nSTART={current_ms}\nEND={end_ms}\n")
                f.write(f"title={ffmeta_escape(chap_title)}\n\n")
                current_ms = end_ms

        def run_ffmpeg(cmd, message):
            proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
            if proc.returncode != 0:
                log.error("FFmpeg : %s", proc.stderr[-2000:])
                raise HTTPException(status_code=500, detail=message)

        if codec == "aac" and to_transcode:
            sem = asyncio.Semaphore(max(1, min(6, os.cpu_count() or 2)))

            async def transcode(idx, src, dst, cache_dst):
                async with sem:
                    proc = await asyncio.create_subprocess_exec(
                        "ffmpeg", "-y", "-i", src, "-vn", "-ac", "1", "-c:a", "aac", "-b:a", AAC_BITRATE, dst,
                        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
                    _, stderr = await proc.communicate()
                    if proc.returncode != 0:
                        log.error("Encodage du chapitre %s : %s", idx, stderr.decode("utf-8", "ignore")[-2000:])
                        raise HTTPException(status_code=500, detail=f"Échec de l'encodage du chapitre {idx + 1}.")
                    try:
                        shutil.copy2(dst, cache_dst)
                    except OSError as e:
                        log.warning("Mise en cache AAC impossible : %s", e)

            await asyncio.gather(*(transcode(*t) for t in to_transcode))

        sources = chapter_paths if codec == "copy" else aac_paths
        concat_path = os.path.join(temp_dir, "concat.txt")
        with open(concat_path, "w", encoding="utf-8") as f:
            for p in sources:
                f.write(f"file '{os.path.basename(p)}'\n")

        joined = os.path.join(temp_dir, "joined.mp3" if codec == "copy" else "joined.aac")
        run_ffmpeg(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", concat_path, "-c", "copy", joined],
                   "Erreur lors de la pré-fusion par FFmpeg.")

        output_m4b = os.path.join(temp_dir, "output.m4b")

        def final_command(with_cover):
            cmd = ["ffmpeg", "-y", "-i", joined, "-i", metadata_path]
            if with_cover:
                cmd += ["-i", cover_path]
            cmd += ["-map_metadata", "1", "-map", "0:a"]
            if with_cover:
                cmd += ["-map", "2:v", "-c:v", "mjpeg", "-disposition:v", "attached_pic"]
            return cmd + ["-map_chapters", "1", "-c:a", "copy", "-f", "mp4", output_m4b]

        message = "Erreur lors de la fusion finale M4B."
        try:
            run_ffmpeg(final_command(bool(cover_path)), message)
        except HTTPException:
            if not cover_path:
                raise
            # Une pochette illisible ne doit pas faire perdre le livre : on recommence sans elle
            log.warning("Pochette illisible : le livre M4B est assemblé sans elle.")
            run_ffmpeg(final_command(False), message)

        with open(output_m4b, "rb") as f:
            m4b_data = f.read()
        return Response(content=m4b_data, media_type="audio/mp4")
    except HTTPException:
        raise
    except Exception as e:
        raise server_error("Erreur pendant la fusion M4B", e)
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)


# ---------------------------------------------------------------------------
# Fichiers de l'interface
# ---------------------------------------------------------------------------

app.mount("/js", StaticFiles(directory=BASE_DIR / "js"), name="js")
app.mount("/css", StaticFiles(directory=BASE_DIR / "css"), name="css")
if (BASE_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=BASE_DIR / "assets"), name="assets")


@app.get("/")
async def root():
    return FileResponse(BASE_DIR / "index.html", media_type="text/html; charset=utf-8",
                        headers={"Cache-Control": "no-cache"})


if __name__ == "__main__":
    purge_cache()
    print("\n=======================================================")
    print(f">>> Serveur AudioLivreur {APP_VERSION} démarré !")
    print(f"Accès depuis le navigateur : http://127.0.0.1:{PORT}")
    print("=======================================================\n")
    uvicorn.run(app, host=HOST, port=PORT, log_level="warning")
