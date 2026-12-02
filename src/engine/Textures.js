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
        ctx.fillStyle = black ? '#17171b' : '#b8b2a6';
        ctx.fillRect(x * size, y * size, size, size);
        // Subtle tile bevel & grout
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 4;
        ctx.strokeRect(x * size, y * size, size, size);
      }
    }
    addGrime(ctx, 512, 512, 1400, 0.12);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.floor = tex;
  }

  // 2. Pizzeria Hallway Wall (dark plaster + classic red/black checkered stripe)
  {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#36322f';
    ctx.fillRect(0, 0, 512, 512);
    // Lower dark wainscoting
    ctx.fillStyle = '#1b191d';
    ctx.fillRect(0, 320, 512, 192);
    // Classic FNAF checkered border stripe (black/white/red)
    const sq = 32;
    for (let x = 0; x < 512; x += sq) {
      const idx = x / sq;
      ctx.fillStyle = idx % 2 === 0 ? '#121215' : '#cfcac0';
      ctx.fillRect(x, 290, sq, 28);
      ctx.fillStyle = idx % 2 === 1 ? '#121215' : '#8a1c1c';
      ctx.fillRect(x, 318, sq, 16);
    }
    addGrime(ctx, 512, 512, 1500, 0.1);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.hallWall = tex;
  }

  // 3. Office Wall (dingy industrial gray-green + posters/stripes)
  {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#2d2d30';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#19191d';
    ctx.fillRect(0, 340, 512, 172);
    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? '#111' : '#b8b0a4';
      ctx.fillRect(x, 322, 32, 20);
    }
    addGrime(ctx, 512, 512, 1400, 0.12);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.officeWall = tex;
  }

  // 4. Kitchen / Restroom Ceramic Tile Wall
  {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#6c726c';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#262926';
    ctx.lineWidth = 3;
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        ctx.fillStyle = Math.random() > 0.8 ? '#555b55' : '#6c726c';
        ctx.fillRect(x + 2, y + 2, 60, 60);
        ctx.strokeRect(x, y, 64, 64);
      }
    }
    addGrime(ctx, 512, 512, 1200, 0.14);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.tileWall = tex;
  }

  // 5. Ceiling tiles
  {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#18181c';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#0c0c0f';
    ctx.lineWidth = 4;
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 128) {
        ctx.strokeRect(x, y, 128, 128);
      }
    }
    addGrime(ctx, 512, 512, 900, 0.14);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.ceiling = tex;
  }

  // 6. Heavy Blast Door (Steel + Hazard Stripes)
  {
    const [c, ctx] = makeCanvas(256, 512);
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#2a2d33');
    grad.addColorStop(0.5, '#464b54');
    grad.addColorStop(1, '#23262b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);
    // Panel lines & rivets
    ctx.strokeStyle = '#14161a';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 16, 232, 220);
    ctx.strokeRect(12, 256, 232, 180);
    // Hazard stripes at bottom
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 446, 256, 66);
    ctx.clip();
    ctx.fillStyle = '#b98817';
    ctx.fillRect(0, 446, 256, 66);
    ctx.fillStyle = '#151515';
    for (let x = -80; x < 340; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 446);
      ctx.lineTo(x + 22, 446);
      ctx.lineTo(x - 10, 512);
      ctx.lineTo(x - 32, 512);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    addGrime(ctx, 256, 512, 600, 0.12);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.blastDoor = tex;
  }

  // 7. Pirate Cove Curtain (Deep purple with gold stars)
  {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#2d1246';
    ctx.fillRect(0, 0, 512, 512);
    // Vertical drapery folds
    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x, 0, 12, 512);
      ctx.fillStyle = 'rgba(130,60,180,0.12)';
      ctx.fillRect(x + 16, 0, 8, 512);
    }
    // Gold stars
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
    ctx.fillStyle = '#5c0e14';
    ctx.fillRect(0, 0, 256, 512);
    for (let x = 0; x < 256; x += 24) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x, 0, 9, 512);
      ctx.fillStyle = 'rgba(180,35,40,0.15)';
      ctx.fillRect(x + 12, 0, 6, 512);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.stageCurtain = tex;
  }

  // 9. Animatronic Weathered Fur / Plush Bump Texture
  {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6000; i++) {
      const v = 90 + Math.floor(Math.random() * 80);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    textures.furBump = tex;
  }

  // 10. Office "CELEBRATE!" Poster (Freddy, Bonnie, Chica)
  {
    const [c, ctx] = makeCanvas(384, 512);
    ctx.fillStyle = '#151822';
    ctx.fillRect(0, 0, 384, 512);
    // Border
    ctx.strokeStyle = '#c89b2c';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 364, 492);
    // Banner
    ctx.fillStyle = '#e8c445';
    ctx.font = 'bold 42px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CELEBRATE!', 192, 68);
    // Bonnie silhouette (left)
    ctx.fillStyle = '#3f3d7a';
    ctx.beginPath(); ctx.ellipse(90, 270, 56, 72, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(62, 125, 20, 75); ctx.fillRect(98, 125, 20, 75);
    // Chica silhouette (right)
    ctx.fillStyle = '#b49424';
    ctx.beginPath(); ctx.ellipse(294, 275, 54, 70, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d46a18';
    ctx.fillRect(272, 285, 44, 22);
    // Freddy center foreground
    ctx.fillStyle = '#6c4223';
    ctx.beginPath(); ctx.arc(192, 278, 86, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(124, 205, 26, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(260, 205, 26, 0, Math.PI * 2); ctx.fill();
    // Top hat
    ctx.fillStyle = '#111';
    ctx.fillRect(142, 185, 100, 14);
    ctx.fillRect(156, 122, 72, 66);
    // Muzzle & Nose (center of poster at ~ (192, 295)!)
    ctx.fillStyle = '#8d5b34';
    ctx.beginPath(); ctx.ellipse(192, 305, 48, 34, 0, 0, Math.PI * 2); ctx.fill();
    // Eyes
    ctx.fillStyle = '#e6eef5';
    ctx.beginPath(); ctx.arc(162, 256, 17, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(222, 256, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f64a8';
    ctx.beginPath(); ctx.arc(162, 256, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(222, 256, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(162, 256, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(222, 256, 4, 0, Math.PI * 2); ctx.fill();
    // Iconic shiny black nose
    ctx.fillStyle = '#0e0e10';
    ctx.beginPath(); ctx.ellipse(192, 290, 19, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(186, 286, 5, 3, -0.3, 0, Math.PI * 2); ctx.fill();
    // Bottom caption
    ctx.fillStyle = '#d4d4d4';
    ctx.font = 'bold 20px monospace';
    ctx.fillText("FREDDY FAZBEAR'S PIZZA", 192, 466);
    addGrime(ctx, 384, 512, 350, 0.1);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.celebratePoster = tex;
  }

  // 11. Golden Freddy Mutated Poster (for CAM 2B Easter Egg!)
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
    // Hollow pitch-black eyes with tiny glowing dots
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

  // 12. Pirate Cove Sign ("SORRY! OUT OF ORDER" & "IT'S ME")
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

  // 13. Chica's Bib ("LET'S EAT!!!")
  {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#dcd7c9';
    ctx.fillRect(0, 0, 256, 256);
    // Confetti dots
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

  // 14. Rules for Safety & Newspaper Clippings (East Hall lore!)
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
    const rules = [
      '1. Do not run.',
      '2. Do not yell.',
      '3. Do not scream.',
      '4. Do not poop on floor.',
      '5. Stay close to Mom.',
      '6. Do not touch Freddy.',
      '7. Do not hit.',
      '8. Leave before dark.',
    ];
    rules.forEach((r, idx) => ctx.fillText(r, 34, 120 + idx * 44));
    addGrime(ctx, 384, 512, 450, 0.12);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.rulesPoster = tex;
  }

  // 15. Missing Children Newspaper Clipping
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
    const lines = [
      'Five children are now',
      'reported missing after',
      'being lured into a back',
      'room by a man wearing',
      'a cartoon mascot suit.',
      '',
      'Parents complained of',
      'foul odor and mucus',
      'around the eyes and',
      'mouths of the mascots.',
      '',
      'Police continue search...',
    ];
    lines.forEach((l, i) => ctx.fillText(l, 30, 145 + i * 28));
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
