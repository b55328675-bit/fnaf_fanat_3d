import * as THREE from 'three';

function makeSuitMat(tex, colorHex, bumpMap, roughness = 0.88) {
  return new THREE.MeshStandardMaterial({
    map: tex || null,
    color: tex ? 0xffffff : colorHex,
    roughness,
    metalness: 0.05,
    bumpMap,
    bumpScale: 0.035,
  });
}

function matMetal(color = 0x2a2f38, roughness = 0.3, metalness = 0.88) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

// Deforms a high-res sphere into a terrifying sculpted FNAF mascot cranium with deep eye caves & brow!
function createSculptedCraniumGeometry(type) {
  const geo = new THREE.SphereGeometry(0.235, 32, 24);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);

    // Widen jaw/cheekbones, flatten top slightly
    const cheekFactor = Math.exp(-Math.pow((v.y + 0.05) / 0.11, 2));
    v.x *= 1.04 + cheekFactor * 0.24;
    if (v.y < -0.06) {
      // Taper bottom into mouth cavity opening
      v.y *= 0.85;
      if (v.z > 0.03) v.z *= 0.65;
    }

    // Chica has a rounder chicken skull; Foxy is sharper/fox-like
    if (type === 'foxy') {
      v.x *= 0.96 + (v.z < 0 ? 0.12 : 0);
      if (v.y < 0.02 && Math.abs(v.x) > 0.14) v.x *= 1.18; // pointed cheek tufts
    } else if (type === 'chica') {
      v.y *= 1.06;
    }

    // Carve deep sunken eye sockets on front (+Z)
    if (v.z > 0.05) {
      for (const sx of [-0.088, 0.088]) {
        const dx = v.x - sx;
        const dy = v.y - 0.032;
        const d = Math.hypot(dx, dy);
        if (d < 0.088) {
          const depth = Math.cos((d / 0.088) * (Math.PI / 2));
          v.z -= depth * 0.082;
        }
      }
      // Heavy overhanging brow bone above eye sockets
      const browDist = Math.abs(v.y - 0.105);
      if (browDist < 0.045 && Math.abs(v.x) < 0.18) {
        const ridge = Math.cos((browDist / 0.045) * (Math.PI / 2));
        v.z += ridge * 0.035;
        // Furrowed center V-shape
        v.y -= (1 - Math.min(1, Math.abs(v.x) / 0.14)) * ridge * 0.022;
      }
    }

    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createEyeAssembly(irisColor, textures, suitMat) {
  const group = new THREE.Group();

  // Pitch-black recessed eye socket ring
  const socketRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.056, 0.06, 16),
    new THREE.MeshBasicMaterial({ color: 0x020203 })
  );
  socketRing.rotation.x = Math.PI / 2;
  socketRing.position.z = -0.01;
  group.add(socketRing);

  // Textured glossy eyeball
  const eyeTex = textures.makeEyeTex(irisColor);
  const normalEye = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 20, 18),
    new THREE.MeshStandardMaterial({
      map: eyeTex,
      roughness: 0.1,
      metalness: 0.08,
    })
  );
  // Rotate sphere so canvas front faces +Z (SphereGeometry UV center is at +X by default)
  normalEye.rotation.y = -Math.PI / 2;
  group.add(normalEye);

  // Hollow-socket glowing silver-white pinpoint pupil (triggers UnrealBloom in the dark!)
  const scaryPinpoint = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff8f4 })
  );
  scaryPinpoint.position.z = 0.044;
  scaryPinpoint.visible = false;
  group.add(scaryPinpoint);

  // Articulated upper & lower eyelids
  const upperLid = new THREE.Mesh(
    new THREE.SphereGeometry(0.057, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    suitMat
  );
  upperLid.rotation.x = -0.68; // Slightly drooped uncanny stare by default
  group.add(upperLid);

  const lowerLid = new THREE.Mesh(
    new THREE.SphereGeometry(0.056, 16, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45),
    suitMat
  );
  lowerLid.rotation.x = 0.28;
  group.add(lowerLid);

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
    tooth.position.set(t * width * 0.5, y, z - Math.abs(t) * 0.025);
    if (pointy && y < 0) tooth.rotation.x = Math.PI;
    parent.add(tooth);
  }
}

