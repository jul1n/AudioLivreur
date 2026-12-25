// Le livre, l'onde et les fichiers en 3D. L'image n'est recalculée que lorsqu'une chose bouge.
import * as THREE from "./vendor/three.module.min.js";
import { chronologie } from "./livre.js";

const L = 2, H = 2.7, PX = 800, PY = 1080, FIN = 28;                      // page : taille, pixels, finesse de la courbe
const MAX_BARRES = 900, MAX_VOLS = 48, TOUR = (330 * Math.PI) / 180;      // l'onde à −50 % fait presque le tour du livre
const ENCRE = "#0f0f0f", PAPIER = "#fffdf8", TITRE = '"Space Grotesk", system-ui, sans-serif', CORPS = 'Georgia, "Times New Roman", serif';
const VIFS = ["#34d399", "#facc15", "#38bdf8", "#f472b6"], PALES = ["#a7f3d0", "#fef08a", "#bae6fd", "#fbcfe8"];
const amorti = (x) => x * x * (3 - 2 * x), borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const toile = (l, h) => { const c = document.createElement("canvas"); c.width = l; c.height = h; return [c, c.getContext("2d")]; };

/* ---- Dessin des pages ---- */
function illustration(x, sujet) {
  const trace = (fond, d, l = 14) => { const p = new Path2D(d); if (fond) { x.fillStyle = fond; x.fill(p); } x.lineWidth = l; x.stroke(p); };
  x.strokeStyle = ENCRE; x.lineJoin = x.lineCap = "round";
  if (sujet === "lettre") {
    trace("#a7f3d0", "M60 330H620V700H60z"); trace(PAPIER, "M130 120H550V470L340 600 130 470z"); trace(null, "M200 210H480M200 280H480M200 350H390", 10);
    trace("#fef08a", "M60 330 340 560 620 330V700H60z"); trace(null, "M60 700 270 505M620 700 410 505"); trace("#f472b6", "M340 520a48 48 0 1 0 .1 0z");
  }
  if (sujet === "barque") {
    trace("#fef08a", "M500 60a80 80 0 1 0 .1 0z"); trace(PAPIER, "M330 110V460H120z"); trace("#fbcfe8", "M365 170V460H540z"); trace(null, "M347 90V500", 16);
    trace("#34d399", "M70 490H620L540 620H160z"); trace("#38bdf8", "M10 640q55-60 110 0t110 0 110 0 110 0 110 0 110 0V760H10z"); trace(null, "M90 700q40-30 80 0M320 710q40-30 80 0M530 700q30-25 60 0", 10);
  }
  if (sujet === "phare") {
    trace("#fef08a", "M380 170 670 70V300L380 220z"); trace("#fef08a", "M300 170 10 70V300L300 220z"); trace(PAPIER, "M270 260H410L460 690H220z");
    trace("#f472b6", "M260 350H420L432 450H248zM238 550H444L456 650H226z"); trace("#38bdf8", "M280 150H400V260H280z"); trace("#0f0f0f", "M265 150 340 80 415 150z"); trace("#34d399", "M60 760q280-150 560 0z");
  }
  if (sujet === "crayon") {
    trace("#38bdf8", "M60 130H620V450H330L230 560V450H60z"); trace(null, "M150 230H530M150 320H430", 16);
    x.save(); x.translate(400, 520); x.rotate(-0.75); trace("#fef08a", "M-190 -45H150V45H-190z"); trace("#fbcfe8", "M150-45H215V45H150z"); trace(PAPIER, "M-190-45-280 0-190 45z"); trace(ENCRE, "M-250-14-280 0-250 14z", 6); x.restore();
  }
}

function fondDePage(x, gauche) {
  x.fillStyle = PAPIER; x.fillRect(0, 0, PX, PY);
  const g = x.createLinearGradient(gauche ? PX : 0, 0, gauche ? PX - 170 : 170, 0);
  g.addColorStop(0, "rgba(70,55,30,.32)"); g.addColorStop(1, "rgba(70,55,30,0)");
  x.fillStyle = g; x.fillRect(0, 0, PX, PY);
}

