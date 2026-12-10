@echo off
chcp 65001 >nul
title AudioLivreur - Serveur Local
color 0B
cd /d "%~dp0dependance"

echo =======================================================
echo          AUDIOLIVREUR - LANCEMENT DU SERVEUR
echo =======================================================
echo.
echo Verification de Python...
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERREUR] Python n'est pas installe sur votre ordinateur.
    echo L'application AudioLivreur a besoin de Python 3.10 ou plus recent.
    echo.
    set /p dl="Voulez-vous ouvrir la page de telechargement de Python (O/N) ? "
    if /I "%dl%"=="O" (
        start "" https://www.python.org/downloads/
        echo.
        echo [INFO] Lors de l'installation, cochez la case "Add Python to PATH" !
        echo [INFO] Une fois Python installe, fermez cette fenetre et relancez ce script.
    ) else (
        echo Veuillez installer Python depuis le Microsoft Store ou python.org.
    )
    pause
    exit /b 1
)

echo.
echo Verification des dependances (requirements.txt)...
python -m pip install --disable-pip-version-check -q -r requirements.txt
if errorlevel 1 (
    echo.
    echo [ERREUR] L'installation des dependances a echoue. Verifiez votre connexion Internet.
    pause
    exit /b 1
)

where ffmpeg >nul 2>&1
if errorlevel 1 (
    echo.
    echo [INFO] FFmpeg est introuvable : l'export M4B ne sera pas disponible, l'export MP3 fonctionne.
    echo        Pour l'installer : winget install Gyan.FFmpeg
)

echo.
echo [INFO] Voix hors ligne Kokoro et Piper : facultatives, voir requirements-voix-locales.txt.
echo.
echo Lancement du serveur local...
echo Ne fermez pas cette fenetre pendant que vous utilisez l'application.
echo.

start "" cmd /c "timeout /t 3 /nobreak >nul & start "" http://127.0.0.1:8000"
python server.py

pause
