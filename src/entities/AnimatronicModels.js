import * as THREE from 'three';

function makeSuitMat(tex, colorHex, bumpMap, roughness = 0.88) {
  return new THREE.MeshStandardMaterial({
    map: tex || null,
    color: tex ? 0xffffff : colorHex,
    roughness,
    metalness: 0.05,
    bumpMap,
    bumpScale: 0.04,
  });
}

function matMetal(color = 0x2a2f38, roughness = 0.28, metalness = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

// Contoured LatheGeometry for authentic bulbous-tapered FNAF mascot suit shells
function createContouredShell(points, segments = 18) {
  const vec2s = points.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vec2s, segments);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted cranium with deep sunken eye caves, brow ridge, cheekbones, and mouth notch
function createSculptedCraniumGeometry(type) {
  const geo = new THREE.SphereGeometry(0.235, 36, 26);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);

    const cheekFactor = Math.exp(-Math.pow((v.y + 0.06) / 0.10, 2));
    v.x *= 1.05 + cheekFactor * 0.26;
    if (v.y < -0.05) {
      v.y *= 0.82;
      if (v.z > 0.02) v.z *= 0.58;
    }

    if (type === 'foxy') {
      v.x *= 0.94 + (v.z < 0 ? 0.12 : 0);
      if (v.y < 0.02 && Math.abs(v.x) > 0.14) v.x *= 1.24;
    } else if (type === 'chica') {
      v.y *= 1.07;
      v.x *= 1.03;
    }

    // Deep sunken eye caves on +Z face
    if (v.z > 0.04) {
      for (const sx of [-0.088, 0.088]) {
        const dx = v.x - sx;
        const dy = v.y - 0.028;
        const d = Math.hypot(dx, dy);
        if (d < 0.092) {
          const depth = Math.cos((d / 0.092) * (Math.PI / 2));
          v.z -= depth * 0.095;
        }
      }
      // Heavy overhanging brow bone
      const browDist = Math.abs(v.y - 0.108);
      if (browDist < 0.048 && Math.abs(v.x) < 0.19) {
        const ridge = Math.cos((browDist / 0.048) * (Math.PI / 2));
        v.z += ridge * 0.042;
        v.y -= (1 - Math.min(1, Math.abs(v.x) / 0.14)) * ridge * 0.026;
      }
    }

    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createEyeAssembly(irisColor, textures, suitMat, isChica = false) {
  const group = new THREE.Group();

  // Deep pitch-black socket rim
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.056, 0.012, 8, 20),
    new THREE.MeshBasicMaterial({ color: 0x030304 })
  );
  rim.position.z = 0.025;
  group.add(rim);

  const socketBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.056, 0.07, 16),
    new THREE.MeshBasicMaterial({ color: 0x020203 })
  );
  socketBack.rotation.x = Math.PI / 2;
  socketBack.position.z = -0.012;
  group.add(socketBack);

  const eyeTex = textures.makeEyeTex(irisColor);
  const normalEye = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 22, 18),
    new THREE.MeshStandardMaterial({
      map: eyeTex,
      roughness: 0.08,
      metalness: 0.08,
    })
  );
  normalEye.rotation.y = -Math.PI / 2;
  group.add(normalEye);

  // Scary hollow-socket glowing silver-white pinpoint pupil
  const scaryPinpoint = new THREE.Mesh(
    new THREE.SphereGeometry(0.013, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  scaryPinpoint.position.z = 0.045;
  scaryPinpoint.visible = false;
  group.add(scaryPinpoint);

  const upperLid = new THREE.Mesh(
    new THREE.SphereGeometry(0.057, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    suitMat
  );
  upperLid.rotation.x = -0.62;
  group.add(upperLid);

  const lowerLid = new THREE.Mesh(
    new THREE.SphereGeometry(0.056, 16, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45),
    suitMat
  );
  lowerLid.rotation.x = 0.28;
  group.add(lowerLid);

  if (isChica) {
    const lashMat = new THREE.MeshBasicMaterial({ color: 0x09090c });
    for (let i = -1; i <= 1; i++) {
      const lash = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.025, 0.01), lashMat);
      lash.position.set(i * 0.022, 0.058, 0.032);
      lash.rotation.z = -i * 0.25;
      lash.rotation.x = -0.4;
      upperLid.add(lash);
    }
  }

  return { group, normalEye, scaryPinpoint, upperLid, lowerLid };
}

