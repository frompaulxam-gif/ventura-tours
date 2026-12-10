import * as THREE from './vendor/three.module.min.js';

/**
 * Procedural sculpted 3D VA-JK-01 Venture racer jacket.
 * Coordinates match SVG domain:
 *   x_svg in [-26.25, +26.25] (width 52.5)
 *   y_svg in [14.0, 76.0]     (height 62.0)
 * Mapped at S = 0.0285 world units per SVG unit, centered around y = 0.
 */
const S = 0.0285;
const Y_MID_SVG = 45.0; // midpoint of [14, 76]

function svgToWorldX(xSvg) {
  return xSvg * S;
}
function svgToWorldY(ySvg) {
  return (Y_MID_SVG - ySvg) * S;
}

/** Smooth torso half-width in SVG units as a function of y_svg in [14, 76]. */
function torsoHalfWidthSvg(ySvg) {
  if (ySvg < 22.44) {
    // Angled shoulder slope from collar base (9.5 at y=14) to shoulder outer edge (22.5 at y=22.44)
    const t = Math.max(0, Math.min(1, (ySvg - 14.0) / (22.44 - 14.0)));
    // Slight organic shoulder fullness
    const eased = Math.pow(t, 0.86);
    return 9.5 + (22.5 - 9.5) * eased;
  }
  if (ySvg < 39.5) {
    // Armhole / chest fullness from 22.5 (y=22.44) to 26.25 (y=39.5)
    const t = (ySvg - 22.44) / (39.5 - 22.44);
    return 22.5 + (26.25 - 22.5) * Math.sin(t * Math.PI * 0.5);
  }
  // Subtle racer taper from chest (26.25 at y=39.5) to waist hem (25.2 at y=76.0)
  const t = (ySvg - 39.5) / (76.0 - 39.5);
  return 26.25 - 1.05 * t;
}

/** Anatomical front/back thickness (world units) along height y_svg. */
function torsoDepth(ySvg, isFront) {
  const t = Math.max(0, Math.min(1, (ySvg - 14.0) / 62.0));
  // Chest / upper-back fullness around t = 0.28..0.42, slight taper toward waist hem
  const chestCurve = Math.sin(Math.pow(t, 0.72) * Math.PI);
  const shoulderCap = Math.min(1, Math.pow(t / 0.14, 0.65));
  if (isFront) {
    return (0.21 + 0.125 * chestCurve) * (0.62 + 0.38 * shoulderCap);
  }
  return (0.20 + 0.105 * chestCurve) * (0.62 + 0.38 * shoulderCap);
}