export function createAnimatronicRig(type, textures) {
  const root = new THREE.Group();
  root.name = `animatronic_${type}`;

  const specs = {
    freddy: { suitTex: textures.furFreddy, accent: 0x875631, iris: '#2a85de', hat: true,  bow: 0x0e0e12 },
    golden: { suitTex: textures.furGolden, accent: 0xc2a53e, iris: '#ffffff', hat: true,  bow: 0x0e0e14 },
    bonnie: { suitTex: textures.furBonnie, accent: 0x5f5ca8, iris: '#b8203c', hat: false, bow: 0x9c1420 },
    chica:  { suitTex: textures.furChica,  accent: 0xcfa92c, iris: '#c7268e', hat: false, bow: null },
    foxy:   { suitTex: textures.furFoxy,   accent: 0x994534, iris: '#d9a422', hat: false, bow: null },
    endo:   { suitTex: null,               accent: 0x4b525e, iris: '#d4e6ff', hat: false, bow: null },
  };
  const sp = specs[type];
  const isEndo = type === 'endo';
  const suitMat = isEndo
    ? matMetal(0x3a3f47, 0.32, 0.88)
    : makeSuitMat(sp.suitTex, 0xffffff, textures.furBump, 0.86);
  const accentMat = isEndo
    ? matMetal(0x525966, 0.28, 0.9)
    : makeSuitMat(null, sp.accent, textures.furBump, 0.82);
  const endoMat = matMetal(0x23272e, 0.28, 0.9);
  const chromeMat = matMetal(0x88919e, 0.22, 0.92);
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.92 });
  const darkVoidMat = new THREE.MeshBasicMaterial({ color: 0x030305 });

  // ================= HIPS / PELVIS =================
  const hips = new THREE.Group();
  hips.position.y = 1.04;
  root.add(hips);

  const pelvis = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.22, 0.14, 8, 16),
    type === 'foxy' ? makeSuitMat(null, 0x3b2a1f, textures.furBump, 0.92) : suitMat
  );
  pelvis.rotation.z = Math.PI / 2;
  pelvis.scale.set(0.85, 1.05, 0.85);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Exposed mechanical waist column + dual hydraulic pistons + colored hanging wires
  const waistCol = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.25, 12), endoMat);
  waistCol.position.y = 0.15;
  hips.add(waistCol);
  for (const px of [-0.085, 0.085]) {
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8), chromeMat);
    piston.position.set(px, 0.15, 0.04);
    hips.add(piston);
  }

  // ================= TORSO =================
  const torso = new THREE.Group();
  torso.position.y = 0.22;
  hips.add(torso);

  // Inner Endo Spine & Ribcage (always built, visibly exposed on Foxy & Endo!)
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.58, 10), endoMat);
  spine.position.y = 0.28;
  torso.add(spine);
  for (let r = 0; r < 4; r++) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(0.18 - r * 0.014, 0.017, 6, 16, Math.PI * 1.45),
      endoMat
    );
    rib.rotation.x = Math.PI / 2;
    rib.rotation.z = -Math.PI * 0.22;
    rib.position.y = 0.15 + r * 0.105;
    torso.add(rib);
  }

  if (!isEndo) {
    // Contoured lathe-like torso shell
    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.26, 10, 18), suitMat);
    chest.position.y = 0.29;
    chest.scale.set(1.18, 1.02, 0.82);
    chest.castShadow = true;
    chest.receiveShadow = true;
    if (type === 'foxy') {
      chest.scale.set(0.92, 0.72, 0.72);
      chest.position.y = 0.36;
    }
    torso.add(chest);

    // Shoulder armor caps
    for (const sx of [-0.31, 0.31]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), suitMat);
      cap.position.set(sx, 0.49, 0);
      cap.scale.set(1.0, 0.8, 0.9);
      torso.add(cap);
    }

    if (type === 'chica') {
      const bib = new THREE.Mesh(
        new THREE.CylinderGeometry(0.285, 0.265, 0.36, 16, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
        new THREE.MeshStandardMaterial({ map: textures.chicaBib, roughness: 0.72 })
      );
      bib.position.set(0, 0.38, 0.03);
      bib.scale.set(1.16, 1, 0.84);
      torso.add(bib);
    } else if (type !== 'foxy') {
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 14), accentMat);
      belly.position.set(0, 0.25, 0.115);
      belly.scale.set(1.0, 1.12, 0.62);
      torso.add(belly);
    }

    if (sp.bow !== null) {
      const bowGroup = new THREE.Group();
      bowGroup.position.set(0, 0.53, 0.23);
      const bowMat = new THREE.MeshStandardMaterial({ color: sp.bow, roughness: 0.45 });
      const b1 = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.12, 5), bowMat);
      b1.rotation.z = -Math.PI / 2; b1.position.x = -0.055;
      const b2 = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.12, 5), bowMat);
      b2.rotation.z = Math.PI / 2; b2.position.x = 0.055;
      const bc = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), bowMat);
      bowGroup.add(b1, b2, bc);
      torso.add(bowGroup);
    }
  }

  // Exposed mechanical neck + hydraulic pistons + loose wire loop
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.18, 12), endoMat);
  neck.position.y = 0.63;
  torso.add(neck);
  const wire = new THREE.Mesh(
    new THREE.TorusGeometry(0.065, 0.008, 6, 12, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x8f1a1a, roughness: 0.5 })
  );
  wire.position.set(0.06, 0.58, 0.04);
  wire.rotation.z = Math.PI;
  torso.add(wire);

  // ================= SCULPTED HEAD GROUP =================
  const head = new THREE.Group();
  head.position.y = 0.74;
  torso.add(head);

  // Inner Endo Skull & Mouth Cavity + Inner Metal Teeth
  const endoSkull = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), endoMat);
  endoSkull.position.y = 0.13;
  head.add(endoSkull);
  const mouthVoid = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.15, 0.24), darkVoidMat);
  mouthVoid.position.set(0, 0.055, 0.08);
  head.add(mouthVoid);
  addTeethRow(head, 6, 0.16, 0.085, 0.18, 0.01, 0.025, 0x8c94a3, false);

  // Outer Sculpted Cranium
  if (!isEndo) {
    const cranium = new THREE.Mesh(createSculptedCraniumGeometry(type), suitMat);
    cranium.position.set(0, 0.17, 0);
    cranium.castShadow = true;
    head.add(cranium);
  }

  // Snout / Muzzle / Beak
  if (type === 'chica') {
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xd66b15, roughness: 0.42 });
    const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.22, 12), beakMat);
    upperBeak.rotation.x = Math.PI / 2;
    upperBeak.scale.set(1.18, 1, 0.52);
    upperBeak.position.set(0, 0.105, 0.24);
    head.add(upperBeak);
  } else if (!isEndo) {
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.132, 18, 14), accentMat);
    muzzle.position.set(0, 0.095, 0.185);
    muzzle.scale.set(1.26, 0.68, type === 'foxy' ? 1.32 : 0.96);
    head.add(muzzle);

    // Whisker dimple dots (Freddy & Bonnie)
    if (type === 'freddy' || type === 'golden') {
      const dotMat = new THREE.MeshBasicMaterial({ color: 0x161210 });
      for (const side of [-1, 1]) {
        for (const [dx, dy, dz] of [[0.05, 0.115, 0.29], [0.085, 0.105, 0.275], [0.065, 0.085, 0.29]]) {
          const d = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), dotMat);
          d.position.set(side * dx, dy, dz);
          head.add(d);
        }
      }
    }

    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.18, metalness: 0.25 })
    );
    nose.position.set(0, 0.145, type === 'foxy' ? 0.345 : 0.295);
    nose.scale.set(1.25, 0.76, 0.82);
    head.add(nose);

    if (type === 'foxy') {
      addTeethRow(head, 6, 0.18, 0.045, 0.27, 0.013, 0.038, 0xd8cfa8, true);
    } else if (type === 'freddy' || type === 'golden' || type === 'bonnie') {
      addTeethRow(head, 4, 0.14, 0.048, 0.26, 0.013, 0.022, 0xd4ccb0, false);
    }
  }

  // Hinged Lower Jaw (with inner endo jaw + outer teeth!)
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.025, 0.045);
  head.add(jaw);

  // Inner Endo Jaw Teeth (always visible when jaw opens wide!)
  addTeethRow(jaw, 5, 0.14, 0.018, 0.125, 0.01, 0.024, 0x8a92a0, false);

  if (type === 'chica') {
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xc95e10, roughness: 0.45 });
    const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.19, 10), beakMat);
    lowerBeak.rotation.x = Math.PI / 2;
    lowerBeak.scale.set(1.08, 1, 0.44);
    lowerBeak.position.set(0, -0.018, 0.16);
    jaw.add(lowerBeak);
  } else {
    const jawShell = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, 0.12, 8, 14),
      isEndo ? endoMat : suitMat
    );
    jawShell.rotation.z = Math.PI / 2;
    jawShell.position.set(0, -0.03, 0.12);
    jawShell.scale.set(0.65, 1.0, 1.15);
    jaw.add(jawShell);
    addTeethRow(
      jaw,
      6,
      0.175,
      0.022,
      0.215,
      0.013,
      type === 'foxy' ? 0.036 : 0.028,
      0xd8d0b4,
      type === 'foxy'
    );
    if (type === 'foxy') {
      const goldTooth = new THREE.Mesh(
        new THREE.ConeGeometry(0.014, 0.042, 7),
        new THREE.MeshStandardMaterial({ color: 0xe6b832, metalness: 0.88, roughness: 0.2 })
      );
      goldTooth.position.set(0.06, 0.024, 0.195);
      jaw.add(goldTooth);
    }
  }

  // Deep-set Eyes
  const leftEye = createEyeAssembly(sp.iris, textures, suitMat);
  leftEye.group.position.set(-0.088, 0.20, 0.165);
  const rightEye = createEyeAssembly(sp.iris, textures, suitMat);
  rightEye.group.position.set(0.088, 0.20, 0.165);
  head.add(leftEye.group, rightEye.group);

  // Eyebrows (Bonnie has NO eyebrows!)
  let browL = null, browR = null;
  if (type !== 'bonnie' && !isEndo) {
    const browMat = new THREE.MeshStandardMaterial({ color: 0x141214, roughness: 0.7 });
    browL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.026, 0.035), browMat);
    browL.position.set(-0.088, 0.275, 0.195);
    browL.rotation.z = -0.18;
    browR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.026, 0.035), browMat);
    browR.position.set(0.088, 0.275, 0.195);
    browR.rotation.z = 0.18;
    head.add(browL, browR);
  }

  // Foxy hinged Eyepatch
  let eyepatch = null;
  if (type === 'foxy') {
    eyepatch = new THREE.Group();
    eyepatch.position.set(0.088, 0.245, 0.215);
    const patchDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 0.014, 14),
      new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.7 })
    );
    patchDisc.rotation.x = Math.PI / 2;
    patchDisc.position.set(0, -0.045, 0.01);
    eyepatch.add(patchDisc);
    head.add(eyepatch);
  }

  // Top Hat
  if (sp.hat) {
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x0e0e12, roughness: 0.4 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.022, 18), hatMat);
    brim.position.set(0, 0.39, 0);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.19, 18), hatMat);
    crown.position.set(0, 0.49, 0);
    if (type === 'golden') {
      brim.rotation.z = 0.14;
      crown.rotation.z = 0.14;
    }
    head.add(brim, crown);
  }

  // Ears / Tufts
  const ears = [];
  if (type === 'freddy' || type === 'golden') {
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.032, 14), suitMat);
      ear.rotation.x = Math.PI / 2;
      ear.position.set(side * 0.225, 0.35, 0);
      head.add(ear);
      ears.push(ear);
    }
  } else if (type === 'bonnie') {
    for (const side of [-1, 1]) {
      const earBase = new THREE.Group();
      earBase.position.set(side * 0.115, 0.38, 0);
      const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.14, 6, 10), suitMat);
      seg1.position.y = 0.10;
      earBase.add(seg1);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.08, 6), endoMat);
      rod.position.y = 0.20;
      earBase.add(rod);
      const earTip = new THREE.Group();
      earTip.position.y = 0.22;
      const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.14, 6, 10), suitMat);
      seg2.position.y = 0.10;
      earTip.add(seg2);
      earTip.rotation.x = 0.26;
      earBase.add(earTip);
      head.add(earBase);
      ears.push({ earBase, earTip });
    }
  } else if (type === 'foxy') {
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.19, 7), suitMat);
      ear.position.set(side * 0.175, 0.38, -0.02);
      ear.rotation.z = -side * 0.36;
      head.add(ear);
      ears.push(ear);
    }
  } else if (type === 'chica') {
    for (let i = -1; i <= 1; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.13, 7), suitMat);
      tuft.position.set(i * 0.036, 0.41, 0);
      tuft.rotation.z = -i * 0.26;
      head.add(tuft);
    }
  }

  // ================= ARTICULATED ARMS WITH 4-FINGER CLAWS =================
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.37, 0.49, 0);
    torso.add(shoulder);

    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), endoMat);
    shoulder.add(joint);

    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.082, 0.20, 6, 12),
      isEndo ? endoMat : suitMat
    );
    upper.position.y = -0.17;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.35;
    shoulder.add(elbow);

    const elbowRing = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 10), hoseMat);
    elbow.add(elbowRing);

    const isFoxyBare = type === 'foxy' && side === 1;
    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFoxyBare || isEndo ? 0.045 : 0.076, 0.19, 6, 12),
      (isEndo || isFoxyBare) ? endoMat : suitMat
    );
    forearm.position.y = -0.16;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Group();
    hand.position.y = -0.33;
    elbow.add(hand);

    if (type === 'foxy' && side === 1) {
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.054, 0.08, 12), endoMat);
      hand.add(cuff);
      const hook = new THREE.Mesh(
        new THREE.TorusGeometry(0.092, 0.017, 10, 20, Math.PI * 1.42),
        chromeMat
      );
      hook.position.set(0, -0.095, 0.045);
      hook.rotation.y = Math.PI / 2;
      hook.rotation.z = -Math.PI * 0.32;
      hand.add(hook);
    } else {
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.11, 0.068), isEndo ? endoMat : suitMat);
      palm.position.y = -0.04;
      hand.add(palm);
      // 3 articulated fingers + thumb
      for (let f = -1; f <= 1; f++) {
        const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), endoMat);
        knuckle.position.set(f * 0.036, -0.095, 0.01);
        const ph1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.013, 0.055, 6), isEndo ? endoMat : suitMat);
        ph1.position.set(f * 0.036, -0.125, 0.018);
        ph1.rotation.x = 0.25;
        const ph2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.009, 0.045, 6), isEndo ? endoMat : suitMat);
        ph2.position.set(f * 0.036, -0.162, 0.034);
        ph2.rotation.x = 0.52;
        hand.add(knuckle, ph1, ph2);
      }
      const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.065, 6), isEndo ? endoMat : suitMat);
      thumb.position.set(-side * 0.062, -0.075, 0.035);
      thumb.rotation.z = side * 0.55;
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
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xa81622, roughness: 0.26, metalness: 0.25 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.40, 0.055), bodyMat);
    const neckG = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.48, 0.035), new THREE.MeshStandardMaterial({ color: 0x1b191b }));
    neckG.position.y = 0.42;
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

  // ================= ARTICULATED LEGS =================
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.165, -0.04, 0);
    hips.add(hip);

    const isFoxyBare = type === 'foxy';
    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry((isEndo || (isFoxyBare && side === -1)) ? 0.055 : 0.098, 0.28, 6, 12),
      (isEndo || (isFoxyBare && side === -1)) ? endoMat : suitMat
    );
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.47;
    hip.add(knee);

    const kneeHose = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.09, 10), hoseMat);
    knee.add(kneeHose);

    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry((isEndo || isFoxyBare) ? 0.052 : 0.09, 0.28, 6, 12),
      (isEndo || isFoxyBare) ? endoMat : suitMat
    );
    shin.position.y = -0.22;
    shin.castShadow = true;
    knee.add(shin);

    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.46, 0.04);
    knee.add(footGroup);

    const footMat = (isEndo || isFoxyBare) ? endoMat : suitMat;
    const footBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.085, 0.28), footMat);
    footBase.castShadow = true;
    footGroup.add(footBase);
    // 3 segmented mechanical toes
    for (let t = -1; t <= 1; t++) {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), footMat);
      toe.scale.set(0.85, 0.75, 1.35);
      toe.position.set(t * 0.055, -0.008, 0.145);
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
    // 0 = sleepy/half-lidded, 1 = wide horrified stare!
    const upRot = -0.58 - openAmount * 0.75;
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
