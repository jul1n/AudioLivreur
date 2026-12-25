// Une seule scène, fixée derrière la page : la mer de texte, la phrase qui devient onde, la pile de fichiers.
// Le défilement règle l'avancée ; l'image n'est recalculée que lorsqu'une chose bouge.
import * as THREE from "./vendor/three.module.min.js";
import { chronologie, minutes } from "./livre.js";

const POLICE = '"Space Grotesk", system-ui, sans-serif', PPU = 128, COUCHES = 14, MUR = 14, FOV = 36;
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), amorti = (x) => { x = borne(x); return x * x * (3 - 2 * x); };
const part = (x, a, b) => borne((x - a) / (b - a)), entre = (a, b, k) => a + (b - a) * k;
const toile = (l, h) => { const c = document.createElement("canvas"); c.width = l; c.height = h; return [c, c.getContext("2d")]; };
const HAUTEUR = `
  uniform float uT; uniform vec4 uOndes[8]; uniform vec3 uDoigt;
  float houle(vec2 p) {
    float h = 0.16 * sin(p.x * 0.55 + uT * 0.9 + p.y * 0.35) + 0.13 * sin(p.y * 0.95 - uT * 1.2) + 0.05 * sin(p.x * 1.7 - p.y * 0.6 + uT * 1.7);
    for (int i = 0; i < 8; i++) { vec4 o = uOndes[i]; if (o.w <= 0.0) continue; float d = distance(p, o.xy) - o.z * 3.4; h += o.w * exp(-o.z * 1.5) * cos(d * 3.4) * exp(-d * d * 0.55); }
    float d = distance(p, uDoigt.xy); return h + uDoigt.z * exp(-d * d * 0.75);
  }`;