/** Create seamless micro pebble-grain PU leather bump texture on an offscreen canvas. */
function createLeatherBumpTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;
  // Deterministic hash noise for crisp pebble grain without external image files
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = x * 0.35;
      const gy = y * 0.35;
      const n1 = Math.sin(gx * 2.1 + Math.cos(gy * 1.9) * 1.7) * 0.5 + 0.5;
      const n2 = Math.sin((x * 12.9898 + y * 78.233)) * 43758.5453;
      const frac = n2 - Math.floor(n2);
      const val = Math.round((n1 * 0.55 + frac * 0.45) * 255);
      const idx = (y * size + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

/**
 * Build one curved anatomical torso shell (front: +Z, back: -Z) with exact planar SVG UVs.
 * Both halves share the exact perimeter seam at z = 0 so there is zero gap along the sides or shoulders.
 */
function createTorsoHalfGeometry(isFront, nx = 52, ny = 56) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= ny; iy++) {
    const ty = iy / ny;
    const ySvg = 14.0 + ty * 62.0; // 14 (top collar base) -> 76 (bottom hem)
    const halfW = torsoHalfWidthSvg(ySvg);
    const maxDepth = torsoDepth(ySvg, isFront);

    // Slight front neckline dip between x_svg in [-9.5, +9.5] near top
    for (let ix = 0; ix <= nx; ix++) {
      const tx = ix / nx; // 0..1 left-to-right in world X
      const uNorm = tx * 2.0 - 1.0; // -1..+1
      const xSvg = uNorm * halfW;

      // Sculpted front collar scoop at top edge (matching Front - design proof.svg: y dips from 14 to 20 at x=0)
      let yActualSvg = ySvg;
      if (isFront && ySvg < 24.0 && Math.abs(xSvg) < 9.6) {
        const neckFactor = Math.max(0, 1.0 - (xSvg / 9.5) ** 2);
        const topFade = Math.max(0, 1.0 - (ySvg - 14.0) / 10.0);
        yActualSvg = ySvg + 5.8 * neckFactor * topFade;
      }

      // Super-elliptical cross-section: flat enough across embroidery field for clean readability,
      // softly rounded into realistic 3D side seams (z = 0 at uNorm = ±1)
      const edgeProfile = Math.pow(Math.max(0, 1.0 - Math.pow(Math.abs(uNorm), 2.85)), 0.52);
      // Slight gentle shoulder-top curve down to z=0 at the very top shoulder seam (y_svg = 14)
      const topSeamProfile = ty < 0.03 ? Math.pow(ty / 0.03, 0.55) : 1.0;
      const zSign = isFront ? 1.0 : -1.0;
      const z = zSign * maxDepth * edgeProfile * topSeamProfile;

      // Subtle hemband slight step-out below y_svg = 70
      const hemBoost = yActualSvg > 70.0 ? zSign * 0.006 * edgeProfile : 0.0;

      positions.push(svgToWorldX(xSvg), svgToWorldY(yActualSvg), z + hemBoost);

      // Exact planar UV mapping matching build_textures.py domain: x in [-26.25, +26.25], y in [14, 76]
      // Note: On Back (viewed from -Z), viewer's left is +X, so u flips horizontally so text reads unmirrored!
      const u = isFront
        ? (xSvg + 26.25) / 52.5
        : (26.25 - xSvg) / 52.5;
      const v = 1.0 - (yActualSvg - 14.0) / 62.0;
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = iy * (nx + 1) + ix;
      const b = a + 1;
      const c = a + (nx + 1);
      const d = c + 1;
      if (isFront) {
        indices.push(a, c, b);
        indices.push(b, c, d);
      } else {
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Build a sculpted tapered 3D sleeve with off-white upper shoulder/stripe wrap, cuff seam, and rear cuff zip. */
function createSleeveGroup(sideSign, darkMat, creamMat, metalMat, liningMat) {
  const group = new THREE.Group();

  // Natural relaxed racer jacket sleeve curve (slight outward drop + natural forward elbow curve)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(sideSign * 0.49, 0.66, -0.01),
    new THREE.Vector3(sideSign * 0.70, 0.44, 0.01),
    new THREE.Vector3(sideSign * 0.87, 0.06, 0.045),
    new THREE.Vector3(sideSign * 0.99, -0.38, 0.075),
    new THREE.Vector3(sideSign * 1.10, -0.78, 0.095),
  ]);

  const segU = 38;
  const segR = 26;
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];

  const darkCol = new THREE.Color('#2a2b31');
  const creamCol = new THREE.Color('#f3f1ea');

  const frames = curve.computeFrenetFrames(segU, false);

  for (let i = 0; i <= segU; i++) {
    const t = i / segU;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Radius tapers naturally from sculpted shoulder cap to fitted racer cuff
    let r = 0.245 * (1.0 - 0.37 * Math.pow(t, 0.85));
    if (t < 0.115) {
      // Start the sleeve inside the body before widening into the shoulder.
      r *= 0.40 + 0.60 * Math.sin((t / 0.115) * Math.PI / 2);
    }
    // Slight subtle cuff step
    const isCuff = t > 0.89;
    if (isCuff) r += 0.005;

    for (let j = 0; j <= segR; j++) {
      const ang = (j / segR) * Math.PI * 2;
      // Slightly oval arm cross-section (a little deeper front-to-back at upper arm)
      const rx = r * (t < 0.35 ? 1.06 : 1.0);
      const ry = r * 0.94;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);

      const vx = pt.x + (N.x * cosA * rx + B.x * sinA * ry);
      const vy = pt.y + (N.y * cosA * rx + B.y * sinA * ry);
      const vz = pt.z + (N.z * cosA * rx + B.z * sinA * ry);
      positions.push(vx, vy, vz);
      uvs.push(j / segR, t);

      // Off-white shoulder insert & chest-band wrap on upper outer sleeve (t in [0.06, 0.31])
      // Matches the exact off-white shoulder blocks on both front & rear flats!
      const isOuter = sideSign * (vx - pt.x) > -0.02;
      const inUpperBand = t >= 0.075 && t <= 0.305 && isOuter;
      const col = inUpperBand ? creamCol : darkCol;
      colors.push(col.r, col.g, col.b);
    }
  }

  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segR; j++) {
      const a = i * (segR + 1) + j;
      const b = a + 1;
      const c = a + (segR + 1);
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const sleeveMat = darkMat.clone();
  sleeveMat.color.set('#ffffff');
  sleeveMat.vertexColors = true;
  const sleeveMesh = new THREE.Mesh(geo, sleeveMat);
  sleeveMesh.castShadow = true;
  sleeveMesh.receiveShadow = true;
  group.add(sleeveMesh);

  // Cuff seam ring
  const cuffRingPt = curve.getPointAt(0.89);
  const cuffTan = curve.getTangentAt(0.89);
  const ringGeo = new THREE.TorusGeometry(0.162, 0.0045, 8, 28);
  const ringMesh = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({ color: '#141417', roughness: 0.7 }));
  ringMesh.position.copy(cuffRingPt);
  ringMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), cuffTan);
  group.add(ringMesh);

  // Dark recessed inner cuff closure so sleeve ends never look hollow
  const endPt = curve.getPointAt(1.0);
  const endTan = curve.getTangentAt(1.0);
  const capGeo = new THREE.CircleGeometry(0.158, 24);
  const capMesh = new THREE.Mesh(capGeo, liningMat);
  capMesh.position.copy(endPt).addScaledVector(endTan, -0.015);
  capMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), endTan);
  group.add(capMesh);

  // Rear cuff metallic zipper track + round pull (matching racer-back.svg!)
  const zipStart = curve.getPointAt(0.76);
  const zipEnd = curve.getPointAt(0.985);
  const zipMid = zipStart.clone().add(zipEnd).multiplyScalar(0.5);
  const zipDir = zipEnd.clone().sub(zipStart);
  const zipLen = zipDir.length();
  const zipMesh = new THREE.Mesh(new THREE.BoxGeometry(0.016, zipLen, 0.012), metalMat);
  zipMesh.position.copy(zipMid).add(new THREE.Vector3(sideSign * 0.03, 0, -0.155));
  zipMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), zipDir.clone().normalize());
  group.add(zipMesh);

  const pullMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.01, 16), metalMat);
  pullMesh.rotation.x = Math.PI / 2;
  pullMesh.position.copy(zipStart).add(new THREE.Vector3(sideSign * 0.025, 0, -0.162));
  group.add(pullMesh);

  return group;
}

