import * as THREE from 'three';

function matFur(color, bumpMap, roughness = 0.86) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.06,
    bumpMap,
    bumpScale: 0.025,
  });
}

function matMetal(color = 0x262930, roughness = 0.35, metalness = 0.85) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function createEyeAssembly(irisColor, textures) {
  const group = new THREE.Group();

  // Deep pitch-black socket backing
  const socket = new THREE.Mesh(
    new THREE.SphereGeometry(0.064, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0x020203 })
  );
  socket.scale.set(1, 1.05, 0.7);
  group.add(socket);

  // Normal glossy eyeball
  const normalEye = new THREE.Group();
  const sclera = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xd9d7cc, roughness: 0.15, metalness: 0.1 })
  );
  const iris = new THREE.Mesh(
    new THREE.SphereGeometry(0.03, 14, 14),
    new THREE.MeshStandardMaterial({
      color: irisColor,
      emissive: irisColor,
      emissiveIntensity: 0.25,
      roughness: 0.12,
    })
  );
  iris.position.z = 0.032;
  iris.scale.set(1, 1, 0.55);
  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0x030304 })
  );
  pupil.position.z = 0.044;
  pupil.scale.set(1, 1, 0.4);
  normalEye.add(sclera, iris, pupil);
  group.add(normalEye);

  // Scary hollow-socket glowing pinpoint pupil (FNAF 1 "silver eyes")
  const scaryPinpoint = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xf4fbff })
  );
  scaryPinpoint.position.z = 0.046;
  scaryPinpoint.visible = false;
  group.add(scaryPinpoint);

  // Heavy mechanical eyelid
  const eyelid = new THREE.Mesh(
    new THREE.SphereGeometry(0.058, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    matFur(0x2a2420, textures?.furBump, 0.85)
  );
  eyelid.rotation.x = -0.55;
  group.add(eyelid);

  return { group, normalEye, scaryPinpoint, eyelid };
}

function addTeethRow(parent, count, width, y, z, radius = 0.016, height = 0.032, color = 0xdad2b2, pointy = false) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.08 });
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    const geo = pointy
      ? new THREE.ConeGeometry(radius, height * 1.25, 6)
      : new THREE.BoxGeometry(radius * 1.75, height, radius * 1.4);
    const tooth = new THREE.Mesh(geo, mat);
    tooth.position.set(t * width * 0.5, y, z - Math.abs(t) * 0.024);
    if (pointy && y < 0) tooth.rotation.x = Math.PI;
    parent.add(tooth);
  }
}