function pageGauche(c, i) {
  const [t, x] = toile(PX, PY);
  fondDePage(x, true);
  x.fillStyle = ENCRE; x.textAlign = "left";
  let corps = 104; do { x.font = `700 ${corps--}px ${TITRE}`; } while (x.measureText(c.titre).width > 640);
  x.fillText(c.titre, 64, 190);
  x.font = `700 44px ${TITRE}`; x.fillText(`Chapitre ${i + 1}`, 66, 92);
  x.save(); x.translate(50, 250); illustration(x, c.image); x.restore();
  return t;
}

/** Place les mots, au plus grand corps qui tienne dans la page. */
function mettreEnPage(x, c) {
  for (let corps = 82; ; corps -= 3) {
    x.font = `${corps}px ${CORPS}`;
    const gauche = 92, droite = PX - 60, ligne = corps * 1.42, espace = x.measureText(" ").width, cadres = [];
    let px = gauche, py = 150, large = 0;
    c.mots.forEach((m, i) => {
      const l = x.measureText(m.texte).width;
      large = Math.max(large, l);
      if (px > gauche && px + l > droite) { px = gauche; py += ligne; }
      cadres.push({ x: px, y: py, l, h: corps });
      px += l + espace;
      if (i === c.phrases[m.phrase].dernier && c.phrases[m.phrase].finParagraphe) { px = gauche; py += ligne * 1.35; }
    });
    if ((py < PY - 40 && large <= droite - gauche) || corps <= 25) return { corps, cadres };
  }
}

function peindreTexte(p, lus) { // lus : faux pour la page propre, sans ombre ni surlignage
  const { x, c, plan } = p;
  if (lus) fondDePage(x, false); else { x.fillStyle = PAPIER; x.fillRect(0, 0, PX, PY); }
  x.textAlign = "left"; x.textBaseline = "alphabetic";
  c.mots.forEach((m, i) => {
    const r = plan.cadres[i];
    if (p.lus.has(i)) {
      const suite = i < c.phrases[m.phrase].dernier && p.lus.has(i + 1) && plan.cadres[i + 1].y === r.y;
      x.fillStyle = PALES[m.phrase % 4]; x.fillRect(r.x - 5, r.y - r.h * 0.88, (suite ? plan.cadres[i + 1].x - r.x : r.l + 10), r.h * 1.2);
    }
  });
  x.font = `${plan.corps}px ${CORPS}`;
  c.mots.forEach((m, i) => { x.fillStyle = lus && !p.lus.has(i) ? "#6d675c" : ENCRE; x.fillText(m.texte, plan.cadres[i].x, plan.cadres[i].y); });
  if (!c.mots.length) { x.fillStyle = "#6d675c"; x.font = `italic 58px ${CORPS}`; x.fillText("Écrivez quelque chose…", 92, 170); }
}

/* ---- Courbe du papier ---- */
const repos = (u) => 0.85 * Math.exp(-7 * u) - 0.055;                      // pente d'une page posée
function profil(tour) {                                                    // 0 : à droite, 1 : à gauche ; le bord extérieur part le premier
  const pts = [[0, 0]];
  let x = 0, y = 0;
  for (let i = 0; i < FIN; i++) {
    const u = (i + 0.5) / FIN, k = amorti(borne(tour * 1.5 - 0.5 * (1 - u))), a = repos(u) * (1 - k) + (Math.PI - repos(u)) * k;
    x += (Math.cos(a) * L) / FIN; y += (Math.sin(a) * L) / FIN; pts.push([x, y]);
  }
  return pts;
}
function feuille() {
  const g = new THREE.PlaneGeometry(1, 1, FIN, 1), dos = new THREE.BufferGeometry(), uv = g.attributes.uv.array.slice();
  for (let i = 0; i < uv.length; i += 2) uv[i] = 1 - uv[i];
  dos.setIndex(g.index); dos.setAttribute("position", g.attributes.position); dos.setAttribute("normal", g.attributes.normal); dos.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.userData.plier = (tour) => {
    const p = g.attributes.position;
    profil(tour).forEach(([x, y], i) => { p.setXYZ(i, x, y, -H / 2); p.setXYZ(i + FIN + 1, x, y, H / 2); });
    p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); dos.boundingSphere = g.boundingSphere;
  };
  return [g, dos];
}