/** Build the separate sculpted Mandarin snap-tab racer collar with dark interior and metal snaps. */
function createCollarGroup(darkMat, liningMat, metalMat) {
  const group = new THREE.Group();

  // Outer collar cylinder (slightly flared at base, upright Mandarin silhouette, small open front slit)
  const collarY = svgToWorldY(13.2);
  const collarH = 0.21;
  const rTop = 0.248;
  const rBot = 0.278;

  // Leave a narrow 14° slit at front centre (+Z, theta = 0 in Three.js CylinderGeometry)
  const gap = 0.22;
  const outerGeo = new THREE.CylinderGeometry(rTop, rBot, collarH, 40, 6, true, gap / 2, Math.PI * 2 - gap);
  const outerMesh = new THREE.Mesh(outerGeo, darkMat);
  outerMesh.position.set(0, collarY, -0.015);
  group.add(outerMesh);

  // Join the collar to the scooped front neckline.
  const neckJoin = new THREE.Mesh(
    new THREE.CylinderGeometry(rBot - 0.004, rBot - 0.018, 0.135, 40, 4, true),
    darkMat,
  );
  neckJoin.position.set(0, collarY - collarH / 2 - 0.055, -0.015);
  group.add(neckJoin);

  // Inner collar lining wall for genuine 3D thickness
  const innerGeo = new THREE.CylinderGeometry(rTop - 0.024, rBot - 0.026, collarH - 0.004, 40, 4, true, gap / 2, Math.PI * 2 - gap);
  const innerMat = liningMat.clone();
  innerMat.side = THREE.BackSide;
  const innerMesh = new THREE.Mesh(innerGeo, innerMat);
  innerMesh.position.set(0, collarY, -0.015);
  group.add(innerMesh);

  // Top collar rim cap (rounded ring)
  const rimGeo = new THREE.TorusGeometry(rTop - 0.012, 0.013, 10, 40, Math.PI * 2 - gap);
  const rimMesh = new THREE.Mesh(rimGeo, darkMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.rotation.z = Math.PI / 2 + gap / 2;
  rimMesh.position.set(0, collarY + collarH / 2, -0.015);
  group.add(rimMesh);

  // Dark interior neck well disc so looking down into collar shows dark lining, not white void
  const neckWell = new THREE.Mesh(new THREE.CircleGeometry(rBot - 0.02, 32), liningMat);
  neckWell.rotation.x = -Math.PI / 2;
  neckWell.position.set(0, collarY - collarH * 0.42, -0.015);
  group.add(neckWell);

  // Front Mandarin snap-tab strap + 2 brushed metal snap studs (matching Front - design proof.svg)
  const tabMat = new THREE.MeshStandardMaterial({ color: '#1b1c21', roughness: 0.52, metalness: 0.08 });
  const tabMesh = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.095, 0.022), tabMat);
  tabMesh.position.set(-0.055, collarY - 0.015, rBot - 0.028);
  tabMesh.rotation.y = -0.18;
  group.add(tabMesh);

  for (const sx of [-0.105, -0.038]) {
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 18), metalMat);
    stud.rotation.x = Math.PI / 2;
    stud.position.set(sx, collarY - 0.015, rBot - 0.012);
    group.add(stud);
  }

  return group;
}