export function createAnimatronicRig(type, textures) {
  const root = new THREE.Group();
  root.name = `animatronic_${type}`;

  const palettes = {
    freddy: { main: 0x5c371d, accent: 0x875631, iris: 0x2f87d8, hat: true, bow: 0x0f0f12 },
    golden: { main: 0xa68926, accent: 0xc2a53e, iris: 0xffffff, hat: true, bow: 0x101015 },
    bonnie: { main: 0x3b3878, accent: 0x5b58a3, iris: 0xb82442, hat: false, bow: 0x991622 },
    chica:  { main: 0xb5951d, accent: 0xcfa92c, iris: 0xc22b8e, hat: false, bow: null },
    foxy:   { main: 0x7d231d, accent: 0x9e4b38, iris: 0xd4a422, hat: false, bow: null },
    endo:   { main: 0x3a3f47, accent: 0x565d68, iris: 0xd0e4ff, hat: false, bow: null },
  };
  const pal = palettes[type];
  const isEndo = type === 'endo';
  const furMat = isEndo ? matMetal(pal.main, 0.35, 0.85) : matFur(pal.main, textures.furBump, 0.88);
  const accentMat = isEndo ? matMetal(pal.accent, 0.3, 0.88) : matFur(pal.accent, textures.furBump, 0.84);
  const endoMat = matMetal(0x23272e, 0.32, 0.88);
  const darkInnerMat = new THREE.MeshBasicMaterial({ color: 0x050507 });

  // Hips / Pelvis
  const hips = new THREE.Group();
  hips.position.y = 1.02;
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.21, 0.22, 12),
    type === 'foxy' ? matFur(0x3a2a20, textures.furBump, 0.92) : furMat
  );
  pelvisMesh.scale.set(1.15, 1, 0.82);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  // Exposed metal waist rod + wires
  const waistRod = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.22, 10), endoMat);
  waistRod.position.y = 0.14;
  hips.add(waistRod);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.20;
  hips.add(torso);

  if (type === 'foxy' || isEndo) {
    // Exposed metallic endoskeleton ribcage
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.56, 10), endoMat);
    spine.position.y = 0.26;
    torso.add(spine);
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.18 - r * 0.015, 0.018, 6, 14, Math.PI * 1.4), endoMat);
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = -Math.PI * 0.2;
      rib.position.y = 0.14 + r * 0.105;
      torso.add(rib);
    }
  }

  if (!isEndo) {
    const chestGeo = new THREE.CylinderGeometry(0.29, 0.26, 0.56, 14);
    const chest = new THREE.Mesh(chestGeo, furMat);
    chest.position.y = 0.27;
    chest.scale.set(1.18, 1, 0.82);
    chest.castShadow = true;
    chest.receiveShadow = true;
    if (type === 'foxy') {
      // Torn narrower ragged chest shell so ribs peek out!
      chest.scale.set(0.95, 0.85, 0.72);
      chest.position.y = 0.31;
    }
    torso.add(chest);

    // Belly plate or Chica's Bib
    if (type === 'chica') {
      const bib = new THREE.Mesh(
        new THREE.CylinderGeometry(0.285, 0.27, 0.34, 12, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
        new THREE.MeshStandardMaterial({ map: textures.chicaBib, roughness: 0.7 })
      );
      bib.position.set(0, 0.36, 0.02);
      bib.scale.set(1.16, 1, 0.84);
      torso.add(bib);
    } else {
      const belly = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 14, 12),
        accentMat
      );
      belly.position.set(0, 0.24, 0.11);
      belly.scale.set(1.0, 1.08, 0.65);
      torso.add(belly);
    }

    // Bowtie (Freddy, Golden, Bonnie)
    if (pal.bow !== null) {
      const bowGroup = new THREE.Group();
      bowGroup.position.set(0, 0.52, 0.23);
      const bowMat = new THREE.MeshStandardMaterial({ color: pal.bow, roughness: 0.45 });
      const b1 = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 4), bowMat);
      b1.rotation.z = -Math.PI / 2; b1.position.x = -0.055;
      const b2 = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 4), bowMat);
      b2.rotation.z = Math.PI / 2; b2.position.x = 0.055;
      const bc = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), bowMat);
      bowGroup.add(b1, b2, bc);
      torso.add(bowGroup);
    }
  }

  // Exposed mechanical neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.17, 10), endoMat);
  neck.position.y = 0.61;
  torso.add(neck);

  // ================= HEAD GROUP =================
  const head = new THREE.Group();
  head.position.y = 0.73;
  torso.add(head);

  // Inner dark skull & endoskeleton head core (visible through jaw!)
  const endoSkull = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), endoMat);
  endoSkull.position.y = 0.12;
  head.add(endoSkull);
  const mouthVoid = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.14, 0.22), darkInnerMat);
  mouthVoid.position.set(0, 0.06, 0.07);
  head.add(mouthVoid);
  // Inner endo teeth
  addTeethRow(head, 5, 0.16, 0.09, 0.17, 0.011, 0.022, 0x8b929e, false);

  // Outer Skull
  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 18, 16),
    furMat
  );
  cranium.position.set(0, 0.16, -0.01);
  cranium.scale.set(1.06, 0.96, 1.0);
  cranium.castShadow = true;
  head.add(cranium);

  // Cheek jowls for wide creepy animatronic silhouette
  if (!isEndo) {
    const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), furMat);
    cheekL.position.set(-0.14, 0.08, 0.07);
    const cheekR = cheekL.clone();
    cheekR.position.x = 0.14;
    head.add(cheekL, cheekR);
  }

  // Snout / Beak
  if (type === 'chica') {
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xd66b15, roughness: 0.4 });
    const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.20, 8), beakMat);
    upperBeak.rotation.x = Math.PI / 2;
    upperBeak.scale.set(1.15, 1, 0.55);
    upperBeak.position.set(0, 0.10, 0.22);
    head.add(upperBeak);
  } else if (!isEndo) {
    const muzzle = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 14, 12),
      type === 'foxy' ? accentMat : accentMat
    );
    muzzle.position.set(0, 0.095, 0.18);
    muzzle.scale.set(1.22, 0.72, type === 'foxy' ? 1.25 : 0.95);
    head.add(muzzle);

    // Nose
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.2, metalness: 0.2 })
    );
    nose.position.set(0, 0.14, type === 'foxy' ? 0.32 : 0.28);
    nose.scale.set(1.25, 0.78, 0.8);
    head.add(nose);

    // Upper teeth
    if (type === 'foxy') {
      addTeethRow(head, 6, 0.18, 0.045, 0.26, 0.013, 0.036, 0xd8cfa8, true);
    } else if (type === 'freddy' || type === 'golden') {
      addTeethRow(head, 4, 0.14, 0.048, 0.25, 0.013, 0.022, 0xd4ccb0, false);
    }
  }

  // Articulated Lower Jaw
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.03, 0.04);
  head.add(jaw);

  if (type === 'chica') {
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xc95e10, roughness: 0.45 });
    const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.18, 8), beakMat);
    lowerBeak.rotation.x = Math.PI / 2;
    lowerBeak.scale.set(1.05, 1, 0.45);
    lowerBeak.position.set(0, -0.02, 0.15);
    jaw.add(lowerBeak);
    addTeethRow(jaw, 6, 0.13, 0.015, 0.11, 0.01, 0.024, 0x8f96a3, false);
  } else {
    const jawMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.075, 0.22),
      isEndo ? endoMat : furMat
    );
    jawMesh.position.set(0, -0.025, 0.11);
    jaw.add(jawMesh);
    const chin = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      isEndo ? endoMat : accentMat
    );
    chin.position.set(0, -0.025, 0.19);
    chin.scale.set(1.1, 0.55, 0.85);
    jaw.add(chin);
    addTeethRow(
      jaw,
      type === 'foxy' ? 6 : 6,
      0.17,
      0.024,
      0.21,
      0.013,
      type === 'foxy' ? 0.035 : 0.028,
      0xd8d0b4,
      type === 'foxy'
    );
    // Foxy's iconic gold tooth
    if (type === 'foxy') {
      const goldTooth = new THREE.Mesh(
        new THREE.ConeGeometry(0.014, 0.04, 6),
        new THREE.MeshStandardMaterial({ color: 0xe6b832, metalness: 0.85, roughness: 0.2 })
      );
      goldTooth.position.set(0.06, 0.024, 0.19);
      jaw.add(goldTooth);
    }
  }

  // Eyes (Left & Right)
  const leftEye = createEyeAssembly(pal.iris, textures);
  leftEye.group.position.set(-0.088, 0.185, 0.165);
  const rightEye = createEyeAssembly(pal.iris, textures);
  rightEye.group.position.set(0.088, 0.185, 0.165);
  head.add(leftEye.group, rightEye.group);

  // Eyebrows (Bonnie famously has NO eyebrows!)
  let browL = null, browR = null;
  if (type !== 'bonnie' && !isEndo) {
    const browMat = new THREE.MeshStandardMaterial({ color: 0x161416, roughness: 0.7 });
    browL = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.024, 0.03), browMat);
    browL.position.set(-0.088, 0.255, 0.19);
    browL.rotation.z = -0.14;
    browR = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.024, 0.03), browMat);
    browR.position.set(0.088, 0.255, 0.19);
    browR.rotation.z = 0.14;
    head.add(browL, browR);
  }

  // Foxy hinged Eyepatch over right eye
  let eyepatch = null;
  if (type === 'foxy') {
    eyepatch = new THREE.Group();
    eyepatch.position.set(0.088, 0.23, 0.21);
    const patchDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.014, 12),
      new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.7 })
    );
    patchDisc.rotation.x = Math.PI / 2;
    patchDisc.position.set(0, -0.045, 0.01);
    eyepatch.add(patchDisc);
    head.add(eyepatch);
  }

  // Top hat (Freddy / Golden)
  if (pal.hat) {
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x0f0f13, roughness: 0.45 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 16), hatMat);
    brim.position.set(0, 0.37, 0);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.18, 16), hatMat);
    crown.position.set(0, 0.46, 0);
    if (type === 'golden') {
      brim.rotation.z = 0.12;
      crown.rotation.z = 0.12;
    }
    head.add(brim, crown);
  }

  // Ears
  const ears = [];
  if (type === 'freddy' || type === 'golden') {
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.03, 12), furMat);
      ear.rotation.x = Math.PI / 2;
      ear.position.set(side * 0.22, 0.33, 0);
      head.add(ear);
      ears.push(ear);
    }
  } else if (type === 'bonnie') {
    for (const side of [-1, 1]) {
      const earBase = new THREE.Group();
      earBase.position.set(side * 0.11, 0.36, 0);
      const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.20, 0.045), furMat);
      seg1.position.y = 0.10;
      earBase.add(seg1);
      const earTip = new THREE.Group();
      earTip.position.y = 0.21;
      const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.19, 0.04), furMat);
      seg2.position.y = 0.095;
      earTip.add(seg2);
      earTip.rotation.x = 0.25;
      earBase.add(earTip);
      head.add(earBase);
      ears.push({ earBase, earTip });
    }
  } else if (type === 'foxy') {
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 6), furMat);
      ear.position.set(side * 0.17, 0.36, -0.02);
      ear.rotation.z = -side * 0.35;
      head.add(ear);
      ears.push(ear);
    }
  } else if (type === 'chica') {
    // Head feather tuft
    for (let i = -1; i <= 1; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), furMat);
      tuft.position.set(i * 0.035, 0.39, 0);
      tuft.rotation.z = -i * 0.25;
      head.add(tuft);
    }
  }

  // ================= ARMS =================
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.36, 0.49, 0);
    torso.add(shoulder);

    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), endoMat);
    shoulder.add(joint);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.08, 0.31, 10), isEndo ? endoMat : furMat);
    upper.position.y = -0.17;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.34;
    shoulder.add(elbow);

    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), endoMat);
    elbow.add(elbowBall);

    const isFoxyBare = type === 'foxy' && side === 1;
    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.072, 0.30, 10),
      (isEndo || isFoxyBare) ? endoMat : furMat
    );
    forearm.position.y = -0.16;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Group();
    hand.position.y = -0.33;
    elbow.add(hand);

    if (type === 'foxy' && side === 1) {
      // Curved lethal steel pirate hook
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.07, 10), endoMat);
      hand.add(cuff);
      const hook = new THREE.Mesh(
        new THREE.TorusGeometry(0.085, 0.016, 8, 16, Math.PI * 1.35),
        matMetal(0xb5bcc7, 0.18, 0.95)
      );
      hook.position.set(0, -0.09, 0.04);
      hook.rotation.y = Math.PI / 2;
      hook.rotation.z = -Math.PI * 0.3;
      hand.add(hook);
    } else {
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.07), isEndo ? endoMat : furMat);
      palm.position.y = -0.04;
      hand.add(palm);
      for (let f = -1; f <= 1; f++) {
        const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.013, 0.08, 6), isEndo ? endoMat : furMat);
        finger.position.set(f * 0.032, -0.11, 0.015);
        hand.add(finger);
      }
    }

    return { shoulder, elbow, hand };
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Iconic Props
  let prop = null;
  if (type === 'freddy') {
    const mic = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.20, 8), matMetal(0x16171a));
    const headBall = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), matMetal(0x9ca3af, 0.3, 0.9));
    headBall.position.y = 0.11;
    mic.add(handle, headBall);
    mic.position.set(0, -0.08, 0.08);
    mic.rotation.x = Math.PI / 2.2;
    rightArm.hand.add(mic);
    prop = mic;
  } else if (type === 'bonnie') {
    const guitar = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xa81622, roughness: 0.3, metalness: 0.2 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.06), bodyMat);
    const neckG = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.04), new THREE.MeshStandardMaterial({ color: 0x1b191b }));
    neckG.position.y = 0.40;
    guitar.add(body, neckG);
    guitar.position.set(0.04, -0.05, 0.14);
    guitar.rotation.set(0.3, 0.2, 0.75);
    leftArm.hand.add(guitar);
    prop = guitar;
  } else if (type === 'chica') {
    // Carl the Cupcake on a plate
    const plate = new THREE.Group();
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.02, 14), matMetal(0x9aa2ad, 0.25, 0.8));
    const wrapper = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.09, 12), new THREE.MeshStandardMaterial({ color: 0x8b6240 }));
    wrapper.position.y = 0.05;
    const frosting = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd9488b, roughness: 0.5 }));
    frosting.position.y = 0.10;
    frosting.scale.y = 0.75;
    const cEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), new THREE.MeshStandardMaterial({ color: 0xf4f4f4 }));
    cEyeL.position.set(-0.035, 0.12, 0.075);
    const cEyeR = cEyeL.clone(); cEyeR.position.x = 0.035;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.09, 8), new THREE.MeshStandardMaterial({ color: 0xede6d5 }));
    candle.position.y = 0.19;
    plate.add(tray, wrapper, frosting, cEyeL, cEyeR, candle);
    plate.position.set(0, -0.04, 0.14);
    rightArm.hand.add(plate);
    prop = plate;
  }

  // ================= LEGS =================
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.16, -0.04, 0);
    hips.add(hip);

    const isFoxyBare = type === 'foxy';
    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.092, 0.44, 10),
      (isEndo || (isFoxyBare && side === -1)) ? endoMat : furMat
    );
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.46;
    hip.add(knee);

    const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), endoMat);
    knee.add(kneeBall);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.088, 0.42, 10),
      (isEndo || isFoxyBare) ? endoMat : furMat
    );
    shin.position.y = -0.22;
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.09, 0.29),
      (isEndo || isFoxyBare) ? endoMat : furMat
    );
    foot.position.set(0, -0.45, 0.05);
    foot.castShadow = true;
    knee.add(foot);

    return { hip, knee, foot };
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Utility to toggle uncanny silver/black-socket eyes
  function setScaryEyes(scary) {
    leftEye.normalEye.visible = !scary;
    leftEye.scaryPinpoint.visible = scary;
    rightEye.normalEye.visible = !scary;
    rightEye.scaryPinpoint.visible = scary;
  }

  // Initial Golden Freddy slumped pose
  if (type === 'golden') {
    setScaryEyes(true);
    hips.position.y = 0.22;
    hips.rotation.x = -0.25;
    torso.rotation.x = 0.25;
    torso.rotation.z = -0.14;
    head.rotation.z = 0.34;
    head.rotation.x = 0.28;
    jaw.rotation.x = 0.35;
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
  };
}