export function creerScene(hote, livre, { calme, vitesse: vitesseInitiale, noms, surMot, surPage, surPiste }) {
  const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap;
  const el = rendu.domElement; el.setAttribute("aria-hidden", "true");
  const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const mat = (couleur, plus) => new THREE.MeshLambertMaterial({ color: couleur, ...plus });
  const monde = new THREE.Scene(), camera = new THREE.PerspectiveCamera(27, 1, 0.5, 80);
  const ciel = new THREE.HemisphereLight(0xffffff, 0xe8e0cf, 2.35), lampe = new THREE.DirectionalLight(0xfffaf0, 1.35);
  lampe.position.set(-4, 10, 5); lampe.castShadow = true; lampe.shadow.mapSize.set(2048, 2048); lampe.shadow.normalBias = 0.03; lampe.shadow.bias = -0.0004;
  Object.assign(lampe.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 26 });
  const plateau = new THREE.Group();                                       // tout ce que le visiteur fait pivoter
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.16 }));
  sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true;
  monde.add(ciel, lampe, sol, plateau);

  const contours = new THREE.MeshBasicMaterial({ color: ENCRE, side: THREE.BackSide });
  function boite(l, h, p, matiere, trait = 0.035) {                        // boîte cernée d'encre, comme les cartes de l'application
    const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), matiere);
    m.add(new THREE.Mesh(new THREE.BoxGeometry(l + trait * 2, h + trait * 2, p + trait * 2), contours));
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  /* ---- Livre ---- */
  const objet = new THREE.Group(), PENTE = 0.42;
  objet.position.set(0, 0.86, 0.1); objet.rotation.x = PENTE; plateau.add(objet);
  const couverture = boite(L * 2 + 0.16, 0.07, H + 0.2, mat("#34d399"), 0.04); couverture.position.y = -0.25; objet.add(couverture);
  const pied = boite(1.5, 0.42, 1.1, mat("#facc15")); pied.position.set(0, 0.21, -0.1); plateau.add(pied);
  for (const s of [1, -1]) {
    const pts = profil(0), f = new THREE.Shape();
    f.moveTo(0, -0.21); pts.forEach(([x, y]) => f.lineTo(x * s, y - 0.012)); f.lineTo(pts.at(-1)[0] * s, -0.21);
    const bloc = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: H, bevelEnabled: false }), mat("#efe8d6")); bloc.position.z = -H / 2; bloc.castShadow = bloc.receiveShadow = true; objet.add(bloc);
    for (let k = 0; k < 5; k++) objet.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x * s, -0.2 + (y + 0.2) * (k / 4) , H / 2 + 0.006))), new THREE.LineBasicMaterial({ color: k % 4 ? "#a79c84" : ENCRE })));
  }
  const pages = livre.map((c, i) => {
    const [t, x] = toile(PX, PY), [tp, xp] = toile(PX, PY);
    const p = { c, x, lus: new Set(), gauche: texture(pageGauche(c, i)), droite: texture(t), nette: texture(tp), xp, sale: false };
    composer(p); return p;
  });
  function composer(p) {
    p.plan = mettreEnPage(p.x, p.c);
    const lus = p.lus; p.lus = new Set(); const x = p.x; p.x = p.xp; peindreTexte(p, false); p.x = x; p.lus = lus; p.nette.needsUpdate = true; // sert aux mots qui s'envolent
    peindreTexte(p, true); p.droite.needsUpdate = true;
  }
  const poser = (tour, haut) => {
    const [g, dos] = feuille(), r = { g, recto: new THREE.Mesh(g, mat("#fff")), verso: new THREE.Mesh(dos, mat("#fff", { side: THREE.BackSide })), groupe: new THREE.Group() };
    g.userData.plier(tour); r.groupe.position.y = haut; r.groupe.add(r.recto, r.verso); r.recto.receiveShadow = r.verso.receiveShadow = true; objet.add(r.groupe);
    for (const m of [r.recto, r.verso]) m.frustumCulled = false;
    return r;
  };
  const aGauche = poser(1, 0), aDroite = poser(0, 0), mobile = poser(0, 0.012);
  aGauche.recto.visible = aDroite.verso.visible = mobile.groupe.visible = false; mobile.recto.castShadow = true;
  const habiller = (m, t) => { if (m.material.map !== t) { m.material.map = t; m.material.needsUpdate = true; } };

  /* ---- Onde : une barre par lettre envoyée à la voix ---- */
  let rx = 3.35, rz = 2.75;
  const socle = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: ENCRE })); socle.position.y = 0.02; plateau.add(socle);
  const barres = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mat("#fff"), MAX_BARRES);
  barres.castShadow = true; barres.frustumCulled = false; barres.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9); plateau.add(barres);
  let onde = [], durees = null, allure = vitesseInitiale, but = vitesseInitiale, echelle = 1, survolMot = -1, parle = -1;

  function construireOnde(pleine) {
    const { c } = pages[page];
    onde = c.mots.flatMap((m, i) => m.barres.map((h, k) => ({ mot: i, k: (k + 0.5) / m.barres.length, n: m.barres.length, h, but: pleine ? 1 : 0, val: 0, v: 0, retard: 0 }))).slice(0, MAX_BARRES);
    onde.forEach((b, i) => barres.setColorAt(i, teinte.set(VIFS[c.mots[b.mot].phrase % 4])));
    if (barres.instanceColor) barres.instanceColor.needsUpdate = true;
    barres.count = onde.length;
    echelle = TOUR / (2 * Math.max(chronologie(c, 1).duree, 8));
    if (calme.matches) onde.forEach((b) => (b.val = b.but));
  }
  const teinte = new THREE.Color(), M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Vector3(), HAUT = new THREE.Vector3(0, 1, 0);
  const surAnneau = (t, v = P) => { const a = (t - durees.duree / 2) * echelle; return v.set(rx * Math.sin(a), 0.03, -rz * Math.cos(a)); };
  function placerOnde() {
    const { c } = pages[page];
    durees = chronologie(c, allure);
    onde.forEach((b, i) => {
      const m = c.mots[b.mot], d = m.duree / allure, t = durees.debuts[b.mot] + d * b.k;
      surAnneau(t);
      const a = (t - durees.duree / 2) * echelle, pas = (d / b.n) * echelle * Math.hypot(rx * Math.cos(a), rz * Math.sin(a));
      Q.setFromAxisAngle(HAUT, -Math.atan2(rz * Math.sin(a), rx * Math.cos(a)));
      const actif = b.mot === survolMot || b.mot === parle ? 1.45 : 1;
      E.set(Math.max(0.012, pas * 0.74), 0.045 + b.h * 1.75 * Math.max(0, b.val) * actif, 0.2);
      barres.setMatrixAt(i, M.compose(P, Q, E));
    });
    barres.instanceMatrix.needsUpdate = true;
  }

  /* ---- Mots qui s'envolent ---- */
  const vols = Array.from({ length: MAX_VOLS }, () => {
    const g = new THREE.PlaneGeometry(1, 1), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), dos = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: ENCRE, side: THREE.DoubleSide }));
    const groupe = new THREE.Group(); dos.position.z = -0.006; groupe.add(m, dos); groupe.visible = false; plateau.add(groupe);
    return { g, m, dos, groupe, t: -1, a: new THREE.Vector3(), b: new THREE.Vector3() };
  });
  let prochain = 0;
  const pts0 = profil(0), couche = new THREE.Quaternion().setFromEuler(new THREE.Euler(PENTE - Math.PI / 2, 0, 0)), debout = new THREE.Quaternion();
  function envoler(i, vite) {
    const p = pages[page], r = p.plan.cadres[i], o = vols[prochain = (prochain + 1) % MAX_VOLS];
    if (o.t >= 0) poserMot(o);
    const x0 = r.x - 14, y0 = r.y - r.h * 0.95, l = r.l + 28, h = r.h * 1.36, uv = o.g.attributes.uv;
    const u0 = x0 / PX, u1 = (x0 + l) / PX, v0 = 1 - (y0 + h) / PY, v1 = 1 - y0 / PY;
    uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0); uv.needsUpdate = true;
    habiller(o.m, p.nette);
    const u = borne((x0 + l / 2) / PX) * FIN, k = Math.min(FIN - 1, Math.floor(u)), [ax, ay] = pts0[k], [bx, by] = pts0[k + 1];
    objet.updateMatrix();
    o.a.set(ax + (bx - ax) * (u - k), ay + (by - ay) * (u - k) + 0.03, ((y0 + h / 2) / PY - 0.5) * H).applyMatrix4(objet.matrix);
    Object.assign(o, { mot: i, t: 0, large: (l / PX) * L, haut: (h / PY) * H, duree: vite ? 0.5 : 0.72, vite });
    o.m.scale.set(o.large, o.haut, 1); o.dos.scale.set(o.large + 0.035, o.haut + 0.035, 1);
    o.groupe.visible = true;
  }
  function poserMot(o) { o.t = -1; o.groupe.visible = false; dresser(o.mot); }
  function dresser(i) { for (const b of onde) if (b.mot === i) { b.but = 1; b.retard = calme.matches ? 0 : b.k * 0.12; if (calme.matches) b.val = 1; } }

  /* ---- Fichiers ---- */
  const pistes = noms.map((nom, i) => {
    const [t, x] = toile(512, 240), tx = texture(t);
    const cote = mat("#fff"), m = boite(1.5, 0.7, 0.16, [cote, cote, cote, cote, new THREE.MeshLambertMaterial({ map: tx }), cote]);
    m.rotation.order = "YXZ"; m.userData.piste = i; monde.add(m);
    const p = { m, x, tx, cote, nom, etat: null, saut: 0, tour: 0, base: new THREE.Vector3(), taille: 1, leve: 0 };
    etiqueter(p, i); return p;
  });
  function etiqueter(p, i) {
    const { x } = p, fait = p.etat;
    p.cote.color.set(fait ? VIFS[i % 4] : "#ded8c9");
    x.fillStyle = fait ? PALES[i % 4] : "#efebe0"; x.fillRect(0, 0, 512, 240);
    x.fillStyle = ENCRE; x.textBaseline = "alphabetic";
    x.textAlign = "left"; x.font = `700 92px ${TITRE}`; x.fillText(String(i + 1).padStart(3, "0"), 26, 98);
    x.textAlign = "right"; x.font = `700 44px ${TITRE}`; x.fillText(fait ? `${Math.round(fait.duree)} s` : "à faire", 486, 92);
    if (fait) { const h = livre[i].mots.flatMap((m) => m.barres), n = 46; for (let k = 0; k < n; k++) { const v = h[Math.floor((k * h.length) / n)] * 84; x.fillRect(26 + k * 10.1, 170 - v / 2, 6, v); } }
    else for (let k = 0; k < 23; k++) x.fillRect(26 + k * 20.4, 167, 9, 6);
    p.tx.needsUpdate = true;
  }

  /* ---- Pages : tourner, glisser ---- */
  let page = 0, geste = null, tourne = null;                               // tourne : { de, vers, t, but }
  function montrer(i) {
    habiller(aGauche.verso, pages[i].gauche); habiller(aDroite.recto, pages[i].droite); mobile.groupe.visible = false;
  }
  function preparer(de, vers) {
    const avance = vers > de, haut = avance ? de : vers, bas = avance ? vers : de;
    habiller(mobile.recto, pages[haut].droite); habiller(mobile.verso, pages[bas].gauche);
    habiller(aGauche.verso, pages[haut].gauche); habiller(aDroite.recto, pages[bas].droite);
    tourne = { de, vers, t: avance ? 0 : 1, but: avance ? 1 : 0 };
    mobile.g.userData.plier(tourne.t); mobile.groupe.visible = true;
  }
  function changer(i) {
    vols.forEach((o) => { o.t = -1; o.groupe.visible = false; });
    const lus = pages[i].lus; lus.clear(); livre[i].mots.forEach((_, k) => lus.add(k)); pages[i].sale = true;
    page = i; parle = survolMot = -1; construireOnde(true);
    onde.forEach((b) => (b.retard = calme.matches ? 0 : 0.12 + (b.mot / Math.max(1, livre[i].mots.length)) * 0.5));
  }
  function finirTour() {
    const { t, vers, de } = tourne, i = (t === 1) === (vers > de) ? vers : de;
    tourne = null; montrer(i);
  }

  /* ---- Cadrage ---- */
  let etroit = null, visible = true, image = 0, avant = 0, entree = 1;
  const vue = { az: 0, azBut: 0, x: 0, y: 0, vx: 0, vy: 0, d: 14, cy: 0.5 }, cible = new THREE.Vector3();
  const viserCamera = (d, cy, az, ele) => { camera.position.set(Math.sin(az) * Math.cos(ele) * d, cy + Math.sin(ele) * d, Math.cos(az) * Math.cos(ele) * d); camera.lookAt(cible.set(0, cy, 0)); camera.updateMatrixWorld(); };
  const ELE = 0.74;
  function disposer() {
    const { clientWidth: l, clientHeight: h } = hote;
    if (!l || !h) return;
    camera.aspect = l / h; camera.updateProjectionMatrix(); rendu.setSize(l, h, false);
    const serre = l < 560;
    if (serre !== etroit) {
      etroit = serre; [rx, rz] = serre ? [2.62, 2.75] : [3.35, 2.8];
      const f = new THREE.Shape(), trou = new THREE.Path(); f.absellipse(0, 0, rx + 0.17, rz + 0.17, 0, Math.PI * 2); trou.absellipse(0, 0, rx - 0.17, rz - 0.17, 0, Math.PI * 2); f.holes.push(trou);
      socle.geometry.dispose(); socle.geometry = new THREE.ShapeGeometry(f, 72).rotateX(-Math.PI / 2);
      pistes.forEach((p, i) => { p.taille = serre ? 0.88 : 1; p.base.set((i - (pistes.length - 1) / 2) * (serre ? 1.45 : 1.72), 0.35 * p.taille, rz + 0.72); });
    }
    const pts = []; // le cadre contient l'anneau, ses barres et les fichiers
    for (let a = 0; a < 6.28; a += 0.4) pts.push([(rx + 0.25) * Math.sin(a), 0, -(rz + 0.25) * Math.cos(a)], [(rx + 0.1) * Math.sin(a), Math.cos(a) > -0.2 ? 1.75 : 0.2, -(rz + 0.1) * Math.cos(a)]);
    for (const s of [-1, 1]) pts.push([s * (pistes.at(-1).base.x + 0.8 * pistes[0].taille), 0, rz + 0.85]);
    let d = 14, cy = 0.4;
    for (let n = 0; n < 14; n++) {
      viserCamera(d, cy, 0, ELE);
      let x = 0, bas = 9, haut = -9;
      for (const p of pts) { P.fromArray(p).project(camera); x = Math.max(x, Math.abs(P.x)); bas = Math.min(bas, P.y); haut = Math.max(haut, P.y); }
      cy += ((haut + bas) / 2) * d * Math.tan((camera.fov * Math.PI) / 360) * 0.9;
      d *= Math.max(x, (haut - bas) / 2) / 0.955;
    }
    vue.d = d; vue.cy = cy;
    demander();
  }

  /* ---- Image ---- */
  function dessiner(maintenant) {
    image = 0;
    const dt = Math.min(0.05, (maintenant - avant) / 1000 || 0.016); avant = maintenant;
    let bouge = false;
    const immobile = calme.matches;
    const vers = (o, cle, but2, k = 7) => { const e = but2 - o[cle]; if (Math.abs(e) < 0.0006 || immobile) o[cle] = but2; else { o[cle] += e * (1 - Math.exp(-dt * k)); bouge = true; } };
    if (entree < 1) { entree = immobile ? 1 : Math.min(1, entree + dt / 1.1); bouge = true; }
    if (tourne && !geste?.page) {
      const s = Math.sign(tourne.but - tourne.t);
      tourne.t = immobile ? tourne.but : borne(tourne.t + s * dt * 1.55); bouge = true;
      mobile.g.userData.plier(tourne.t);
      if (tourne.t === tourne.but) finirTour();
    }
    for (const o of vols) {
      if (o.t < 0) continue;
      bouge = true; o.t += dt / o.duree;
      if (o.t >= 1) { poserMot(o); continue; }
      const m = pages[page].c.mots[o.mot]; surAnneau(durees.debuts[o.mot] + m.duree / allure / 2, o.b); o.b.y = 1.2;
      const k = amorti(o.t), arc = Math.sin(Math.PI * o.t);
      o.groupe.position.lerpVectors(o.a, o.b, k); o.groupe.position.y += arc * 1.35;
      debout.copy(camera.quaternion).premultiply(Q.copy(plateau.quaternion).invert());
      o.groupe.quaternion.slerpQuaternions(couche, debout, borne(o.t * 2.2)); o.groupe.rotateZ(Math.sin(o.t * 6 + o.mot) * 0.12);
      const e = (1 + arc * 0.75) * (o.t > 0.8 ? 1 - (o.t - 0.8) * 4.2 : 1); o.groupe.scale.setScalar(Math.max(0.1, e));
    }
    for (const b of onde) {
      if (b.retard > 0) { b.retard -= dt; bouge = true; continue; }
      if (immobile) { b.val = b.but; continue; }
      const e = b.but - b.val;
      if (Math.abs(e) < 0.002 && Math.abs(b.v) < 0.01) { b.val = b.but; b.v = 0; continue; }
      b.v += (e * 190 - b.v * 15) * dt; b.val += b.v * dt; bouge = true;   // ressort
    }
    const allureObjet = { a: allure }; vers(allureObjet, "a", but, 11); allure = allureObjet.a;
    placerOnde();
    pistes.forEach((p, i) => {
      vers(p, "saut", 0, 4.5); vers(p, "leve", p.survol ? 0.16 : 0, 10);
      const e = 1 - Math.pow(1 - borne(entree * 2.2 - 0.3 - i * 0.2), 3);
      p.m.position.copy(p.base); p.m.position.y += p.leve + Math.sin(Math.PI * p.saut) * 1.1 + (1 - e) * 2.4;
      p.m.scale.setScalar(p.taille * Math.max(0.001, e)); p.m.rotation.set(-0.32 - p.saut * Math.PI * 2, 0, 0);
    });
    for (const p of pages) if (p.sale) { p.sale = false; peindreTexte(p, true); p.droite.needsUpdate = true; }
    vers(vue, "az", vue.azBut, 9); vers(vue, "vx", vue.x, 5); vers(vue, "vy", vue.y, 5);
    const o = 1 - Math.pow(1 - entree, 3);
    plateau.rotation.y = vue.az - (1 - o) * 0.9;
    objet.position.y = 0.86 + (1 - o) * 1.3; objet.rotation.x = PENTE + (1 - o) * 0.5;
    viserCamera(vue.d, vue.cy, vue.vx * 0.09, ELE + vue.vy * 0.05);
    rendu.render(monde, camera);
    if (bouge) demander();
  }
  const demander = () => { if (!image && visible && !document.hidden) image = requestAnimationFrame(dessiner); };

  /* ---- Souris et doigt ---- */
  const rayon = new THREE.Raycaster(), point = new THREE.Vector2(), cibles = [aDroite.recto, aGauche.verso, barres, ...pistes.map((p) => p.m)];
  function viser(e) {
    const r = el.getBoundingClientRect();
    point.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    rayon.setFromCamera(point, camera);
    const t = rayon.intersectObjects(cibles, false)[0];
    if (!t) return {};
    if (t.object.userData.piste !== undefined) return { piste: t.object.userData.piste };
    if (t.object === barres) return { mot: onde[t.instanceId]?.mot };
    if (t.object === aGauche.verso) return { page: -1 };
    const x = t.uv.x * PX, y = (1 - t.uv.y) * PY, mot = pages[page].plan.cadres.findIndex((c) => x > c.x - 12 && x < c.x + c.l + 12 && y > c.y - c.h * 1.1 && y < c.y + c.h * 0.4);
    return { page: 1, mot: mot < 0 ? undefined : mot };
  }
  function survoler(v) {
    const mot = v.mot ?? -1;
    el.style.cursor = v.piste !== undefined || mot >= 0 ? "pointer" : "grab";
    pistes.forEach((p, i) => (p.survol = i === v.piste));
    survolMot = mot; demander();
  }
  el.addEventListener("pointerdown", (e) => {
    if (e.button || geste) return;
    const v = tourne ? {} : viser(e);
    geste = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, v, az: vue.azBut, page: false, bouge: false };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", (e) => {
    if (!geste) {
      if (e.pointerType === "touch") return;
      survoler(viser(e));
      if (!calme.matches) { vue.x = point.x; vue.y = point.y; }
      return;
    }
    if (e.pointerId !== geste.id) return;
    const dx = e.clientX - geste.x0, large = el.clientWidth;
    if (!geste.bouge && Math.abs(dx) > 7) {
      geste.bouge = true; el.style.cursor = "grabbing";
      const vers = page + (dx < 0 ? 1 : -1);
      if (geste.v.page && !tourne && vers >= 0 && vers < pages.length) { preparer(page, vers); geste.page = true; }
    }
    if (!geste.bouge) return;
    geste.vit = e.clientX - geste.x; geste.x = e.clientX;
    if (geste.page) {
      const k = borne((tourne.but ? -dx : dx) / (large * 0.42));
      tourne.t = tourne.but ? k : 1 - k; mobile.g.userData.plier(tourne.t);
    } else vue.azBut = borne(geste.az + (dx / large) * 2.4, -1.1, 1.1);
    demander();
  });
  function lacher(e, annule) {
    if (!geste || e.pointerId !== geste.id) return;
    const g = geste; geste = null;
    if (g.page) {
      const k = tourne.but ? tourne.t : 1 - tourne.t, sens = tourne.but ? -g.vit : g.vit;
      if (!annule && (k > 0.4 || (k > 0.08 && sens > 3))) { const i = tourne.vers; changer(i); surPage(i); } else tourne.but = tourne.but ? 0 : 1;
    } else if (!g.bouge && !annule) {
      if (g.v.piste !== undefined) surPiste(g.v.piste); else if (g.v.mot !== undefined) surMot(g.v.mot);
    }
    el.style.cursor = "grab"; demander();
  }
  el.addEventListener("pointerup", (e) => lacher(e, false));
  el.addEventListener("pointercancel", (e) => lacher(e, true));
  el.addEventListener("pointerleave", () => { vue.x = vue.y = 0; if (!geste) survoler({}); });

  montrer(0); changer(0);
  hote.append(el); disposer();
  new ResizeObserver(disposer).observe(hote);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; demander(); }).observe(hote);
  document.addEventListener("visibilitychange", demander);
  calme.addEventListener("change", demander);

  const lancer = (i, vite) => {
    const p = pages[page];
    if (!p.c.mots[i]) return;
    p.lus.add(i); p.sale = true; parle = vite ? -1 : i;
    if (calme.matches || (tourne && !vite)) dresser(i); else envoler(i, vite);
    demander();
  };
  const vider = (depuis) => {
    vols.forEach((o) => { if (o.t >= 0) { o.t = -1; o.groupe.visible = false; } });
    const p = pages[page]; p.lus.clear(); p.sale = true;
    for (const b of onde) { b.retard = 0; b.but = b.mot < depuis ? 1 : 0; if (b.but) p.lus.add(b.mot); }
    demander();
  };
  return {
    lancer, vider,
    entree() { // les mots de la première page partent d'eux-mêmes, une seule fois
      if (calme.matches) return;
      entree = 0; vider(0);
      const n = livre[page].mots.length, de = page; let i = 0;
      const partir = () => { if (page !== de || parle >= 0 || i >= n || this.stop) return; lancer(i++, true); setTimeout(partir, 1900 / n); };
      setTimeout(partir, 800);
    },
    aller(i) { if (i === page) return; if (tourne) { geste = null; tourne.t = tourne.but; finirTour(); } const de = page; preparer(de, i); changer(i); demander(); },
    modifier(i, c) {
      const p = pages[i], ancien = i === page ? onde.map((b) => b.val) : [];
      p.c = livre[i] = c; p.lus = new Set(c.mots.keys()); composer(p);
      if (i !== page) return;
      const connus = p.c.mots.length; construireOnde(true); onde.forEach((b, k) => (b.val = Math.min(1, ancien[k] ?? 0)));
      vols.forEach((o) => { if (o.mot >= connus) { o.t = -1; o.groupe.visible = false; } }); demander();
    },
    vitesse(v) { but = v; demander(); },
    repos() { this.stop = true; parle = -1; const p = pages[page]; livre[page].mots.forEach((_, i) => p.lus.add(i)); p.sale = true; onde.forEach((b) => (b.but = 1)); demander(); },
    piste(i, etat) { const p = pistes[i]; p.etat = etat; if (!calme.matches) p.saut = 1; etiqueter(p, i); demander(); },
    pistesVides() { pistes.forEach((p, i) => { p.etat = null; etiqueter(p, i); }); demander(); },
    theme(sombre) { socle.material.color.set(sombre ? "#34363b" : ENCRE); contours.color.set(sombre ? "#000" : ENCRE); sol.material.opacity = sombre ? 0.45 : 0.16; ciel.intensity = sombre ? 2 : 2.35; demander(); },
  };
}