/** Build subtle 3D centre front zipper track + sculpted metallic zipper pull. */
function createFrontZipperGroup(metalMat) {
  const group = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const ySvg = 20.2 + (i / 24) * (75.8 - 20.2);
    const d = torsoDepth(ySvg, true) + (ySvg > 70 ? 0.006 : 0) + 0.004;
    pts.push(new THREE.Vector3(0, svgToWorldY(ySvg), d));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const trackGeo = new THREE.TubeGeometry(curve, 32, 0.0085, 8, false);
  group.add(new THREE.Mesh(trackGeo, metalMat));

  // Metal zipper slider & pull tab right below collar
  const sliderY = svgToWorldY(21.6);
  const sliderZ = torsoDepth(21.6, true) + 0.015;
  const slider = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.055, 0.018), metalMat);
  slider.position.set(0, sliderY, sliderZ);
  group.add(slider);

  const pull = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.068, 0.009), metalMat);
  pull.position.set(0, sliderY - 0.048, sliderZ + 0.012);
  pull.rotation.x = 0.14;
  group.add(pull);

  return group;
}

/** Build soft radial contact shadow disc for floating studio presentation. */
export function createContactShadow() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
  g.addColorStop(0, 'rgba(20, 22, 28, 0.16)');
  g.addColorStop(0.55, 'rgba(20, 22, 28, 0.07)');
  g.addColorStop(1, 'rgba(20, 22, 28, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 1.35),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -1.07, 0);
  return mesh;
}

/** Assemble the complete 3D VA-JK-01 jacket and return handles for instant back-texture swapping. */
export function createJacketRig(initialFrontTexture, initialBackTexture) {
  const root = new THREE.Group();
  const bumpTex = createLeatherBumpTexture();

  const configureTex = (t) => {
    if (!t) return null;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };

  configureTex(initialFrontTexture);
  configureTex(initialBackTexture);

  const darkPUMat = new THREE.MeshStandardMaterial({
    color: '#2a2b31',
    roughness: 0.56,
    metalness: 0.06,
    bumpMap: bumpTex,
    bumpScale: 0.006,
  });

  const creamPUMat = new THREE.MeshStandardMaterial({
    color: '#f3f1ea',
    roughness: 0.62,
    metalness: 0.02,
    bumpMap: bumpTex,
    bumpScale: 0.004,
  });

  const liningMat = new THREE.MeshStandardMaterial({
    color: '#16171b',
    roughness: 0.85,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: '#9aa0aa',
    roughness: 0.28,
    metalness: 0.82,
  });

  const frontMat = new THREE.MeshStandardMaterial({
    map: initialFrontTexture,
    roughness: 0.55,
    metalness: 0.05,
    bumpMap: bumpTex,
    bumpScale: 0.0055,
  });

  const backMat = new THREE.MeshStandardMaterial({
    map: initialBackTexture,
    roughness: 0.55,
    metalness: 0.05,
    bumpMap: bumpTex,
    bumpScale: 0.0055,
  });

  // Sculpted front and back torso halves
  const frontMesh = new THREE.Mesh(createTorsoHalfGeometry(true), frontMat);
  const backMesh = new THREE.Mesh(createTorsoHalfGeometry(false), backMat);
  root.add(frontMesh, backMesh);

  // Dark interior bottom closure cap at hem (y_svg = 76) so underside isn't open
  const hemCapGeo = new THREE.CircleGeometry(1, 36);
  hemCapGeo.scale(svgToWorldX(25.1), torsoDepth(76.0, true) * 0.96, 1);
  const hemCap = new THREE.Mesh(hemCapGeo, liningMat);
  hemCap.rotation.x = Math.PI / 2;
  hemCap.position.set(0, svgToWorldY(75.6), 0);
  root.add(hemCap);

  // Shaped left & right sleeves
  root.add(createSleeveGroup(-1, darkPUMat, creamPUMat, metalMat, liningMat));
  root.add(createSleeveGroup(1, darkPUMat, creamPUMat, metalMat, liningMat));

  // Separate Mandarin snap-tab collar & centre metal zipper
  root.add(createCollarGroup(darkPUMat, liningMat, metalMat));
  root.add(createFrontZipperGroup(metalMat));

  // Center vertically cleanly in the gallery frame
  root.position.y = -0.02;

  return {
    root,
    setBackTexture(tex) {
      configureTex(tex);
      backMat.map = tex;
      backMat.needsUpdate = true;
    },
    setFrontTexture(tex) {
      configureTex(tex);
      frontMat.map = tex;
      frontMat.needsUpdate = true;
    },
  };
}