function addTeethRow(parent, count, width, y, z, radius = 0.015, height = 0.032, color = 0xdad0ad, pointy = false) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.1 });
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    const geo = pointy
      ? new THREE.ConeGeometry(radius, height * 1.3, 7)
      : new THREE.BoxGeometry(radius * 1.75, height, radius * 1.4);
    const tooth = new THREE.Mesh(geo, mat);
    tooth.position.set(t * width * 0.5, y, z - Math.abs(t) * 0.026);
    if (pointy && y < 0) tooth.rotation.x = Math.PI;
    parent.add(tooth);
  }
}

export function createAnimatronicRig(type, textures) {
  const root = new THREE.Group();
  root.name = `animatronic_${type}`;

  const specs = {
    freddy: { suitTex: textures.furFreddy, accent: 0x8b5a34, iris: '#2a85de', hat: true,  bow: 0x0e0e12 },
    golden: { suitTex: textures.furGolden, accent: 0xc2a53e, iris: '#ffffff', hat: true,  bow: 0x0e0e14 },
    bonnie: { suitTex: textures.furBonnie, accent: 0x625eb0, iris: '#b8203c', hat: false, bow: 0x9c1420 },
    chica:  { suitTex: textures.furChica,  accent: 0xcfa92c, iris: '#c7268e', hat: false, bow: null },
    foxy:   { suitTex: textures.furFoxy,   accent: 0x994534, iris: '#d9a422', hat: false, bow: null },
    endo:   { suitTex: null,               accent: 0x4b525e, iris: '#d4e6ff', hat: false, bow: null },
  };
  const sp = specs[type];
  const isEndo = type === 'endo';
  const suitMat = isEndo
    ? matMetal(0x3a3f47, 0.3, 0.88)
    : makeSuitMat(sp.suitTex, 0xffffff, textures.furBump, 0.86);
  const accentMat = isEndo
    ? matMetal(0x525966, 0.26, 0.9)
    : makeSuitMat(null, sp.accent, textures.furBump, 0.82);
  const endoMat = matMetal(0x21252c, 0.26, 0.9);
  const chromeMat = matMetal(0x8e98a6, 0.2, 0.92);
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.94 });
  const darkVoidMat = new THREE.MeshBasicMaterial({ color: 0x030305 });

  // ================= HIPS / PELVIS =================
  const hips = new THREE.Group();
  hips.position.y = 1.04;
  root.add(hips);

  const pelvisGeo = createContouredShell([[0.12, -0.10], [0.22, -0.05], [0.25, 0.04], [0.19, 0.11], [0.08, 0.12]]);
  const pelvis = new THREE.Mesh(
    pelvisGeo,
    type === 'foxy' ? makeSuitMat(null, 0x3b2a1f, textures.furBump, 0.92) : suitMat
  );
  pelvis.scale.set(1.18, 1.0, 0.84);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Exposed mechanical waist + dual pistons + rubber bellows
  const waistCol = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.25, 12), endoMat);
  waistCol.position.y = 0.15;
  hips.add(waistCol);
  for (const px of [-0.09, 0.09]) {
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8), chromeMat);
    piston.position.set(px, 0.15, 0.045);
    hips.add(piston);
  }

  // ================= CONTOURED TORSO =================
  const torso = new THREE.Group();
  torso.position.y = 0.22;
  hips.add(torso);

  // Inner Endo Spine & Ribcage
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.58, 10), endoMat);
  spine.position.y = 0.28;
  torso.add(spine);
  for (let r = 0; r < 4; r++) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(0.185 - r * 0.014, 0.018, 6, 18, Math.PI * 1.48),
      endoMat
    );
    rib.rotation.x = Math.PI / 2;
    rib.rotation.z = -Math.PI * 0.24;
    rib.position.y = 0.14 + r * 0.105;
    torso.add(rib);
  }

  if (!isEndo) {
    // Classic pear-to-barrel FNAF animatronic chest shell
    const torsoGeo = createContouredShell([
      [0.14, 0.02],
      [0.26, 0.08],
      [0.32, 0.22],
      [0.31, 0.40],
      [0.29, 0.52],
      [0.18, 0.58],
      [0.09, 0.59],
    ]);
    const chest = new THREE.Mesh(torsoGeo, suitMat);
    chest.scale.set(1.12, 1.0, 0.80);
    chest.castShadow = true;
    chest.receiveShadow = true;
    if (type === 'foxy') {
      chest.scale.set(0.92, 0.72, 0.70);
      chest.position.y = 0.15;
    }
    torso.add(chest);

    // Shoulder pads
    for (const sx of [-0.33, 0.33]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), suitMat);
      cap.position.set(sx, 0.50, 0);
      cap.scale.set(1.05, 0.78, 0.92);
      torso.add(cap);
    }

    if (type === 'chica') {
      const bib = new THREE.Mesh(
        new THREE.CylinderGeometry(0.285, 0.265, 0.36, 16, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
        new THREE.MeshStandardMaterial({ map: textures.chicaBib, roughness: 0.72 })
      );
      bib.position.set(0, 0.38, 0.035);
      bib.scale.set(1.16, 1, 0.84);
      torso.add(bib);
    } else if (type !== 'foxy') {
      const bellyGeo = createContouredShell([
        [0.08, -0.20],
        [0.21, -0.13],
        [0.24, 0.0],
        [0.21, 0.15],
        [0.10, 0.22],
      ]);
      const belly = new THREE.Mesh(bellyGeo, accentMat);
      belly.position.set(0, 0.26, 0.10);
      belly.scale.set(1.02, 1.08, 0.65);
      torso.add(belly);
    }

    if (sp.bow !== null) {
      const bowGroup = new THREE.Group();
      bowGroup.position.set(0, 0.535, 0.235);
      const bowMat = new THREE.MeshStandardMaterial({ color: sp.bow, roughness: 0.42 });
      const b1 = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.125, 5), bowMat);
      b1.rotation.z = -Math.PI / 2; b1.position.x = -0.058;
      const b2 = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.125, 5), bowMat);
      b2.rotation.z = Math.PI / 2; b2.position.x = 0.058;
      const bc = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), bowMat);
      bowGroup.add(b1, b2, bc);
      torso.add(bowGroup);
    }
  }

  // Neck + rubber rings + red/blue hanging wires
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.078, 0.18, 12), endoMat);
  neck.position.y = 0.63;
  torso.add(neck);
  for (const [wx, col] of [[0.065, 0x8f1a1a], [-0.065, 0x20488f]]) {
    const wire = new THREE.Mesh(
      new THREE.TorusGeometry(0.065, 0.008, 6, 12, Math.PI),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })
    );
    wire.position.set(wx, 0.58, 0.04);
    wire.rotation.z = Math.PI;
    torso.add(wire);
  }

  // ================= SCULPTED HEAD GROUP =================
  const head = new THREE.Group();
  head.position.y = 0.74;
  torso.add(head);

  const endoSkull = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), endoMat);
  endoSkull.position.y = 0.13;
  head.add(endoSkull);
  const mouthVoid = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.25), darkVoidMat);
  mouthVoid.position.set(0, 0.05, 0.08);
  head.add(mouthVoid);
  addTeethRow(head, 6, 0.16, 0.085, 0.185, 0.01, 0.025, 0x8c94a3, false);

  if (!isEndo) {
    const cranium = new THREE.Mesh(createSculptedCraniumGeometry(type), suitMat);
    cranium.position.set(0, 0.175, 0);
    cranium.castShadow = true;
    head.add(cranium);

    // Sculpted side Cheek Jowls (gives iconic FNAF wide mascot silhouette!)
    for (const side of [-1, 1]) {
      const jowl = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), suitMat);
      jowl.position.set(side * 0.175, 0.095, 0.075);
      jowl.scale.set(0.95, 0.85, 1.05);
      head.add(jowl);
    }

    // Freddy's classic faint handprint smudge on his right cheek/temple!
    if (type === 'freddy') {
      const smudge = new THREE.Mesh(
        new THREE.CircleGeometry(0.045, 10),
        new THREE.MeshBasicMaterial({ color: 0x1e1109, transparent: true, opacity: 0.35 })
      );
      smudge.position.set(0.18, 0.21, 0.145);
      smudge.rotation.y = 0.8;
      head.add(smudge);
    }
  }

  // Two-Lobed Snout / Muzzle OR Hooked Beak
  if (type === 'chica') {
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xd96b14, roughness: 0.42 });
    const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.23, 14), beakMat);
    upperBeak.rotation.x = Math.PI / 2;
    upperBeak.scale.set(1.22, 1, 0.55);
    upperBeak.position.set(0, 0.108, 0.245);
    head.add(upperBeak);
  } else if (!isEndo) {
    // Two distinct plump muzzle lobes left & right under the nose!
    for (const side of [-1, 1]) {
      const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 14), accentMat);
      lobe.position.set(side * 0.058, 0.095, type === 'foxy' ? 0.215 : 0.205);
      lobe.scale.set(1.05, 0.76, type === 'foxy' ? 1.45 : 0.98);
      head.add(lobe);
    }
    // Bridge between lobes
    const bridge = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), accentMat);
    bridge.position.set(0, 0.12, type === 'foxy' ? 0.23 : 0.195);
    bridge.scale.set(0.9, 0.7, 1.35);
    head.add(bridge);

    // Whisker dimple dots
    if (type === 'freddy' || type === 'golden' || type === 'bonnie') {
      const dotMat = new THREE.MeshBasicMaterial({ color: 0x121010 });
      for (const side of [-1, 1]) {
        for (const [dx, dy, dz] of [[0.048, 0.115, 0.285], [0.086, 0.105, 0.272], [0.068, 0.082, 0.285]]) {
          const d = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 6, 6), dotMat);
          d.position.set(side * dx, dy, dz);
          head.add(d);
        }
      }
    }

    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.046, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0x0a0a0d, roughness: 0.16, metalness: 0.28 })
    );
    nose.position.set(0, 0.148, type === 'foxy' ? 0.35 : 0.295);
    nose.scale.set(1.28, 0.78, 0.85);
    head.add(nose);

    if (type === 'foxy') {
      addTeethRow(head, 6, 0.18, 0.042, 0.275, 0.014, 0.040, 0xd8cfa8, true);
    } else if (type === 'bonnie') {
      // Bonnie's iconic pair of big square buck teeth!
      addTeethRow(head, 2, 0.055, 0.045, 0.268, 0.018, 0.030, 0xe2dac0, false);
    } else if (type === 'freddy' || type === 'golden') {
      addTeethRow(head, 4, 0.14, 0.048, 0.265, 0.013, 0.022, 0xd4ccb0, false);
    }
  }

  // Articulated Lower Jaw
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.022, 0.045);
  head.add(jaw);

  addTeethRow(jaw, 5, 0.14, 0.018, 0.125, 0.01, 0.026, 0x8a92a0, false);

  if (type === 'chica') {
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xc95e10, roughness: 0.45 });
    const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.20, 12), beakMat);
    lowerBeak.rotation.x = Math.PI / 2;
    lowerBeak.scale.set(1.12, 1, 0.45);
    lowerBeak.position.set(0, -0.020, 0.165);
    jaw.add(lowerBeak);
  } else {
    const jawShell = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.115, 0.13, 8, 16),
      isEndo ? endoMat : suitMat
    );
    jawShell.rotation.z = Math.PI / 2;
    jawShell.position.set(0, -0.032, 0.12);
    jawShell.scale.set(0.66, 1.0, 1.18);
    jaw.add(jawShell);
    addTeethRow(
      jaw,
      6,
      0.178,
      0.022,
      0.218,
      0.013,
      type === 'foxy' ? 0.038 : 0.030,
      0xd8d0b4,
      type === 'foxy'
    );
    if (type === 'foxy') {
      const goldTooth = new THREE.Mesh(
        new THREE.ConeGeometry(0.014, 0.044, 7),
        new THREE.MeshStandardMaterial({ color: 0xe6b832, metalness: 0.88, roughness: 0.2 })
      );
      goldTooth.position.set(0.06, 0.024, 0.198);
      jaw.add(goldTooth);
    }
  }

  // Deep-Set Eyes
  const leftEye = createEyeAssembly(sp.iris, textures, suitMat, type === 'chica');
  leftEye.group.position.set(-0.088, 0.20, 0.165);
  const rightEye = createEyeAssembly(sp.iris, textures, suitMat, type === 'chica');
  rightEye.group.position.set(0.088, 0.20, 0.165);
  head.add(leftEye.group, rightEye.group);

  // Heavy Furrowed Eyebrows (Bonnie has NO eyebrows!)
  let browL = null, browR = null;
  if (type !== 'bonnie' && !isEndo) {
    const browMat = new THREE.MeshStandardMaterial({ color: 0x131114, roughness: 0.65 });
    browL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.042), browMat);
    browL.position.set(-0.09, 0.28, 0.198);
    browL.rotation.z = -0.22;
    browR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.042), browMat);
    browR.position.set(0.09, 0.28, 0.198);
    browR.rotation.z = 0.22;
    head.add(browL, browR);
  }

  // Foxy hinged Eyepatch
  let eyepatch = null;
  if (type === 'foxy') {
    eyepatch = new THREE.Group();
    eyepatch.position.set(0.088, 0.245, 0.218);
    const patchDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.015, 16),
      new THREE.MeshStandardMaterial({ color: 0x0e0e11, roughness: 0.7 })
    );
    patchDisc.rotation.x = Math.PI / 2;
    patchDisc.position.set(0, -0.045, 0.01);
    eyepatch.add(patchDisc);
    head.add(eyepatch);
  }

  // Top Hat
  if (sp.hat) {
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x0d0d11, roughness: 0.38 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.022, 20), hatMat);
    brim.position.set(0, 0.39, 0);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.108, 0.20, 20), hatMat);
    crown.position.set(0, 0.495, 0);
    if (type === 'golden') {
      brim.rotation.z = 0.14;
      crown.rotation.z = 0.14;
    }
    head.add(brim, crown);
  }

  // Ears with inner shells / Tufts
  const ears = [];
  if (type === 'freddy' || type === 'golden') {
    for (const side of [-1, 1]) {
      const eGroup = new THREE.Group();
      eGroup.position.set(side * 0.225, 0.355, 0);
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.032, 16), suitMat);
      outer.rotation.x = Math.PI / 2;
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.036, 14), accentMat);
      inner.rotation.x = Math.PI / 2;
      eGroup.add(outer, inner);
      head.add(eGroup);
      ears.push(eGroup);
    }
  } else if (type === 'bonnie') {
    for (const side of [-1, 1]) {
      const earBase = new THREE.Group();
      earBase.position.set(side * 0.115, 0.38, 0);
      const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.15, 6, 12), suitMat);
      seg1.position.y = 0.105;
      const inner1 = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.14, 0.025), accentMat);
      inner1.position.set(0, 0.105, 0.035);
      earBase.add(seg1, inner1);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.08, 6), endoMat);
      rod.position.y = 0.21;
      earBase.add(rod);
      const earTip = new THREE.Group();
      earTip.position.y = 0.225;
      const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.14, 6, 12), suitMat);
      seg2.position.y = 0.10;
      const inner2 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.12, 0.022), accentMat);
      inner2.position.set(0, 0.10, 0.032);
      earTip.add(seg2, inner2);
      earTip.rotation.x = 0.26;
      earBase.add(earTip);
      head.add(earBase);
      ears.push({ earBase, earTip });
    }
  } else if (type === 'foxy') {
    for (const side of [-1, 1]) {
      const eGroup = new THREE.Group();
      eGroup.position.set(side * 0.175, 0.38, -0.02);
      eGroup.rotation.z = -side * 0.36;
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.20, 7), suitMat);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.13, 6), accentMat);
      inner.position.set(0, -0.01, 0.026);
      eGroup.add(outer, inner);
      head.add(eGroup);
      ears.push(eGroup);
    }
  } else if (type === 'chica') {
    for (let i = -1; i <= 1; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.14, 7), suitMat);
      tuft.position.set(i * 0.038, 0.42, 0);
      tuft.rotation.z = -i * 0.26;
      head.add(tuft);
    }
  }

  // ================= CONTOURED ARMS & CLAWS =================
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.38, 0.49, 0);
    torso.add(shoulder);

    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), endoMat);
    shoulder.add(joint);

    const upperGeo = createContouredShell([[0.055, -0.30], [0.085, -0.24], [0.092, -0.14], [0.082, -0.04], [0.052, 0]]);
    const upper = new THREE.Mesh(upperGeo, isEndo ? endoMat : suitMat);
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.35;
    shoulder.add(elbow);

    const elbowRing = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.085, 10), hoseMat);
    elbow.add(elbowRing);

    const isFoxyBare = type === 'foxy' && side === 1;
    const foreGeo = createContouredShell([[0.05, -0.29], [0.078, -0.22], [0.086, -0.12], [0.076, -0.03], [0.05, 0]]);
    const forearm = new THREE.Mesh(
      isFoxyBare || isEndo ? new THREE.CylinderGeometry(0.042, 0.036, 0.28, 10) : foreGeo,
      (isEndo || isFoxyBare) ? endoMat : suitMat
    );
    if (isFoxyBare || isEndo) forearm.position.y = -0.15;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Group();
    hand.position.y = -0.33;
    elbow.add(hand);

    if (type === 'foxy' && side === 1) {
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.055, 0.085, 12), endoMat);
      hand.add(cuff);
      const hook = new THREE.Mesh(
        new THREE.TorusGeometry(0.098, 0.018, 10, 22, Math.PI * 1.45),
        chromeMat
      );
      hook.position.set(0, -0.098, 0.045);
      hook.rotation.y = Math.PI / 2;
      hook.rotation.z = -Math.PI * 0.34;
      hand.add(hook);
    } else {
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.115, 0.072), isEndo ? endoMat : suitMat);
      palm.position.y = -0.04;
      hand.add(palm);
      for (let f = -1; f <= 1; f++) {
        const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), endoMat);
        knuckle.position.set(f * 0.038, -0.096, 0.01);
        const ph1 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.058, 6), isEndo ? endoMat : suitMat);
        ph1.position.set(f * 0.038, -0.126, 0.02);
        ph1.rotation.x = 0.28;
        const ph2 = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.009, 0.048, 6), isEndo ? endoMat : suitMat);
        ph2.position.set(f * 0.038, -0.165, 0.038);
        ph2.rotation.x = 0.56;
        hand.add(knuckle, ph1, ph2);
      }
      const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.068, 6), isEndo ? endoMat : suitMat);
      thumb.position.set(-side * 0.064, -0.078, 0.038);
      thumb.rotation.z = side * 0.58;
      hand.add(thumb);
    }

    return { shoulder, elbow, hand };
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Iconic Props
  let prop = null;
  if (type === 'freddy') {
    const mic = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.21, 10), matMetal(0x141518));
    const headBall = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), chromeMat);
    headBall.position.y = 0.115;
    mic.add(handle, headBall);
    mic.position.set(0, -0.09, 0.09);
    mic.rotation.x = Math.PI / 2.2;
    rightArm.hand.add(mic);
    prop = mic;
  } else if (type === 'bonnie') {
    const guitar = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xa81622, roughness: 0.25, metalness: 0.25 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.41, 0.055), bodyMat);
    const neckG = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.49, 0.035), new THREE.MeshStandardMaterial({ color: 0x1b191b }));
    neckG.position.y = 0.43;
    const pickguard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.062), new THREE.MeshStandardMaterial({ color: 0xe6e4dc }));
    pickguard.position.y = -0.02;
    guitar.add(body, neckG, pickguard);
    guitar.position.set(0.04, -0.05, 0.15);
    guitar.rotation.set(0.3, 0.2, 0.75);
    leftArm.hand.add(guitar);
    prop = guitar;
  } else if (type === 'chica') {
    const plate = new THREE.Group();
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.02, 16), chromeMat);
    const wrapper = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.09, 12), new THREE.MeshStandardMaterial({ color: 0x8b6240 }));
    wrapper.position.y = 0.05;
    const frosting = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 12), new THREE.MeshStandardMaterial({ color: 0xd9488b, roughness: 0.45 }));
    frosting.position.y = 0.10;
    frosting.scale.y = 0.75;
    const cEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), new THREE.MeshStandardMaterial({ color: 0xf4f4f4 }));
    cEyeL.position.set(-0.035, 0.12, 0.078);
    const cEyeR = cEyeL.clone(); cEyeR.position.x = 0.035;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.095, 8), new THREE.MeshStandardMaterial({ color: 0xede6d5 }));
    candle.position.y = 0.19;
    plate.add(tray, wrapper, frosting, cEyeL, cEyeR, candle);
    plate.position.set(0, -0.05, 0.15);
    rightArm.hand.add(plate);
    prop = plate;
  }

  // ================= CONTOURED LEGS & SEGMENTED FEET =================
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.165, -0.04, 0);
    hips.add(hip);

    const isFoxyBare = type === 'foxy';
    const thighGeo = createContouredShell([[0.065, -0.41], [0.102, -0.32], [0.114, -0.18], [0.102, -0.05], [0.065, 0]]);
    const thigh = new THREE.Mesh(
      (isEndo || (isFoxyBare && side === -1)) ? new THREE.CylinderGeometry(0.052, 0.046, 0.40, 10) : thighGeo,
      (isEndo || (isFoxyBare && side === -1)) ? endoMat : suitMat
    );
    if (isEndo || (isFoxyBare && side === -1)) thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.47;
    hip.add(knee);

    const kneeHose = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.095, 10), hoseMat);
    knee.add(kneeHose);

    const shinGeo = createContouredShell([[0.062, -0.40], [0.095, -0.31], [0.104, -0.17], [0.092, -0.05], [0.060, 0]]);
    const shin = new THREE.Mesh(
      (isEndo || isFoxyBare) ? new THREE.CylinderGeometry(0.048, 0.044, 0.40, 10) : shinGeo,
      (isEndo || isFoxyBare) ? endoMat : suitMat
    );
    if (isEndo || isFoxyBare) shin.position.y = -0.21;
    shin.castShadow = true;
    knee.add(shin);

    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.46, 0.04);
    knee.add(footGroup);

    const footMat = (isEndo || isFoxyBare) ? endoMat : suitMat;
    const footBase = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.088, 0.28), footMat);
    footBase.castShadow = true;
    footGroup.add(footBase);
    for (let t = -1; t <= 1; t++) {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), footMat);
      toe.scale.set(0.85, 0.75, 1.38);
      toe.position.set(t * 0.056, -0.008, 0.148);
      footGroup.add(toe);
    }

    return { hip, knee, foot: footGroup };
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  function setScaryEyes(scary) {
    leftEye.normalEye.visible = !scary;
    leftEye.scaryPinpoint.visible = scary;
    rightEye.normalEye.visible = !scary;
    rightEye.scaryPinpoint.visible = scary;
  }

  function setEyelids(openAmount) {
    const upRot = -0.58 - openAmount * 0.78;
    leftEye.upperLid.rotation.x = upRot;
    rightEye.upperLid.rotation.x = upRot;
  }

  if (type === 'golden') {
    setScaryEyes(true);
    setEyelids(1.0);
    hips.position.y = 0.22;
    hips.rotation.x = -0.25;
    torso.rotation.x = 0.25;
    torso.rotation.z = -0.14;
    head.rotation.z = 0.34;
    head.rotation.x = 0.28;
    jaw.rotation.x = 0.38;
    leftLeg.hip.rotation.x = -1.45;
    leftLeg.hip.rotation.z = 0.22;
    rightLeg.hip.rotation.x = -1.45;
    rightLeg.hip.rotation.z = -0.22;
    leftArm.shoulder.rotation.x = -0.35;
    leftArm.shoulder.rotation.z = -0.18;
    rightArm.shoulder.rotation.x = -0.35;
    rightArm.shoulder.rotation.z = 0.18;
  }

  return {
    root,
    hips,
    torso,
    head,
    jaw,
    leftEye,
    rightEye,
    browL,
    browR,
    eyepatch,
    ears,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    prop,
    setScaryEyes,
    setEyelids,
  };
}
