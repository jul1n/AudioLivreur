try { if (localStorage.getItem("audiolivreur-decouvrir-theme") === "sombre") document.documentElement.dataset.theme = "sombre"; } catch { /* stockage refusé : thème clair */ }
