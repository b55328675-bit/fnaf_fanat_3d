import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function addGrime(ctx, w, h, amount = 900, alpha = 0.08) {
  for (let i = 0; i < amount; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 1 + Math.random() * 6;
    ctx.fillStyle = Math.random() > 0.45 ? `rgba(10,8,6,${alpha})` : `rgba(80,72,62,${alpha * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function createTextures() {
  const textures = {};

  // 1. Checkered Pizzeria Floor
  {
    const [c, ctx] = makeCanvas(512, 512);
    const size = 128;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const black = (x + y) % 2 === 0;
        ctx.fillStyle = black ? '#141418' : '#b4aea2';
        ctx.fillRect(x * size, y * size, size, size);
        ctx.strokeStyle = '#070709';
        ctx.lineWidth = 5;
        ctx.strokeRect(x * size, y * size, size, size);
      }
    }
    addGrime(ctx, 512, 512, 1800, 0.13);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.floor = tex;
  }

  // 2. Pizzeria Hallway Wall
  {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#332f2c';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#18161a';
    ctx.fillRect(0, 320, 512, 192);
    const sq = 32;
    for (let x = 0; x < 512; x += sq) {
      const idx = x / sq;
      ctx.fillStyle = idx % 2 === 0 ? '#111114' : '#cbc5ba';
      ctx.fillRect(x, 290, sq, 28);
      ctx.fillStyle = idx % 2 === 1 ? '#111114' : '#851818';
      ctx.fillRect(x, 318, sq, 16);
    }
    addGrime(ctx, 512, 512, 1600, 0.11);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.hallWall = tex;
  }

  // 3. Office Wall
  {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#29292d';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#16161a';
    ctx.fillRect(0, 340, 512, 172);
    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? '#101012' : '#b2aaa0';
      ctx.fillRect(x, 322, 32, 20);
    }
    addGrime(ctx, 512, 512, 1600, 0.12);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.officeWall = tex;
  }

  // 4. Kitchen / Restroom Ceramic Tile Wall
  {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#626862';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#222522';
    ctx.lineWidth = 3;
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        ctx.fillStyle = Math.random() > 0.78 ? '#4e544e' : '#626862';
        ctx.fillRect(x + 2, y + 2, 60, 60);
        ctx.strokeRect(x, y, 64, 64);
      }
    }
    addGrime(ctx, 512, 512, 1400, 0.15);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.tileWall = tex;
  }

  // 5. Ceiling tiles
  {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#151519';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#09090c';
    ctx.lineWidth = 4;
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 128) ctx.strokeRect(x, y, 128, 128);
    }
    addGrime(ctx, 512, 512, 950, 0.14);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.ceiling = tex;
  }

  // 6. Heavy Blast Door
  {
    const [c, ctx] = makeCanvas(256, 512);
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#25282e');
    grad.addColorStop(0.5, '#464c56');
    grad.addColorStop(1, '#202227');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = '#121418';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 16, 232, 220);
    ctx.strokeRect(12, 256, 232, 180);
    // Bolts/rivets
    ctx.fillStyle = '#16181c';
    for (let y = 26; y <= 430; y += 45) {
      ctx.beginPath(); ctx.arc(22, y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(234, y, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 446, 256, 66);
    ctx.clip();
    ctx.fillStyle = '#b98817';
    ctx.fillRect(0, 446, 256, 66);
    ctx.fillStyle = '#151515';
    for (let x = -80; x < 340; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 446); ctx.lineTo(x + 22, 446);
      ctx.lineTo(x - 10, 512); ctx.lineTo(x - 32, 512);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    addGrime(ctx, 256, 512, 700, 0.14);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.blastDoor = tex;
  }

  // 7. Pirate Cove Curtain
  {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#2a1042';
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(x, 0, 12, 512);
      ctx.fillStyle = 'rgba(130,60,180,0.14)';
      ctx.fillRect(x + 16, 0, 8, 512);
    }
    ctx.fillStyle = '#d4aa3b';
    for (let i = 0; i < 42; i++) {
      const sx = (i * 97 + 31) % 480 + 16;
      const sy = (i * 137 + 23) % 480 + 16;
      drawStar(ctx, sx, sy, 5, 11, 5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.pirateCurtain = tex;
  }

  // 8. Stage Crimson Curtain
  {
    const [c, ctx] = makeCanvas(256, 512);
    ctx.fillStyle = '#580c12';
    ctx.fillRect(0, 0, 256, 512);
    for (let x = 0; x < 256; x += 24) {
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(x, 0, 9, 512);
      ctx.fillStyle = 'rgba(180,35,40,0.16)';
      ctx.fillRect(x + 12, 0, 6, 512);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.stageCurtain = tex;
  }

  // 9. High-Detail Matted Animatronic Fur Bump & Grime Map (512x512)
  {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 512);
    // Directional plush fibers
    for (let i = 0; i < 18000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 70 + Math.floor(Math.random() * 110);
      ctx.strokeStyle = `rgb(${v},${v},${v})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 4, y + 3 + Math.random() * 5);
      ctx.stroke();
    }
    // Worn grime blotches
    addGrime(ctx, 512, 512, 900, 0.18);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    textures.furBump = tex;
  }

  // 9b. Detailed Animatronic Diffuse Grime Overlay (gives suits realistic worn dirt & joint grease!)
  function makeSuitTexture(baseHex, scratches = false) {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    // Subtle plush mottling
    for (let i = 0; i < 5000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(x, y, 2 + Math.random() * 4, 2 + Math.random() * 5);
    }
    // Oil stains & grime
    addGrime(ctx, 512, 512, 1200, 0.14);
    if (scratches) {
      ctx.strokeStyle = 'rgba(18, 8, 6, 0.55)';
      ctx.lineWidth = 2.5;
      for (let s = 0; s < 35; s++) {
        const sx = Math.random() * 512;
        const sy = Math.random() * 512;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (Math.random() - 0.5) * 60, sy + (Math.random() - 0.5) * 60);
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  textures.furFreddy = makeSuitTexture('#58341c', false);
  textures.furGolden = makeSuitTexture('#a38624', true);
  textures.furBonnie = makeSuitTexture('#36336e', false);
  textures.furChica  = makeSuitTexture('#ad8e1a', false);
  textures.furFoxy   = makeSuitTexture('#782019', true);

  // 9c. Detailed Animatronic Eye Iris Texture
  textures.makeEyeTex = (irisColor) => {
    const [c, ctx] = makeCanvas(128, 128);
    ctx.fillStyle = '#08080a';
    ctx.fillRect(0, 0, 128, 128);
    // Bloodshot sclera
    const sGrad = ctx.createRadialGradient(64, 64, 18, 64, 64, 64);
    sGrad.addColorStop(0, '#e8e5d8');
    sGrad.addColorStop(0.75, '#c4bea8');
    sGrad.addColorStop(1, '#5c4b44');
    ctx.fillStyle = sGrad;
    ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();
    // Veins
    ctx.strokeStyle = 'rgba(145, 22, 22, 0.35)';
    ctx.lineWidth = 1.2;
    for (let v = 0; v < 14; v++) {
      const ang = (v / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(ang) * 58, 64 + Math.sin(ang) * 58);
      ctx.lineTo(64 + Math.cos(ang + 0.15) * 34, 64 + Math.sin(ang + 0.15) * 34);
      ctx.stroke();
    }
    // Iris with radial fibers
    const iGrad = ctx.createRadialGradient(64, 64, 8, 64, 64, 28);
    iGrad.addColorStop(0, irisColor);
    iGrad.addColorStop(0.85, irisColor);
    iGrad.addColorStop(1, '#09090c');
    ctx.fillStyle = iGrad;
    ctx.beginPath(); ctx.arc(64, 64, 28, 0, Math.PI * 2); ctx.fill();
    // Pupil
    ctx.fillStyle = '#030305';
    ctx.beginPath(); ctx.arc(64, 64, 12, 0, Math.PI * 2); ctx.fill();
    // Corneal glint
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(54, 54, 4.5, 0, Math.PI * 2); ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  // 10. Office "CELEBRATE!" Poster
  {
    const [c, ctx] = makeCanvas(384, 512);
    ctx.fillStyle = '#151822';
    ctx.fillRect(0, 0, 384, 512);
    ctx.strokeStyle = '#c89b2c';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 364, 492);
    ctx.fillStyle = '#e8c445';
    ctx.font = 'bold 42px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CELEBRATE!', 192, 68);
    ctx.fillStyle = '#3f3d7a';
    ctx.beginPath(); ctx.ellipse(90, 270, 56, 72, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(62, 125, 20, 75); ctx.fillRect(98, 125, 20, 75);
    ctx.fillStyle = '#b49424';
    ctx.beginPath(); ctx.ellipse(294, 275, 54, 70, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d46a18';
    ctx.fillRect(272, 285, 44, 22);
    ctx.fillStyle = '#6c4223';
    ctx.beginPath(); ctx.arc(192, 278, 86, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(124, 205, 26, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(260, 205, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.fillRect(142, 185, 100, 14);
    ctx.fillRect(156, 122, 72, 66);
    ctx.fillStyle = '#8d5b34';
    ctx.beginPath(); ctx.ellipse(192, 305, 48, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e6eef5';
    ctx.beginPath(); ctx.arc(162, 256, 17, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(222, 256, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f64a8';
    ctx.beginPath(); ctx.arc(162, 256, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(222, 256, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(162, 256, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(222, 256, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0e0e10';
    ctx.beginPath(); ctx.ellipse(192, 290, 19, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(186, 286, 5, 3, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d4d4d4';
    ctx.font = 'bold 20px monospace';
    ctx.fillText("FREDDY FAZBEAR'S PIZZA", 192, 466);
    addGrime(ctx, 384, 512, 350, 0.1);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.celebratePoster = tex;
  }

  // 11. Golden Freddy Mutated Poster
  {
    const [c, ctx] = makeCanvas(384, 512);
    ctx.fillStyle = '#090909';
    ctx.fillRect(0, 0, 384, 512);
    ctx.fillStyle = '#b4982e';
    ctx.beginPath(); ctx.arc(192, 265, 118, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(105, 165, 34, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(279, 165, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.fillRect(130, 140, 124, 16);
    ctx.fillRect(148, 70, 88, 74);
    ctx.fillStyle = '#020202';
    ctx.beginPath(); ctx.arc(146, 238, 28, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(238, 238, 28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(146, 238, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(238, 238, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8aa3e';
    ctx.beginPath(); ctx.ellipse(192, 305, 62, 42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#090909';
    ctx.beginPath(); ctx.ellipse(192, 284, 22, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8b0000';
    ctx.font = 'bold 46px monospace';
    ctx.textAlign = 'center';
    ctx.fillText("IT'S ME", 192, 470);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.goldenPoster = tex;
  }

  // 12. Pirate Cove Signs
  const makeSign = (line1, line2, color = '#d7d1c5') => {
    const [c, ctx] = makeCanvas(384, 256);
    ctx.fillStyle = '#3b2414';
    ctx.fillRect(0, 0, 384, 256);
    ctx.strokeStyle = '#1d1007';
    ctx.lineWidth = 14;
    ctx.strokeRect(8, 8, 368, 240);
    ctx.fillStyle = '#dfd8c8';
    ctx.fillRect(26, 26, 332, 204);
    ctx.fillStyle = color;
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(line1, 192, 110);
    ctx.font = 'bold 38px monospace';
    ctx.fillText(line2, 192, 170);
    addGrime(ctx, 384, 256, 300, 0.1);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  textures.pirateSignNormal = makeSign('SORRY!', 'OUT OF ORDER', '#221b18');
  textures.pirateSignItsMe = makeSign("IT'S ME", "IT'S ME", '#8f1111');

  // 13. Chica's Bib
  {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#dcd7c9';
    ctx.fillRect(0, 0, 256, 256);
    const cols = ['#d93870', '#2ca0d9', '#e5b82e', '#61c446'];
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.arc((i * 59) % 240 + 8, (i * 83) % 240 + 8, 4 + (i % 4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#c88717';
    ctx.font = 'bold 40px monospace';
    ctx.textAlign = 'center';
    ctx.fillText("LET'S", 128, 110);
    ctx.fillStyle = '#b42254';
    ctx.fillText('EAT!!!', 128, 162);
    addGrime(ctx, 256, 256, 400, 0.14);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.chicaBib = tex;
  }

  // 14. Rules for Safety Poster
  {
    const [c, ctx] = makeCanvas(384, 512);
    ctx.fillStyle = '#cac3b2';
    ctx.fillRect(0, 0, 384, 512);
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, 356, 484);
    ctx.fillStyle = '#8b1414';
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RULES FOR SAFETY', 192, 62);
    ctx.fillStyle = '#181818';
    ctx.textAlign = 'left';
    ctx.font = 'bold 18px monospace';
    ['1. Do not run.', '2. Do not yell.', '3. Do not scream.', '4. Do not poop on floor.', '5. Stay close to Mom.', '6. Do not touch Freddy.', '7. Do not hit.', '8. Leave before dark.']
      .forEach((r, idx) => ctx.fillText(r, 34, 120 + idx * 44));
    addGrime(ctx, 384, 512, 450, 0.12);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.rulesPoster = tex;
  }

  // 15. Missing Children Newspaper
  {
    const [c, ctx] = makeCanvas(384, 512);
    ctx.fillStyle = '#bcb5a3';
    ctx.fillRect(0, 0, 384, 512);
    ctx.fillStyle = '#191919';
    ctx.font = 'bold 24px serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOCAL PIZZERIA THREATENED', 192, 54);
    ctx.fillText('WITH SHUTDOWN', 192, 84);
    ctx.fillRect(28, 102, 328, 3);
    ctx.font = '16px monospace';
    ctx.textAlign = 'left';
    ['Five children are now', 'reported missing after', 'being lured into a back', 'room by a man wearing', 'a cartoon mascot suit.', '', 'Parents complained of', 'foul odor and mucus', 'around the eyes and', 'mouths of the mascots.', '', 'Police continue search...']
      .forEach((l, i) => ctx.fillText(l, 30, 145 + i * 28));
    addGrime(ctx, 384, 512, 500, 0.14);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.newspaperPoster = tex;
  }

  // 16. Checkered Tablecloth
  {
    const [c, ctx] = makeCanvas(256, 256);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#a82028' : '#e6dfd3';
        ctx.fillRect(x * 32, y * 32, 32, 32);
      }
    }
    addGrime(ctx, 256, 256, 300, 0.1);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.tablecloth = tex;
  }

  // 17. Show Stage Neon Sign
  {
    const [c, ctx] = makeCanvas(512, 128);
    ctx.fillStyle = '#09060d';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#ff3870';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#ffcf48';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.fillText("FREDDY FAZBEAR'S", 256, 56);
    ctx.fillStyle = '#ff4b7a';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('★ PIZZA ★', 256, 98);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.neonStage = tex;
  }

  // 18. Arcade CRT Screen
  {
    const [c, ctx] = makeCanvas(128, 128);
    ctx.fillStyle = '#070c1a';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#3ef075';
    ctx.fillRect(14, 20, 100, 12);
    ctx.fillStyle = '#ff457a';
    ctx.fillRect(28, 52, 24, 24);
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(76, 60, 20, 20);
    ctx.fillStyle = '#4ad0ff';
    ctx.fillRect(16, 98, 96, 10);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.arcadeScreen = tex;
  }

  // 19. Pizza Box Top
  {
    const [c, ctx] = makeCanvas(128, 128);
    ctx.fillStyle = '#d4c8b2';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#b82525';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 112, 112);
    ctx.fillStyle = '#b82525';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FAZBEAR', 64, 56);
    ctx.fillText('PIZZA', 64, 80);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.pizzaBox = tex;
  }

  return textures;
}

function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
}
