import * as THREE from 'three';
import {
  WALL_HEIGHT,
  WALL_THICKNESS,
  WALL_SEGMENTS,
  FLOOR_ZONES,
  CAMERAS,
} from '../config/mapData.js';
import { createAnimatronicRig } from '../entities/AnimatronicModels.js';

export function buildWorld(scene, textures) {
  const interactables = [];
  const wallMeshes = [];
  const animatedProps = {
    fanBlades: null,
    fanHead: null,
    leftDoorMesh: null,
    rightDoorMesh: null,
    leftButtonMats: { door: [], light: [] },
    rightButtonMats: { door: [], light: [] },
    leftHallLight: null,
    rightHallLight: null,
    officeBulb: null,
    officeLight: null,
    stageSpots: [],
    stageCones: [],
    pirateCurtainL: null,
    pirateCurtainR: null,
    pirateSignMesh: null,
    cam2bPosterMesh: null,
    spareHeads: [],
    endoRig: null,
    goldenFreddyRig: null,
    kitchenPots: [],
    balloons: [],
    cupcakeDesk: null,
    cameraMounts: [],
    tapes: [],
    breakerLever: null,
    breakerLedMat: null,
  };

  const wallMats = {
    hall: new THREE.MeshStandardMaterial({ map: textures.hallWall, roughness: 0.82 }),
    office: new THREE.MeshStandardMaterial({ map: textures.officeWall, roughness: 0.85 }),
    tile: new THREE.MeshStandardMaterial({ map: textures.tileWall, roughness: 0.55 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.9 }),
  };

  // 1. Floors & Ceilings
  for (const z of FLOOR_ZONES) {
    const w = z.x2 - z.x1;
    const d = z.z2 - z.z1;
    const cx = (z.x1 + z.x2) / 2;
    const cz = (z.z1 + z.z2) / 2;

    const fTex = textures.floor.clone();
    fTex.needsUpdate = true;
    fTex.repeat.set(w / 2.4, d / 2.4);
    const fMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ map: fTex, roughness: 0.36, metalness: 0.16 })
    );
    fMesh.rotation.x = -Math.PI / 2;
    fMesh.position.set(cx, 0, cz);
    fMesh.receiveShadow = true;
    scene.add(fMesh);

    const cTex = textures.ceiling.clone();
    cTex.needsUpdate = true;
    cTex.repeat.set(w / 2.5, d / 2.5);
    const cMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ map: cTex, roughness: 0.92 })
    );
    cMesh.rotation.x = Math.PI / 2;
    cMesh.position.set(cx, z.h, cz);
    scene.add(cMesh);
  }

  // 2. Walls
  for (const seg of WALL_SEGMENTS) {
    const yMin = seg.yMin ?? 0;
    const yMax = seg.yMax ?? WALL_HEIGHT;
    const h = yMax - yMin;
    const dx = Math.abs(seg.x2 - seg.x1);
    const dz = Math.abs(seg.z2 - seg.z1);
    const isHoriz = dx >= dz;
    const len = isHoriz ? dx : dz;
    const sx = isHoriz ? len : (seg.thickness || WALL_THICKNESS);
    const sz = isHoriz ? (seg.thickness || WALL_THICKNESS) : len;

    const baseMat = wallMats[seg.style || 'hall'];
    let mat = baseMat;
    if (baseMat.map) {
      const tex = baseMat.map.clone();
      tex.needsUpdate = true;
      tex.repeat.set(Math.max(1, len / 2.8), h / WALL_HEIGHT);
      mat = new THREE.MeshStandardMaterial({ map: tex, roughness: baseMat.roughness });
    }
    const wall = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), mat);
    wall.position.set((seg.x1 + seg.x2) / 2, yMin + h / 2, (seg.z1 + seg.z2) / 2);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);
    wallMeshes.push(wall);
  }

  // ================= SECURITY OFFICE DETAILS =================
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9ab8c8,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    metalness: 0.1,
  });
  for (const xPos of [-2.4, 2.4]) {
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.28, 1.08), glassMat);
    glass.position.set(xPos, 1.60, 11.15);
    scene.add(glass);

    const sill = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.06, 1.12),
      new THREE.MeshStandardMaterial({ color: 0x1e2024, metalness: 0.75, roughness: 0.4 })
    );
    sill.position.set(xPos, 0.96, 11.15);
    scene.add(sill);
  }

  // Heavy Sliding Steel Blast Doors
  const doorGeo = new THREE.BoxGeometry(0.14, 2.42, 1.42);
  const doorMat = new THREE.MeshStandardMaterial({
    map: textures.blastDoor,
    roughness: 0.42,
    metalness: 0.78,
  });
  const leftDoor = new THREE.Mesh(doorGeo, doorMat);
  leftDoor.position.set(-2.4, 3.62, 9.6);
  leftDoor.castShadow = true;
  scene.add(leftDoor);
  animatedProps.leftDoorMesh = leftDoor;

  const rightDoor = new THREE.Mesh(doorGeo, doorMat.clone());
  rightDoor.position.set(2.4, 3.62, 9.6);
  rightDoor.castShadow = true;
  scene.add(rightDoor);
  animatedProps.rightDoorMesh = rightDoor;

  function createButtonPanel(side, xPos, facingSign) {
    const panelGroup = new THREE.Group();
    panelGroup.position.set(xPos, 1.32, 8.62);

    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.48, 0.26),
      new THREE.MeshStandardMaterial({ color: 0x1c1e22, metalness: 0.75, roughness: 0.4 })
    );
    panelGroup.add(backing);

    const doorBtnMat = new THREE.MeshStandardMaterial({
      color: 0xc22222,
      emissive: 0x850f0f,
      emissiveIntensity: 1.1,
      roughness: 0.25,
    });
    const doorBtn = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.14), doorBtnMat);
    doorBtn.position.set(facingSign * 0.032, 0.105, 0);
    panelGroup.add(doorBtn);

    const lightBtnMat = new THREE.MeshStandardMaterial({
      color: 0xd4d8e0,
      emissive: 0x3b424d,
      emissiveIntensity: 0.5,
      roughness: 0.25,
    });
    const lightBtn = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.14), lightBtnMat);
    lightBtn.position.set(facingSign * 0.032, -0.105, 0);
    panelGroup.add(lightBtn);

    scene.add(panelGroup);

    const list = side === 'left' ? animatedProps.leftButtonMats : animatedProps.rightButtonMats;
    list.door.push(doorBtnMat);
    list.light.push(lightBtnMat);

    interactables.push({
      mesh: doorBtn,
      type: 'door',
      side,
      labelRu: side === 'left' ? 'Левая дверь [Q]' : 'Правая дверь [R]',
      labelEn: side === 'left' ? 'Left Door [Q]' : 'Right Door [R]',
    });
    interactables.push({
      mesh: lightBtn,
      type: 'hallLight',
      side,
      labelRu: side === 'left' ? 'Свет слева [Z]' : 'Свет справа [X]',
      labelEn: side === 'left' ? 'Left Light [Z]' : 'Right Light [X]',
    });
  }

  createButtonPanel('left', -2.27, 1);
  createButtonPanel('left', -2.53, -1);
  createButtonPanel('right', 2.27, -1);
  createButtonPanel('right', 2.53, 1);

  // Office Desk & Props
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x342822, roughness: 0.72 });
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.09, 0.88), deskMat);
  deskTop.position.set(0, 0.78, 8.58);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  scene.add(deskTop);
  for (const lx of [-1.32, 1.32]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 0.76), new THREE.MeshStandardMaterial({ color: 0x1c1e24 }));
    leg.position.set(lx, 0.39, 8.58);
    scene.add(leg);
  }

  // Fazbear Soda Cup & Crumpled Paper Balls
  const sodaCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.04, 0.14, 10),
    new THREE.MeshStandardMaterial({ color: 0xb52432, roughness: 0.5 })
  );
  sodaCup.position.set(-0.24, 0.89, 8.75);
  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.005, 0.08, 6),
    new THREE.MeshStandardMaterial({ color: 0xf0ece1 })
  );
  straw.position.set(-0.23, 0.98, 8.75);
  straw.rotation.z = 0.18;
  scene.add(sodaCup, straw);

  const paperMat = new THREE.MeshStandardMaterial({ color: 0xc8c2b4, roughness: 0.9 });
  for (const [px, pz] of [[-0.95, 8.85], [0.48, 8.78], [-1.75, 9.2], [1.65, 11.4]]) {
    const ball = new THREE.Mesh(new THREE.DodecahedronGeometry(0.036, 0), paperMat);
    ball.position.set(px, px > -1.3 && px < 1.3 ? 0.85 : 0.036, pz);
    scene.add(ball);
  }

  // Oscillating Office Desk Fan
  const fanGroup = new THREE.Group();
  fanGroup.position.set(-0.62, 0.83, 8.52);
  const fanBase = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.05, 14), new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: 0.65 }));
  const fanStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 8), new THREE.MeshStandardMaterial({ color: 0x1e2024 }));
  fanStem.position.y = 0.12;
  const fanHead = new THREE.Group();
  fanHead.position.y = 0.26;
  const fanCage = new THREE.Mesh(
    new THREE.TorusGeometry(0.175, 0.011, 8, 22),
    new THREE.MeshStandardMaterial({ color: 0x2c3038, metalness: 0.75 })
  );
  const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 10), new THREE.MeshStandardMaterial({ color: 0x18181c }));
  fanHub.rotation.x = Math.PI / 2;
  const fanBlades = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.15, 0.008),
      new THREE.MeshStandardMaterial({ color: 0x454c57, metalness: 0.65, roughness: 0.28 })
    );
    blade.position.y = 0.075;
    blade.rotation.y = 0.35;
    const holder = new THREE.Group();
    holder.rotation.z = (i * Math.PI) / 2;
    holder.add(blade);
    fanBlades.add(holder);
  }
  fanHead.add(fanCage, fanHub, fanBlades);
  fanGroup.add(fanBase, fanStem, fanHead);
  scene.add(fanGroup);
  animatedProps.fanBlades = fanBlades;
  animatedProps.fanHead = fanHead;

  // Stacked CRT Security Monitors
  const crtMat = new THREE.MeshStandardMaterial({ color: 0x282a30, roughness: 0.6 });
  const crtScreenMat = new THREE.MeshStandardMaterial({
    color: 0x13241f,
    emissive: 0x1b4539,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  for (const [mx, my, mz, ry] of [[0.78, 0.99, 8.46, -0.25], [1.14, 0.95, 8.58, -0.45], [0.85, 1.32, 8.45, -0.18]]) {
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.30, 0.32), crtMat);
    mon.position.set(mx, my, mz);
    mon.rotation.y = ry;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.22), crtScreenMat);
    scr.position.set(0, 0, 0.162);
    mon.add(scr);
    scene.add(mon);
  }

  // Office "CELEBRATE!" Poster + Nose Honk Hitbox
  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 1.12),
    new THREE.MeshStandardMaterial({ map: textures.celebratePoster, roughness: 0.65 })
  );
  poster.position.set(-0.1, 1.72, 8.13);
  scene.add(poster);

  const noseHitbox = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 8, 8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0 })
  );
  noseHitbox.position.set(-0.1, 1.64, 8.15);
  scene.add(noseHitbox);
  interactables.push({
    mesh: noseHitbox,
    type: 'noseHonk',
    labelRu: 'Нажать на нос Фредди',
    labelEn: "Honk Freddy's Nose",
  });

  // Desk Cupcake Carl
  const deskCupcake = new THREE.Group();
  deskCupcake.position.set(0.22, 0.83, 8.55);
  const cWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.048, 0.07, 10), new THREE.MeshStandardMaterial({ color: 0x875f3c }));
  cWrap.position.y = 0.035;
  const cFrost = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd14488 }));
  cFrost.position.y = 0.075;
  cFrost.scale.y = 0.72;
  const cEye1 = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  cEye1.position.set(-0.025, 0.09, 0.055);
  const cEye2 = cEye1.clone(); cEye2.position.x = 0.025;
  const cCandle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), new THREE.MeshStandardMaterial({ color: 0xede6d5 }));
  cCandle.position.y = 0.14;
  deskCupcake.add(cWrap, cFrost, cEye1, cEye2, cCandle);
  scene.add(deskCupcake);
  animatedProps.cupcakeDesk = deskCupcake;
  interactables.push({
    mesh: cFrost,
    type: 'cupcake',
    labelRu: 'Кексик Карл',
    labelEn: 'Carl the Cupcake',
  });

  // Office Ceiling Lamp
  const officeBulb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.08, 12),
    new THREE.MeshStandardMaterial({ color: 0xd8c89c, emissive: 0xffd28a, emissiveIntensity: 1.0 })
  );
  officeBulb.position.set(0, WALL_HEIGHT - 0.06, 10.1);
  scene.add(officeBulb);
  animatedProps.officeBulb = officeBulb;

  const officeLight = new THREE.PointLight(0xffcf87, 2.0, 9.0, 1.55);
  officeLight.position.set(0, WALL_HEIGHT - 0.25, 10.1);
  officeLight.castShadow = true;
  officeLight.shadow.mapSize.set(512, 512);
  scene.add(officeLight);
  animatedProps.officeLight = officeLight;

  // Hall Lights
  const leftHallLight = new THREE.PointLight(0xd9e8ff, 0, 7.8, 1.45);
  leftHallLight.position.set(-3.45, 2.45, 10.35);
  scene.add(leftHallLight);
  animatedProps.leftHallLight = leftHallLight;

  const rightHallLight = new THREE.PointLight(0xd9e8ff, 0, 7.8, 1.45);
  rightHallLight.position.set(3.45, 2.45, 10.35);
  scene.add(rightHallLight);
  animatedProps.rightHallLight = rightHallLight;

  // ================= WEST & EAST HALL PROPS =================
  const cam2bPosterMat = new THREE.MeshStandardMaterial({ map: textures.celebratePoster, roughness: 0.6 });
  const cam2bPoster = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.22), cam2bPosterMat);
  cam2bPoster.position.set(-5.06, 1.65, 10.5);
  cam2bPoster.rotation.y = Math.PI / 2;
  scene.add(cam2bPoster);
  animatedProps.cam2bPosterMesh = cam2bPoster;

  const rulesPoster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 1.15),
    new THREE.MeshStandardMaterial({ map: textures.rulesPoster, roughness: 0.7 })
  );
  rulesPoster.position.set(5.06, 1.68, 9.8);
  rulesPoster.rotation.y = -Math.PI / 2;
  scene.add(rulesPoster);
  interactables.push({
    mesh: rulesPoster,
    type: 'lorePoster',
    loreKey: 'rules',
    labelRu: 'Прочитать правила пиццерии',
    labelEn: 'Read Safety Rules',
  });

  const newsPoster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 1.15),
    new THREE.MeshStandardMaterial({ map: textures.newspaperPoster, roughness: 0.7 })
  );
  newsPoster.position.set(5.06, 1.68, 5.4);
  newsPoster.rotation.y = -Math.PI / 2;
  scene.add(newsPoster);
  interactables.push({
    mesh: newsPoster,
    type: 'lorePoster',
    loreKey: 'newspaper',
    labelRu: 'Осмотреть газетную вырезку',
    labelEn: 'Inspect Newspaper Clipping',
  });

  // Dim eerie wall sconces
  for (const [hx, hz, col] of [
    [-3.8, 2.2, 0x3b2416],
    [3.8, 2.2, 0x3b2416],
    [0, -6.8, 0x262d48],
    [-10.2, -6.3, 0x45225c],
    [-10.2, -11.5, 0x4a1d1d],
    [10.2, -11.0, 0x22382c],
    [10.2, -5.0, 0x4a2a14],
  ]) {
    const l = new THREE.PointLight(col, 0.72, 10.0, 1.65);
    l.position.set(hx, 2.7, hz);
    scene.add(l);
  }

  // ================= SHOW STAGE (CAM 1A) =================
  const stageDeck = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 0.48, 4.0),
    new THREE.MeshStandardMaterial({ color: 0x3d2215, roughness: 0.78 })
  );
  stageDeck.position.set(0, 0.24, -14.15);
  stageDeck.receiveShadow = true;
  scene.add(stageDeck);

  for (const [sz, sy] of [[-11.95, 0.15], [-11.55, 0.07]]) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(8.0, sy * 2, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x331b10, roughness: 0.85 })
    );
    step.position.set(0, sy, sz);
    step.receiveShadow = true;
    scene.add(step);
  }

  // Glowing Neon Marquee Sign on Show Stage Back Wall!
  const neonSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 0.95),
    new THREE.MeshStandardMaterial({
      map: textures.neonStage,
      emissiveMap: textures.neonStage,
      emissive: 0xffffff,
      emissiveIntensity: 1.25,
      roughness: 0.3,
    })
  );
  neonSign.position.set(0, 3.05, -16.05);
  scene.add(neonSign);

  const stageCurtainMat = new THREE.MeshStandardMaterial({ map: textures.stageCurtain, roughness: 0.9 });
  for (const cx of [-4.0, 4.0]) {
    const cur = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.3, 0.35), stageCurtainMat);
    cur.position.set(cx, 2.1, -12.2);
    scene.add(cur);
  }
  const valence = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.65, 0.35), stageCurtainMat);
  valence.position.set(0, 3.45, -12.2);
  scene.add(valence);

  // Stage Spotlights + Volumetric Light Cones!
  for (const [sx, col] of [[-2.1, 0x6b78ff], [0, 0xffd085], [2.1, 0xffe066]]) {
    const spot = new THREE.SpotLight(col, 2.8, 10.5, Math.PI / 5, 0.55, 1.25);
    spot.position.set(sx, 3.55, -11.4);
    spot.target.position.set(sx, 0.8, -14.1);
    scene.add(spot, spot.target);
    animatedProps.stageSpots.push(spot);

    const coneMat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.055,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.8, 16, 1, true), coneMat);
    cone.position.set(sx, 2.15, -12.75);
    cone.rotation.x = 0.62;
    scene.add(cone);
    animatedProps.stageCones.push(coneMat);
  }

  // ================= DINING AREA (CAM 1B) & ARCADE MACHINES =================
  const tableClothMat = new THREE.MeshStandardMaterial({ map: textures.tablecloth, roughness: 0.75 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x2b1d15, roughness: 0.85 });
  const hatColors = [0xd9385a, 0x2d8fd5, 0xe0b228, 0x45b858];

  for (const [tx, tz] of [[-2.35, -8.55], [2.35, -8.55], [-2.35, -4.75], [2.35, -4.75]]) {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0, tz);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 2.05), tableClothMat);
    top.position.y = 0.76;
    top.castShadow = true;
    top.receiveShadow = true;
    tGroup.add(top);

    for (const lz of [-0.8, 0.8]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.76, 0.14), woodMat);
      leg.position.set(0, 0.38, lz);
      tGroup.add(leg);
    }
    // Party hats & pizza boxes
    for (let i = 0; i < 4; i++) {
      const hat = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.22, 10),
        new THREE.MeshStandardMaterial({ color: hatColors[(i + (tx > 0 ? 1 : 0)) % 4], roughness: 0.6 })
      );
      hat.position.set((i % 2 === 0 ? -0.35 : 0.35), 0.91, i < 2 ? -0.52 : 0.52);
      tGroup.add(hat);
    }
    const pBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.05, 0.38),
      new THREE.MeshStandardMaterial({ map: textures.pizzaBox, roughness: 0.8 })
    );
    pBox.position.set(0.05, 0.825, 0.05);
    pBox.rotation.y = tx > 0 ? 0.2 : -0.3;
    tGroup.add(pBox);

    // Floating birthday balloon anchored to table corner
    const bGroup = new THREE.Group();
    bGroup.position.set(tx > 0 ? -0.58 : 0.58, 1.85, -0.8);
    const bMat = new THREE.MeshStandardMaterial({ color: hatColors[tx > 0 ? 0 : 2], roughness: 0.25 });
    const bal = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), bMat);
    bal.scale.y = 1.18;
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.05, 4), paperMat);
    str.position.y = -0.55;
    bGroup.add(bal, str);
    tGroup.add(bGroup);
    animatedProps.balloons.push(bGroup);

    scene.add(tGroup);
  }

  // Retro Arcade Cabinets in Dining Corners (clear of all nav edges!)
  const cabBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e2238, roughness: 0.6 });
  const cabScreenMat = new THREE.MeshStandardMaterial({
    map: textures.arcadeScreen,
    emissiveMap: textures.arcadeScreen,
    emissive: 0xffffff,
    emissiveIntensity: 1.35,
  });
  for (const [ax, az, rot] of [[-6.85, -2.55, 0.65], [6.85, -2.55, -0.65]]) {
    const cab = new THREE.Group();
    cab.position.set(ax, 0, az);
    cab.rotation.y = rot;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.75, 0.72), cabBodyMat);
    base.position.y = 0.875;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.48), cabScreenMat);
    scr.position.set(0, 1.24, 0.365);
    scr.rotation.x = -0.2;
    cab.add(base, scr);
    scene.add(cab);
  }

  // ================= PIRATE COVE (CAM 1C) =================
  const pirateStage = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.36, 5.0),
    new THREE.MeshStandardMaterial({ color: 0x382016, roughness: 0.88 })
  );
  pirateStage.position.set(-10.55, 0.18, -6.2);
  scene.add(pirateStage);

  const pirateMat = new THREE.MeshStandardMaterial({ map: textures.pirateCurtain, roughness: 0.92 });
  const pirateCurtainL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.9, 2.65), pirateMat);
  pirateCurtainL.position.set(-8.9, 1.8, -7.55);
  const pirateCurtainR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.9, 2.65), pirateMat);
  pirateCurtainR.position.set(-8.9, 1.8, -4.85);
  scene.add(pirateCurtainL, pirateCurtainR);
  animatedProps.pirateCurtainL = pirateCurtainL;
  animatedProps.pirateCurtainR = pirateCurtainR;

  const signStand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.1, 8), woodMat);
  signStand.position.set(-8.2, 0.55, -4.6);
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.55, 0.82),
    new THREE.MeshStandardMaterial({ map: textures.pirateSignNormal, roughness: 0.7 })
  );
  signBoard.position.set(-8.2, 1.15, -4.6);
  signBoard.rotation.y = 0.38;
  scene.add(signStand, signBoard);
  animatedProps.pirateSignMesh = signBoard;

  // ================= BACKSTAGE / PARTS & SERVICE (CAM 5) + BREAKER =================
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.88, 2.8), new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.8 }));
  bench.position.set(-11.65, 0.44, -11.8);
  scene.add(bench);

  const endoRig = createAnimatronicRig('endo', textures);
  endoRig.root.position.set(-11.4, 0.48, -11.8);
  endoRig.root.rotation.y = Math.PI / 2;
  endoRig.setScaryEyes(true);
  endoRig.setEyelids(1.0);
  endoRig.leftLeg.hip.rotation.x = -1.3;
  endoRig.rightLeg.hip.rotation.x = -1.3;
  scene.add(endoRig.root);
  animatedProps.endoRig = endoRig;

  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 3.2), woodMat);
  shelf.position.set(-12.2, 1.55, -11.8);
  scene.add(shelf);
  const headColors = [0x5c371d, 0x3b3878, 0xb5951d];
  for (let i = 0; i < 3; i++) {
    const hGroup = new THREE.Group();
    hGroup.position.set(-12.15, 1.76, -12.8 + i * 1.0);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 14), new THREE.MeshStandardMaterial({ color: headColors[i], roughness: 0.8 }));
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), new THREE.MeshBasicMaterial({ color: 0x050505 }));
    e1.position.set(-0.07, 0.03, 0.16);
    const e2 = e1.clone(); e2.position.x = 0.07;
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    p1.position.set(-0.07, 0.03, 0.188);
    const p2 = p1.clone(); p2.position.x = 0.07;
    hGroup.add(skull, e1, e2, p1, p2);
    hGroup.rotation.y = Math.PI / 2;
    scene.add(hGroup);
    animatedProps.spareHeads.push(hGroup);
  }

  // Emergency Auxiliary Breaker Box in Backstage (Risk-reward +18% Power once per night!)
  const breakerBox = new THREE.Group();
  breakerBox.position.set(-10.2, 1.45, -14.04);
  const bBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.62, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x32363e, metalness: 0.7, roughness: 0.4 })
  );
  const bLedMat = new THREE.MeshStandardMaterial({ color: 0x32d452, emissive: 0x24c742, emissiveIntensity: 1.4 });
  const bLed = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), bLedMat);
  bLed.position.set(0.12, 0.18, 0.08);
  const bLever = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.24, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xc22222, roughness: 0.4 })
  );
  bLever.position.set(-0.08, 0, 0.09);
  breakerBox.add(bBody, bLed, bLever);
  scene.add(breakerBox);
  animatedProps.breakerLever = bLever;
  animatedProps.breakerLedMat = bLedMat;
  interactables.push({
    mesh: bBody,
    type: 'breaker',
    labelRu: 'Резервный генератор (+18% энергии)',
    labelEn: 'Auxiliary Breaker (+18% Power)',
  });

  // ================= RESTROOMS (CAM 7) =================
  const stallMat = new THREE.MeshStandardMaterial({ color: 0x353b42, roughness: 0.6 });
  for (const sz of [-13.2, -11.9, -9.6]) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.9, 0.08), stallMat);
    part.position.set(12.2, 0.95, sz);
    scene.add(part);
  }

  // ================= KITCHEN (CAM 6) =================
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x5c636e, metalness: 0.85, roughness: 0.35 });
  const kCounter1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.92, 5.0), steelMat);
  kCounter1.position.set(12.3, 0.46, -5.0);
  const kCounter2 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.92, 0.85), steelMat);
  kCounter2.position.set(9.7, 0.46, -7.15);
  scene.add(kCounter1, kCounter2);

  for (let i = 0; i < 4; i++) {
    const potGroup = new THREE.Group();
    potGroup.position.set(9.8 + i * 0.55, 2.8, -5.0);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.6, 6), steelMat);
    rod.position.y = -0.3;
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.12, 12), steelMat);
    pan.position.y = -0.64;
    potGroup.add(rod, pan);
    scene.add(potGroup);
    animatedProps.kitchenPots.push(potGroup);
  }

  // ================= SUPPLY CLOSET (CAM 3) =================
  const closetShelf = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.75, 3.2), woodMat);
  closetShelf.position.set(-8.3, 0.88, 4.9);
  scene.add(closetShelf);

  // ================= GOLDEN FREDDY RIG =================
  const goldenRig = createAnimatronicRig('golden', textures);
  goldenRig.root.position.set(-1.35, 0.0, 8.95);
  goldenRig.root.rotation.y = 0.55;
  goldenRig.root.visible = false;
  scene.add(goldenRig.root);
  animatedProps.goldenFreddyRig = goldenRig;

  // ================= CCTV CAMERA MOUNTS =================
  for (const cam of CAMERAS) {
    const camGroup = new THREE.Group();
    camGroup.position.set(cam.pos[0], cam.pos[1], cam.pos[2]);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.14, 0.26),
      new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.4, metalness: 0.6 })
    );
    const recLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 8, 8),
      new THREE.MeshBasicMaterial({ color: cam.audioOnly ? 0x555555 : 0xff2b2b })
    );
    recLed.position.set(0.06, 0.04, 0.14);
    camGroup.add(body, recLed);
    camGroup.lookAt(cam.lookAt[0], cam.lookAt[1], cam.lookAt[2]);
    scene.add(camGroup);
    animatedProps.cameraMounts.push({ group: camGroup, led: recLed, data: cam });
  }

  // ================= COLLECTIBLE CASSETTE TAPES =================
  const tapePositions = [
    { id: 'tape1', pos: [-11.4, 0.92, -12.8], titleRu: 'Кассета #1: Инцидент 1985', titleEn: 'Tape #1: 1985 Incident' },
    { id: 'tape2', pos: [-11.5, 0.42, -4.3],  titleRu: 'Кассета #2: Пиратская бухта', titleEn: 'Tape #2: Pirate Cove Log' },
    { id: 'tape3', pos: [12.1, 0.96, -3.2],   titleRu: 'Кассета #3: Запах из костюмов', titleEn: 'Tape #3: Suit Odor Report' },
  ];
  for (const tp of tapePositions) {
    const tGroup = new THREE.Group();
    tGroup.position.set(tp.pos[0], tp.pos[1], tp.pos[2]);
    const shell = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.04, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x1e1f24, emissive: 0x553608, emissiveIntensity: 0.8 })
    );
    const labelStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.044, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xd9a834, emissive: 0x8a640e, emissiveIntensity: 0.7 })
    );
    tGroup.add(shell, labelStrip);
    scene.add(tGroup);
    animatedProps.tapes.push({ group: tGroup, id: tp.id, collected: false });
    interactables.push({
      mesh: shell,
      type: 'tape',
      tapeId: tp.id,
      group: tGroup,
      labelRu: `Взять кассету (${tp.titleRu})`,
      labelEn: `Collect ${tp.titleEn}`,
    });
  }

  return { interactables, animatedProps, wallMeshes };
}