export function creerScene(hote, { calme, phrase, fichiers, allure, surMot, surMotPhrase, surFichier }) {
  const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const el = rendu.domElement, maxi = rendu.capabilities.getMaxAnisotropy();
  const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(16, maxi); return t; };
  const monde = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 90);
  const teintes = { aplat: new THREE.Color("#ffe14d"), encre: new THREE.Color("#101010"), vif: new THREE.Color("#e8391c"), vifNuit: 0 };
  const cibles = { aplat: teintes.aplat.clone(), encre: teintes.encre.clone() };
  const etat = { mode: "mer", s: 0, p: 0, q: 0 }, lisse = { s: 0, p: 0, q: 0, allure };
  let serre = false, energie = 1, image = 0, avant = 0, actif = true, but = allure, temps = 0;

  /* ---- Mots épais : des couches découpées dans le dessin des lettres ---- */
  const plan = new THREE.PlaneGeometry(1, 1), reserve = new Map(), M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion();
  function motEpais(texte, vif = true) {
    let t = reserve.get(texte);
    if (!t) {
      const [c, x] = toile(8, 260); x.font = `700 200px ${POLICE}`;
      c.width = Math.ceil(x.measureText(texte).width) + 24; x.font = `700 200px ${POLICE}`; x.fillStyle = "#fff"; x.fillText(texte, 12, 196);
      t = { map: texture(c), l: c.width / 260 }; reserve.set(texte, t);
      if (reserve.size > 90) { const [k, v] = reserve.entries().next().value; if (!v.garde) { v.map.dispose(); reserve.delete(k); } }
    }
    const m = new THREE.InstancedMesh(plan, new THREE.MeshBasicMaterial({ map: t.map, alphaTest: 0.5, side: THREE.DoubleSide }), COUCHES);
    for (let i = 0; i < COUCHES; i++) m.setMatrixAt(i, M.compose(V.set(0, 0, -i * 0.017), Q.identity(), new THREE.Vector3(t.l, 1, 1)));
    m.frustumCulled = false; m.userData = { l: t.l, vif, texte }; colorer(m);
    return m;
  }
  const flanc = new THREE.Color();
  function colorer(m) { flanc.copy(teintes.aplat).multiplyScalar(0.62); for (let i = 0; i < COUCHES; i++) m.setColorAt(i, m.userData.vif ? (i ? teintes.encre : teintes.vif) : i ? flanc : teintes.encre); m.instanceColor.needsUpdate = true; }

  /* ---- La mer : le texte du roman, à perte de vue ---- */
  const mer = new THREE.Group(); monde.add(mer);
  const [cTexte, xTexte] = toile(64, 64), [cLu, xLu] = toile(64, 64);
  const uni = { uT: { value: 0 }, uOndes: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uDoigt: { value: new THREE.Vector3(0, 0, 0) }, uTexte: { value: null }, uLu: { value: null },
    uTaille: { value: new THREE.Vector2(1, 1) }, uDecal: { value: 0 }, uFond: { value: teintes.aplat }, uEncre: { value: teintes.encre }, uNuit: { value: 0 } };
  const eau = new THREE.Mesh(new THREE.PlaneGeometry(34, 30, 200, 200).rotateX(-Math.PI / 2).translate(0, 0, -7), new THREE.ShaderMaterial({ uniforms: uni,
    vertexShader: `${HAUTEUR} varying vec2 vP; varying float vH; void main() { vec3 p = position; vP = p.xz; vH = houle(p.xz); p.y += vH; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform sampler2D uTexte, uLu; uniform vec2 uTaille; uniform float uDecal, uNuit; uniform vec3 uFond, uEncre; varying vec2 vP; varying float vH;
      void main() {
        vec2 uv = vec2(vP.x / uTaille.x + 0.5, 1.0 - (vP.y - uDecal) / uTaille.y);
        float dedans = step(0.0, uv.x) * step(uv.x, 1.0), encre = texture2D(uTexte, uv).r * dedans, lu = texture2D(uLu, uv).r * dedans;
        float loin = smoothstep(-3.5, -12.0, vP.y), bande = floor((vH + 0.55) * 7.0) / 7.0 - 0.5;            // aplats, comme une sérigraphie
        vec3 c = uFond + (uNuit > 0.5 ? 0.05 : 0.17) * vec3(bande) * (1.0 - loin);
        c = mix(c, uNuit > 0.5 ? uEncre * 0.32 : vec3(1.0), lu * 0.85);
        c = mix(c, uEncre, encre * (1.0 - loin));
        gl_FragColor = vec4(c, 1.0); 
        #include <colorspace_fragment>
      }` }));
  eau.frustumCulled = false; mer.add(eau);
  uni.uTexte.value = texture(cTexte); uni.uLu.value = texture(cLu);
  let passage = null, cadres = [], profondeur = 20, largeur = 15, decal = 0, decalBut = 0;
  function ecrireMer() {
    if (!passage) return;
    largeur = serre ? 7.6 : 15.5;
    const lpx = Math.round(largeur * PPU), corps = serre ? 96 : 104, ligne = corps * 1.13, mots = passage.mots;
    xTexte.font = `700 ${corps}px ${POLICE}`;
    const espace = corps * 0.25, larges = mots.map((m) => Math.min(lpx - 20, xTexte.measureText(m.texte).width)); cadres = [];
    let x = 10, y = ligne, tours = 0;
    do { // un texte court est répété pour couvrir la mer
      mots.forEach((m, i) => { if (x > 10 && x + larges[i] > lpx - 10) { x = 10; y += ligne; } cadres.push({ i, x, y, l: larges[i], h: corps }); x += larges[i] + espace; });
    } while (mots.length && y < 1500 && ++tours < 60);
    const h = Math.min(4096, Math.round(y + ligne * 0.35)); profondeur = h / PPU;
    cadres = cadres.filter((c) => c.y < h);
    cTexte.width = lpx; cTexte.height = h; cLu.width = Math.round(lpx / 4); cLu.height = Math.round(h / 4);
    xTexte.fillStyle = "#000"; xTexte.fillRect(0, 0, lpx, h); xTexte.fillStyle = "#fff"; xTexte.font = `700 ${corps}px ${POLICE}`;
    for (const c of cadres) xTexte.fillText(mots[c.i].texte, c.x, c.y, lpx - 20);
    for (const [cle, c] of [["uTexte", cTexte], ["uLu", cLu]]) { uni[cle].value.dispose(); const t = (uni[cle].value = texture(c)); t.colorSpace = THREE.NoColorSpace; t.wrapT = THREE.RepeatWrapping; }
    uni.uTaille.value.set(largeur, profondeur); surligner([]);
    decal = decalBut = -4.2; montres.forEach((o) => (o.fin = true));
  }
  function surligner(lus) {
    xLu.fillStyle = "#000"; xLu.fillRect(0, 0, cLu.width, cLu.height); xLu.fillStyle = "#fff";
    for (const i of lus) { const c = cadres[i]; if (c) xLu.fillRect(c.x / 4 - 2, (c.y - c.h * 0.8) / 4, c.l / 4 + 4 + (cadres[i + 1]?.y === c.y ? 5 : 0), (c.h * 1.06) / 4); }
    uni.uLu.value.needsUpdate = true;
  }
  const placeMot = (c, d = decal) => { let z = (c.y - c.h * 0.35) / PPU + d; z -= profondeur * Math.ceil((z - 6) / profondeur); return V.set((c.x + c.l / 2) / PPU - largeur / 2, 0, z); };

  const montres = []; // mots sortis de l'eau
  function sortir(c, { fort }) {
    if (montres.some((o) => o.c === c && !o.fin)) return;
    montres.forEach((o) => { if (!o.fin) { o.fin = true; o.attente = fort ? 0.28 : 0; } });
    const m = motEpais(passage.mots[c.i].texte); placeMot(c);
    mer.add(m); montres.push({ c, m, fort, k: 0, v: 0, fin: false, attente: 0, tour: ((c.i * 37) % 9) / 9 - 0.5, vie: 0 });
    vague(V.x, V.z, fort ? 0.62 : 0.24);
    if (montres.length > 9) montres.shift().m.removeFromParent();
  }
  let suivante = 0;
  function vague(x, z, force) { if (calme.matches) return; uni.uOndes.value[suivante++ % 8].set(x, z, 0, force); reveiller(1); }

  /* ---- La gravure, dressée à l'horizon ---- */
  const gravure = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { uImage: { value: null }, uFond: uni.uFond, uEncre: uni.uEncre, uNuit: uni.uNuit },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; vec3 p = position; p.z += 0.05 * sin(uv.y * 3.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
    fragmentShader: `uniform sampler2D uImage; uniform vec3 uFond, uEncre; uniform float uNuit; varying vec2 vUv;
      void main() { float l = texture2D(uImage, vUv).r; gl_FragColor = uNuit > 0.5 ? vec4(mix(vec3(0.004), uEncre, l), 1.0) : vec4(mix(uEncre, uFond, l), 0.95);
      #include <colorspace_fragment>
      }` }));
  gravure.visible = false; mer.add(gravure);
  const plaque = { k: 0, ratio: 1.48, x: 3, z: -5, h: 5, suite: null }, images = new Map(), chargeur = new THREE.TextureLoader();
  function graver(nom) {
    plaque.suite = nom;
    if (!nom) return reveiller(0.6);
    if (images.has(nom)) return reveiller(0.6);
    chargeur.load(`gravures/${nom}.webp`, (t) => { t.anisotropy = 8; images.set(nom, t); reveiller(0.6); });
  }

  /* ---- La phrase : écrite, dite, puis onde ---- */
  const mur = new THREE.Group(); mur.position.y = MUR; monde.add(mur);
  const mots = phrase.mots.map((m) => { const change = m.dit.replace(/['’]/g, "") !== m.texte.replace(/['’\u00a0 ]/g, "") && /XIV/.test(m.texte); return { m, change, ecrit: motEpais(m.texte, change), dit: change ? motEpais(m.dit) : null, a: new THREE.Vector3(), b: new THREE.Vector3(), pos: new THREE.Vector3(), saut: 0, survol: 0 }; });
  for (const o of mots) { mur.add(o.ecrit); if (o.dit) mur.add(o.dit); for (const m of [o.ecrit, o.dit]) if (m) reserve.get(m.userData.texte).garde = true; }
  const nb = phrase.mots.reduce((s, m) => s + m.barres.length, 0);
  const barres = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.34), new THREE.MeshBasicMaterial(), nb); barres.frustumCulled = false; mur.add(barres);
  let corps = 1, large = 10;
  function composer() { // deux mises en page, avant et après la réécriture
    const vue = 2 * Math.tan((FOV * Math.PI) / 360) * 10; large = Math.min(16, vue * camera.aspect * (serre ? 0.9 : 0.88));
    const poser = (cle, champ, c) => {
      const lignes = [[]]; let x = 0;
      for (const o of mots) { const l = (o[champ] || o.ecrit).userData.l * c; if (x && x + l > large) { lignes.push([]); x = 0; } lignes.at(-1).push([o, x + l / 2]); x += l + c * 0.02; }
      lignes.forEach((g, r) => g.forEach(([o, px]) => o[cle].set(px - large / 2, ((lignes.length - 1) / 2 - r) * c * 0.86, 0)));
      return lignes.length * c * 0.86;
    };
    for (corps = 2.4; corps > 0.3; corps -= 0.04) if (Math.max(...mots.map((o) => (o.dit || o.ecrit).userData.l * corps)) <= large && poser("a", "ecrit", corps) < vue * (serre ? 0.42 : 0.5) && poser("b", "dit", corps) < vue * (serre ? 0.42 : 0.5)) break;
    poser("a", "ecrit", corps); poser("b", "dit", corps);
    mur.userData.y = vue * (serre ? 0.2 : 0.17);
  }

  /* ---- La pile : cinquante fichiers ---- */
  const pile = new THREE.Group(); monde.add(pile); pile.visible = false;
  const PAPIERS = ["#ffe14d", "#ff9fc6", "#7fd0ff", "#ff7d5e"], RANG = 80, [cNoms, xNoms] = toile(1024, RANG * fichiers.length);
  const blocs = fichiers.map(([, titre, n], i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1, 3), new THREE.MeshBasicMaterial({ color: i > 1 && i < 49 ? PAPIERS[i % 4] : "#ffffff" }));
    const arete = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: "#101010" })), g = new THREE.Group();
    const nom = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.352), new THREE.MeshBasicMaterial({ transparent: true })), uv = nom.geometry.attributes.uv;
    for (let k = 0; k < 4; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / fichiers.length);
    nom.position.z = 1.506; m.userData.i = i; g.add(m, arete, nom); pile.add(g);
    return { g, m, arete, nom, n, titre, y: 0, e: 0.1, survol: 0 };
  });
  let haut = 20, tour = 0, tourBut = 0;
  function nommer() {
    xNoms.clearRect(0, 0, 1024, cNoms.height); xNoms.fillStyle = "#101010"; xNoms.textBaseline = "middle";
    fichiers.forEach(([, titre, n], i) => {
      const y = RANG * (i + 0.54);
      xNoms.textAlign = "left"; xNoms.font = `700 62px ${POLICE}`; xNoms.fillText(String(i + 1).padStart(3, "0"), 14, y);
      let c = 40; do { xNoms.font = `700 ${c--}px ${POLICE}`; } while (xNoms.measureText(titre).width > 660); xNoms.fillText(titre, 160, y);
      xNoms.textAlign = "right"; xNoms.font = `700 40px ${POLICE}`; xNoms.fillText(`${Math.max(1, Math.round(minutes(n, lisse.allure)))} min`, 1010, y);
    });
    const t = texture(cNoms); blocs.forEach((b) => { b.nom.material.map?.dispose(); b.nom.material.map = t; b.nom.material.needsUpdate = true; });
  }
  function empiler() {
    let y = 0;
    for (const b of blocs) { b.e = Math.max(0.05, minutes(b.n, lisse.allure) * 0.027); b.y = y - b.e / 2; y -= b.e + 0.035; }
    haut = -y;
  }

  /* ---- Cadrage ---- */
  const poses = { mer: { p: new THREE.Vector3(), c: new THREE.Vector3() }, mur: { p: new THREE.Vector3(0, MUR, 10), c: new THREE.Vector3(0, MUR, 0) } }, vise = new THREE.Vector3(), souris = { x: 0, y: 0, vx: 0, vy: 0 };
  function disposer() {
    const { clientWidth: l, clientHeight: h } = hote;
    if (!l || !h) return;
    camera.aspect = l / h; camera.updateProjectionMatrix(); rendu.setSize(l, h, false);
    const etroit = l / h < 0.85, change = etroit !== serre || !cadres.length; serre = etroit;
    poses.mer.p.set(0, serre ? 4.6 : 3.9, 9.4); poses.mer.c.set(0, serre ? 0.6 : 0.7, 0);
    if (change) ecrireMer();
    composer(); reveiller(0.3);
  }

  /* ---- Image ---- */
  function reveiller(e = 0) { energie = Math.max(energie, calme.matches ? 0 : e); demander(); }
  const demander = () => { if (!image && actif && !document.hidden) image = requestAnimationFrame(dessiner); };
  function dessiner(maintenant) {
    image = 0;
    const dt = Math.min(0.05, (maintenant - avant) / 1000 || 0.016), fige = calme.matches; avant = maintenant;
    let bouge = false;
    const vers = (o, cle, b, k = 8, seuil = 0.0008) => { const e = b - o[cle]; if (fige || Math.abs(e) < seuil) o[cle] = b; else { o[cle] += e * (1 - Math.exp(-dt * k)); bouge = true; } };
    for (const cle of ["aplat", "encre"]) for (const v of ["r", "g", "b"]) vers(teintes[cle], v, cibles[cle][v], 5, 0.002);
    vers(lisse, "s", etat.s, 9); vers(lisse, "p", etat.p, 9); vers(lisse, "q", etat.q, 9, 0.0002);
    const ancienne = lisse.allure; vers(lisse, "allure", but, 9);
    vers(souris, "vx", souris.x, 5); vers(souris, "vy", souris.y, 5);
    energie = Math.max(0, energie - dt * 0.28); if (energie > 0) { bouge = true; temps += dt * Math.min(1, energie * 1.6); }
    const T = amorti(lisse.s), enPile = etat.mode === "pile";
    mer.visible = !enPile && T < 0.995; mur.visible = !enPile && T > 0.005; pile.visible = enPile;
    if (mer.visible) dessinerMer(dt, vers, fige, () => (bouge = true));
    if (mur.visible) dessinerMur(T, vers, fige);
    if (enPile) { if (ancienne !== lisse.allure) nommer(); dessinerPile(vers); }
    else {
      camera.position.lerpVectors(poses.mer.p, poses.mur.p, T); vise.lerpVectors(poses.mer.c, poses.mur.c, T);
      camera.position.x += souris.vx * 0.5; camera.position.y += souris.vy * 0.22; camera.lookAt(vise);
    }
    rendu.render(monde, camera);
    if (bouge) demander();
  }

  function dessinerMer(dt, vers, fige, encore) {
    uni.uT.value = temps; const d = { decal }; vers(d, "decal", decalBut, 2.6); decal = d.decal; uni.uDecal.value = decal;
    for (const o of uni.uOndes.value) if (o.w > 0) { o.z += dt; if (o.z > 2.6) o.w = 0; encore(); }
    vers(uni.uDoigt.value, "z", doigt.force, 6); vers(uni.uDoigt.value, "x", doigt.x, 12); vers(uni.uDoigt.value, "y", doigt.z, 12);
    // la gravure plonge, change, remonte
    const autre = plaque.suite !== plaque.nom, prete = !plaque.suite || images.has(plaque.suite); vers(plaque, "k", autre && prete ? 0 : plaque.nom ? 1 : 0, autre ? 9 : 3.2);
    if (autre && prete && plaque.k < 0.03) { plaque.nom = plaque.suite; const t = images.get(plaque.nom); if (t) { gravure.material.uniforms.uImage.value = t; plaque.ratio = t.image.height / t.image.width; } encore(); }
    gravure.visible = !!plaque.nom && plaque.k > 0.01;
const { p, c } = poses.mer, z = serre ? 0.2 : 0.5, t = Math.tan((FOV * Math.PI) / 360), pente = Math.atan((p.y - c.y) / p.z), haute = p.y + Math.tan(Math.atan((serre ? 0.3 : 0.8) * t) - pente) * (p.z - z);
    const h = haute + 0.2, l = h / plaque.ratio, droite = t * camera.aspect * ((p.z - z) * Math.cos(pente) + (p.y - haute / 2) * Math.sin(pente)) * 0.93;
    gravure.scale.set(l, h, 1); gravure.position.set(droite - l / 2, haute - h / 2 - (1 - plaque.k) * h * 1.15 + Math.sin(temps * 0.8) * 0.05, z); gravure.rotation.set(-0.05, -0.1 + Math.sin(temps * 0.5) * 0.02, Math.sin(temps * 0.6) * 0.012);
    for (let i = montres.length - 1; i >= 0; i--) {
      const o = montres[i], { l: lm } = o.m.userData; o.vie += dt;
      if (o.attente > 0) { o.attente -= dt; encore(); }
      const cible = o.fin && o.attente <= 0 ? 0 : 1;
      if (fige) o.k = cible; else { o.v += ((cible - o.k) * 150 - o.v * 15) * dt; o.k += o.v * dt; if (Math.abs(cible - o.k) + Math.abs(o.v) > 0.004) encore(); }
      if (!cible && o.k < 0.04) { o.m.removeFromParent(); o.m.dispose(); o.m.material.dispose(); montres.splice(i, 1); encore(); continue; }
      placeMot(o.c); const demiL = Math.tan((FOV * Math.PI) / 360) * camera.aspect * 7.4, taille = Math.min(o.fort ? (serre ? 1.5 : 1.9) : 1.25, (demiL * 1.8) / lm), k = Math.max(0, o.k);
      const zf = Math.min(V.z + 0.4, 2.2); o.m.position.set(borne(V.x, -demiL + (lm * taille) / 2, Math.max(-demiL + (lm * taille) / 2, demiL - (lm * taille) / 2)) * k + V.x * (1 - k), entre(-0.25, (o.fort ? 1.05 : 0.72) + taille * 0.22, k), entre(V.z, zf, k));
      o.m.scale.setScalar(Math.max(0.01, entre(0.5, taille, k))); o.m.rotation.set(entre(-1.45, -0.2, k), o.tour * 0.5 * k + souris.vx * 0.12, o.tour * 0.12);
    }
  }

  function dessinerMur(T, vers, fige) {
    const p = lisse.p, n = mots.length, crono = chronologie(phrase, lisse.allure), lent = chronologie(phrase, 0.5).duree, L = amorti(part(p, 0.36, 0.56));
    mur.position.y = MUR + mur.userData.y; mur.rotation.y = souris.vx * 0.16 + tour * 0.5; mur.rotation.x = -souris.vy * 0.08;
    let b = 0;
    mots.forEach((o, i) => {
      const f = amorti(part(T, 0.25 + (i / n) * 0.3, 0.7 + (i / n) * 0.3)), c = part(p, 0.62 + (i / n) * 0.14, 0.76 + (i / n) * 0.14);
      vers(o, "saut", parleMur === i ? 1 : 0, 10); vers(o, "survol", survolMur === i ? 1 : 0, 10);
      o.pos.lerpVectors(o.a, o.b, L);
      const x0 = (((i * 7) % n) / n - 0.5) * large, y0 = -MUR - mur.userData.y + 0.2, z0 = 2 - ((i * 5) % n) * 0.5, monte = 1 - Math.pow(1 - f, 2);
      for (const m of [o.ecrit, o.dit]) {
        if (!m) continue;
        const flip = o.change ? (m === o.ecrit ? part(L, 0, 0.5) : 1 - part(L, 0.5, 1)) : 0, sens = m === o.ecrit ? 1 : -1;
        m.visible = flip < 0.999 && c < 0.5 && f > 0.001;
        m.position.set(entre(x0, o.pos.x, f), entre(y0, o.pos.y, monte), entre(z0, (o.saut * 1.1 + o.survol * 0.5) * (1 - c), f) + Math.sin(Math.PI * L) * (o.change ? 1.6 : 0));
        m.rotation.set(entre(-1.5, 0, f) + (flip * sens * Math.PI) / 2, (1 - f) * (i % 2 ? 1 : -1), 0);
        m.scale.set(corps * entre(0.5, 1, f), corps * entre(0.5, 1, f) * Math.max(0.02, 1 - c * 2), corps);
      }
      const l = (o.dit || o.ecrit).userData.l * corps * 0.94, nl = o.m.barres.length, k = amorti(part(c, 0.3, 1));
      o.m.barres.forEach((hb, j) => {
        const u = (j + 0.5) / nl, xa = o.pos.x + (u - 0.5) * l, xb = ((crono.debuts[i] + (o.m.duree / lisse.allure) * u - crono.duree / 2) / lent) * large;
        const x = entre(xa, xb, k), pres = Math.exp(-Math.pow((x - survolX) * 1.6, 2)) * 0.55 * survolForce, h = c < 0.3 ? 0.0001 : entre(corps * 0.34, 0.12 + hb * (serre ? 2 : 3.1) * (1 + o.saut * 0.5 + pres), k) * amorti(part(c, 0.28, 0.5));
        V.set(x, entre(o.pos.y, serre ? 0 : -0.1, k), o.saut * 0.5 * k);
        const e = entre((l / nl) * 0.62, ((o.m.duree / lisse.allure / nl / lent) * large) * 0.62, k);
        barres.setMatrixAt(b, M.compose(V, Q.identity(), new THREE.Vector3(h < 0.001 ? 0 : e, h, 1))); barres.setColorAt(b++, o.change || o.saut > 0.5 ? teintes.vif : teintes.encre);
      });
    });
    barres.instanceMatrix.needsUpdate = barres.instanceColor.needsUpdate = true;
  }

  function dessinerPile(vers) {
    empiler();
    const q = lisse.q, proche = amorti(part(q, 0.02, 0.12)) * (1 - amorti(part(q, 0.88, 0.98))), cur = part(q, 0.1, 0.9) * (blocs.length - 1), a = Math.floor(cur), yCur = entre(blocs[a].y, blocs[Math.min(a + 1, blocs.length - 1)].y, cur - a);
    const t = { tour }; vers(t, "tour", tourBut, 8); tour = t.tour;
    const demi = Math.tan((FOV * Math.PI) / 360), dProche = serre ? 5.6 / (2 * demi * camera.aspect) + 3 : 11.5, dLoin = Math.max((haut * (serre ? 0.95 : 0.6)) / demi, 12), d = entre(dLoin, dProche, proche);
    const y = entre(-haut / 2, yCur, proche);
    blocs.forEach((b, i) => {
      vers(b, "survol", survolBloc === i ? 1 : 0, 12);
      const ec = i - cur, tire = Math.exp(-ec * ec * 1.4) * proche;
      b.g.position.set(0, b.y, tire * 1.25 + b.survol * 0.35); b.g.rotation.y = entre(ec * 0.085 + q * 2.6, borne(ec * 0.13, -1.5, 1.5), proche) + tour;
      b.m.scale.y = b.arete.scale.y = b.e; const n = Math.min(1, (b.e * 0.92) / 0.352); b.nom.scale.set(serre ? 1 : 1, n, 1);
    });
    const dx = serre ? 0 : demi * camera.aspect * d * 0.36, dy = -demi * d * (serre ? 0.34 : entre(0.12, 0.04, proche));
    camera.position.set(-dx + souris.vx * 0.5, y + dy + d * 0.16 + souris.vy * 0.3, d); camera.lookAt(-dx, y + dy, 0);
  }

  /* ---- Souris et doigt ---- */
  const rayon = new THREE.Raycaster(), point = new THREE.Vector2(), sol = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), face = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), doigt = { x: 0, z: 0, force: 0 }, touche = new THREE.Vector3();
  let survolMur = -1, survolX = 0, survolForce = 0, parleMur = -1, survolBloc = -1, geste = null;
  function viser(e) {
    const r = el.getBoundingClientRect(); point.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); rayon.setFromCamera(point, camera);
    if (etat.mode === "pile") { const t = rayon.intersectObjects(blocs.map((b) => b.m), false)[0]; return { bloc: t ? t.object.userData.i : -1 }; }
    if (lisse.s > 0.5) {
      if (!rayon.ray.intersectPlane(face, touche)) return {};
      const x = touche.x, y = touche.y - mur.position.y, i = lisse.p > 0.75 ? -1 : mots.findIndex((o) => { const l = (lisse.p > 0.46 && o.dit ? o.dit : o.ecrit).userData.l * corps; return Math.abs(x - o.pos.x) < l / 2 && Math.abs(y - o.pos.y) < corps * 0.42; });
      return { mur: i, x };
    }
    if (!rayon.ray.intersectPlane(sol, touche) || touche.z < -14) return {};
    const px = (touche.x + largeur / 2) * PPU, py = ((((touche.z - decal) % profondeur) + profondeur) % profondeur) * PPU;
    return { x: touche.x, z: touche.z, mot: cadres.find((c) => px > c.x - 14 && px < c.x + c.l + 14 && py > c.y - c.h * 0.9 && py < c.y + c.h * 0.25) };
  }
  function survoler(v) {
    survolBloc = v.bloc ?? -1; survolMur = v.mur ?? -1; survolX = v.x ?? 0; survolForce = v.mur === undefined ? 0 : 1;
    doigt.force = v.z === undefined ? 0 : 0.42; if (v.z !== undefined) { doigt.x = v.x; doigt.z = v.z; }
    if (v.mot && !parole) sortir(v.mot, { fort: false }); else if (!parole) montres.forEach((o) => { if (!o.fort) o.fin = true; });
    reveiller(0.7);
  }
  let parole = false;
  el.addEventListener("pointerdown", (e) => { if (e.button) return; geste = { x: e.clientX, y: e.clientY, tour: tourBut, glisse: false }; survoler(viser(e)); });
  el.addEventListener("pointermove", (e) => {
    if (!calme.matches && e.pointerType !== "touch") { souris.x = (e.clientX / innerWidth) * 2 - 1; souris.y = 1 - (e.clientY / innerHeight) * 2; }
    if (geste && Math.abs(e.clientX - geste.x) > 8) geste.glisse = true;
    if (geste?.glisse && (etat.mode === "pile" || lisse.s > 0.5)) { tourBut = borne(geste.tour + (e.clientX - geste.x) / 260, -3.2, 3.2); demander(); return; }
    const v = viser(e); if (geste?.glisse && v.z !== undefined) vague(v.x, v.z, 0.16);
    survoler(v);
  });
  el.addEventListener("pointerup", (e) => {
    const g = geste; geste = null; if (!g) return;
    if (g.glisse) { tourBut = 0; demander(); } else {
      const v = viser(e); if (v.bloc >= 0) surFichier(v.bloc); else if (v.mur >= 0) surMotPhrase(v.mur); else if (v.mot) surMot(v.mot.i); else if (v.z !== undefined) vague(v.x, v.z, 0.7);
    }
    if (e.pointerType === "touch") survoler({});
  });
  el.addEventListener("pointercancel", () => { geste = null; tourBut = 0; survoler({}); });
  el.addEventListener("pointerleave", () => { souris.x = souris.y = 0; if (!geste) survoler({}); });

  hote.append(el); empiler(); nommer(); disposer();
  new ResizeObserver(disposer).observe(hote);
  document.addEventListener("visibilitychange", demander); calme.addEventListener("change", demander);
  const lus = new Set();
  return {
    passage(p, image) { passage = p; lus.clear(); ecrireMer(); if (image !== plaque.suite) graver(image); vague(0, 0, 0.9); },
    dire(i) { // un mot de la mer est prononcé
      const c = cadres[i]; if (!c) return; parole = true; lus.add(i); surligner(lus);
      const z = placeMot(c, decalBut).z, vise = serre ? 0.4 : 0.6; let e = vise - z; e -= profondeur * Math.round(e / profondeur); if (Math.abs(e) > 0.5) decalBut += e;
      sortir(c, { fort: true }); reveiller(1);
    },
    direPhrase(i) { parleMur = i; reveiller(0.4); },
    battre() { survolBloc = Math.round(part(etat.q, 0.1, 0.9) * (blocs.length - 1)); demander(); setTimeout(() => { survolBloc = -1; demander(); }, 130); },
    repos(vider) { parole = false; parleMur = -1; montres.forEach((o) => (o.fin = true)); if (vider) { lus.clear(); surligner(lus); } reveiller(0.5); },
    avancer(mode, s, p, q) { if (mode === "pile" && etat.mode !== "pile") lisse.q = q; Object.assign(etat, { mode, s, p, q }); demander(); },
    vitesse(v) { but = v; demander(); },
    montrer(oui) { actif = oui; demander(); },
    teintes(aplat, encre, vif, nuit) {
      cibles.aplat.set(aplat); cibles.encre.set(encre); teintes.vif.set(vif); uni.uNuit.value = nuit ? 1 : 0;
      setTimeout(() => { for (const o of mots) { colorer(o.ecrit); if (o.dit) colorer(o.dit); } demander(); }, calme.matches ? 20 : 900); if (calme.matches) { teintes.aplat.copy(cibles.aplat); teintes.encre.copy(cibles.encre); }
      demander();
    },
  };
}
