import * as THREE from 'three';
import { NAV_NODES, findPath, findNearestNode } from '../config/mapData.js';
import { createAnimatronicRig } from './AnimatronicModels.js';

export const NIGHT_AI_LEVELS = {
  1: { freddy: 0,  bonnie: 3,  chica: 2,  foxy: 1 },
  2: { freddy: 2,  bonnie: 6,  chica: 4,  foxy: 3 },
  3: { freddy: 5,  bonnie: 8,  chica: 7,  foxy: 6 },
  4: { freddy: 8,  bonnie: 11, chica: 10, foxy: 9 },
  5: { freddy: 12, bonnie: 14, chica: 13, foxy: 12 },
};

function lerp(a, b, t) {
  return a + (b - a) * Math.min(1, t);
}

// Weighted mechanical stride waveform (snappy swing + heavy planted stance)
function mechStride(phase) {
  return Math.sin(phase) + 0.22 * Math.sin(phase * 2.0);
}

export class AnimatronicManager {
  constructor(scene, textures, audio, wallColliders) {
    this.scene = scene;
    this.audio = audio;
    this.agents = [];

    const specs = [
      { id: 'freddy', startNode: 'STAGE_FREDDY', baseSpeed: 2.05, doorSide: 'right' },
      { id: 'bonnie', startNode: 'STAGE_BONNIE', baseSpeed: 2.25, doorSide: 'left' },
      { id: 'chica',  startNode: 'STAGE_CHICA',  baseSpeed: 2.15, doorSide: 'right' },
      { id: 'foxy',   startNode: 'PIRATE_STAGE', baseSpeed: 5.7,  doorSide: 'left' },
    ];

    for (const spec of specs) {
      const rig = createAnimatronicRig(spec.id, textures);
      const start = NAV_NODES[spec.startNode];
      rig.root.position.set(start.x, start.y, start.z);
      scene.add(rig.root);

      this.agents.push({
        id: spec.id,
        rig,
        aiLevel: 0,
        baseSpeed: spec.baseSpeed,
        doorSide: spec.doorSide,
        currentNode: spec.startNode,
        path: [],
        state: 'IDLE', // IDLE | WALK | DOOR_WAIT | WINDOW_STARE | CHASE | FOXY_CHARGE | RETREAT | BANG_DOOR
        waitTimer: 2 + Math.random() * 4,
        decisionTimer: 3.5 + Math.random() * 2,
        stepAccumulator: 0,
        stridePhase: Math.random() * Math.PI * 2,
        animTime: Math.random() * 10,
        twitchTimer: 0,
        bangTimer: 0,
        flinchCooldown: 0,
        stunTimer: 0,
        foxyStage: 0,
        foxyProgress: 0,
        chaseMemoryTimer: 0,
        hasLeftStage: false,
        kitchenTimer: 0,
        windowStingPlayed: false,
        // Spring states for Bonnie's ears & jaw bounce
        earSpring: { pos: 0, vel: 0 },
      });
    }
  }

  resetForNight(aiLevels) {
    const starts = {
      freddy: 'STAGE_FREDDY',
      bonnie: 'STAGE_BONNIE',
      chica:  'STAGE_CHICA',
      foxy:   'PIRATE_STAGE',
    };
    for (const a of this.agents) {
      a.aiLevel = aiLevels[a.id] ?? 0;
      a.currentNode = starts[a.id];
      const n = NAV_NODES[a.currentNode];
      a.rig.root.position.set(n.x, n.y, n.z);
      a.rig.root.rotation.set(0, a.id === 'foxy' ? Math.PI / 2 : 0, 0);
      a.rig.root.visible = true;
      a.rig.hips.position.y = 1.04;
      a.rig.torso.rotation.set(0, 0, 0);
      a.rig.head.rotation.set(0, 0, 0);
      a.rig.jaw.rotation.set(0, 0, 0);
      a.rig.leftArm.shoulder.rotation.set(0, 0, 0);
      a.rig.rightArm.shoulder.rotation.set(0, 0, 0);
      a.rig.setScaryEyes(false);
      a.rig.setEyelids(0.15);
      if (a.rig.eyepatch) a.rig.eyepatch.rotation.x = 0;
      a.path = [];
      a.state = 'IDLE';
      a.waitTimer = 3 + Math.random() * 4;
      a.decisionTimer = 4.2 + Math.random() * 2;
      a.foxyStage = 0;
      a.foxyProgress = 0;
      a.chaseMemoryTimer = 0;
      a.stunTimer = 0;
      a.bangTimer = 0;
      a.flinchCooldown = 0;
      a.hasLeftStage = false;
      a.windowStingPlayed = false;
    }
  }

  getAgent(id) {
    return this.agents.find((a) => a.id === id);
  }

  getHighestTension(playerPos) {
    let minD = 99;
    for (const a of this.agents) {
      if (a.aiLevel <= 0 && !a.hasLeftStage) continue;
      const d = Math.hypot(a.rig.root.position.x - playerPos.x, a.rig.root.position.z - playerPos.z);
      if (d < minD) minD = d;
    }
    return Math.max(0, Math.min(1, 1 - (minD - 2.0) / 10));
  }

  update(dt, ctx) {
    const {
      playerPos,
      playerYaw,
      playerInOffice,
      playerCrouching,
      flashlightOn,
      cameraDir,
      doors,
      hallLights,
      activeCamId,
      camerasOpen,
      hour,
      onJumpscare,
      onFoxyDoorHit,
      onCameraDisrupt,
      worldColliders,
    } = ctx;

    const hourBoost = hour >= 3 ? 2 : hour >= 2 ? 1 : 0;

    for (const a of this.agents) {
      a.animTime += dt;
      if (a.flinchCooldown > 0) a.flinchCooldown -= dt;
      if (a.bangTimer > 0) a.bangTimer -= dt;

      if (a.stunTimer > 0) {
        a.stunTimer -= dt;
        a.twitchTimer = 0.25;
        this._animateAgent(a, dt, playerPos, false);
        continue;
      }

      const effectiveAI = a.aiLevel > 0 ? Math.min(20, a.aiLevel + hourBoost) : 0;
      const distToPlayer = Math.hypot(
        a.rig.root.position.x - playerPos.x,
        a.rig.root.position.z - playerPos.z
      );

      // 1. Capture / Office Ambush check
      if (a.state !== 'IDLE' || a.hasLeftStage) {
        if (playerInOffice && a.currentNode.startsWith('OFFICE_')) {
          onJumpscare(a);
          return;
        }
        if (distToPlayer < 0.94 && Math.abs(a.rig.root.position.y - playerPos.y) < 1.2) {
          const blocked = this._isDoorBlocking(a, playerInOffice, doors);
          if (!blocked) {
            onJumpscare(a);
            return;
          }
        }
      }

      // 2. Flashlight Flinch Counterplay
      if (!playerInOffice && flashlightOn && a.id !== 'foxy' && a.flinchCooldown <= 0 && distToPlayer < 6.4 && a.hasLeftStage) {
        const toAgent = new THREE.Vector3(
          a.rig.root.position.x - playerPos.x,
          0,
          a.rig.root.position.z - playerPos.z
        ).normalize();
        const lookFlat = new THREE.Vector3(cameraDir.x, 0, cameraDir.z).normalize();
        if (toAgent.dot(lookFlat) > 0.90 && this._hasLineOfSight(playerPos, a.rig.root.position, worldColliders)) {
          a.stunTimer = 0.95;
          a.flinchCooldown = 6.0;
          a.twitchTimer = 0.85;
          this.audio.playStaticBurst(0.14, 0.24);
          this._animateAgent(a, dt, playerPos, false);
          continue;
        }
      }

      // 3. Free-Roam Line-of-Sight Detection
      if (!playerInOffice && effectiveAI > 0 && (a.id !== 'foxy' || a.foxyStage >= 2)) {
        const detectRange = playerCrouching
          ? (flashlightOn ? 5.2 : 3.1)
          : (flashlightOn ? 9.8 : 6.6);
        if (distToPlayer < detectRange && this._hasLineOfSight(a.rig.root.position, playerPos, worldColliders)) {
          if (a.state !== 'CHASE' && a.state !== 'FOXY_CHARGE') {
            a.state = 'CHASE';
            a.hasLeftStage = true;
            a.rig.setScaryEyes(true);
            a.rig.setEyelids(1.0);
            this.audio.playSpotAlert();
          }
          a.chaseMemoryTimer = 4.6;
        }
      }

      // 4. Foxy (unless actively in CHASE, which uses unified chase below!)
      if (a.id === 'foxy' && a.state !== 'CHASE') {
        this._updateFoxy(a, dt, effectiveAI, {
          playerPos, playerYaw, playerInOffice, doors, activeCamId, camerasOpen,
          onJumpscare, onFoxyDoorHit, onCameraDisrupt,
        });
        this._animateAgent(a, dt, playerPos, a.state === 'FOXY_CHARGE');
        continue;
      }

      // 5. Chase (Unified for all animatronics including Foxy!)
      if (a.state === 'CHASE') {
        a.chaseMemoryTimer -= dt;
        const playerNode = findNearestNode(playerPos.x, playerPos.z);
        if (a.chaseMemoryTimer <= 0 || playerInOffice) {
          if (a.id === 'foxy') {
            a.state = 'RETREAT';
            a.path = findPath(findNearestNode(a.rig.root.position.x, a.rig.root.position.z), 'PIRATE_STAGE');
          } else {
            a.state = 'WALK';
            a.path = findPath(findNearestNode(a.rig.root.position.x, a.rig.root.position.z), a.doorSide === 'left' ? 'WEST_HALL_S' : 'EAST_HALL_S');
          }
        } else {
          const chaseSpeed = a.id === 'foxy' ? 4.35 : a.baseSpeed * 1.28;
          if (distToPlayer < 4.5 && this._hasLineOfSight(a.rig.root.position, playerPos, worldColliders)) {
            this._moveTowardPoint(a, playerPos.x, 0, playerPos.z, dt, chaseSpeed, playerPos, playerYaw);
          } else {
            if (a.path.length === 0 || a.path[a.path.length - 1] !== playerNode) {
              const cur = findNearestNode(a.rig.root.position.x, a.rig.root.position.z);
              a.path = findPath(cur, playerNode);
              if (a.path[0] === cur && a.path.length > 1) a.path.shift();
            }
            this._followPath(a, dt, chaseSpeed * 0.94, playerPos, playerYaw);
          }
        }
        this._animateAgent(a, dt, playerPos, true);
        continue;
      }

      // 6. Standard Patrol
      const watchedByCam = camerasOpen && activeCamId === NAV_NODES[a.currentNode]?.room;

      if (a.state === 'WALK') {
        const speedMult = (a.id === 'freddy' && watchedByCam) ? 0.12 : 1.0;
        const arrived = this._followPath(a, dt, a.baseSpeed * speedMult, playerPos, playerYaw);
        if (arrived) {
          const room = NAV_NODES[a.currentNode]?.room;
          if (a.currentNode === 'WEST_WINDOW' || a.currentNode === 'EAST_WINDOW') {
            a.state = 'WINDOW_STARE';
            a.waitTimer = 3.8 + Math.random() * 3.5;
            a.windowStingPlayed = false;
            a.rig.setScaryEyes(true);
            a.rig.setEyelids(0.95);
          } else if (a.currentNode === 'WEST_HALL_S' || a.currentNode === 'EAST_HALL_S') {
            a.state = 'DOOR_WAIT';
            a.waitTimer = 2.8 + Math.random() * 3.0;
            a.windowStingPlayed = false;
            a.rig.setScaryEyes(true);
            a.rig.setEyelids(0.95);
          } else if (a.currentNode === 'OFFICE_LEFT_IN' || a.currentNode === 'OFFICE_RIGHT_IN') {
            if (playerInOffice) {
              onJumpscare(a);
              return;
            } else {
              a.state = 'IDLE';
              a.waitTimer = 2.5;
            }
          } else {
            a.state = 'IDLE';
            a.waitTimer = 2.5 + Math.random() * 4.5;
            if (a.id === 'chica' && room === '6') {
              this.audio.playKitchenClatter(a.rig.root.position, playerPos, playerYaw);
              a.kitchenTimer = 2.5;
            }
          }
          onCameraDisrupt(room);
        }
      } else if (a.state === 'WINDOW_STARE' || a.state === 'DOOR_WAIT') {
        const lightOn = a.doorSide === 'left' ? hallLights.left : hallLights.right;
        if (lightOn && !a.windowStingPlayed && playerInOffice) {
          a.windowStingPlayed = true;
          this.audio.playWindowSting();
        }

        a.waitTimer -= dt;
        if (a.waitTimer <= 0) {
          const doorClosed = a.doorSide === 'left' ? doors.left : doors.right;
          if (a.state === 'WINDOW_STARE') {
            this._startPath(a, a.doorSide === 'left' ? 'WEST_HALL_S' : 'EAST_HALL_S');
          } else if (!doorClosed && playerInOffice) {
            this._startPath(a, a.doorSide === 'left' ? 'OFFICE_LEFT_IN' : 'OFFICE_RIGHT_IN');
          } else if (!doorClosed && !playerInOffice) {
            this._pickPatrolGoal(a, playerPos, playerYaw);
          } else {
            // Closed door! Pound on the door once visibly, then retreat
            a.bangTimer = 0.7;
            this.audio.playDoorSlam(true);
            const retreatNode = a.doorSide === 'left'
              ? (Math.random() < 0.55 ? 'DINING_SW' : 'WEST_HALL_N')
              : (Math.random() < 0.55 ? 'DINING_SE' : 'EAST_HALL_N');
            a.rig.setScaryEyes(false);
            a.rig.setEyelids(0.35);
            this._startPath(a, retreatNode);
          }
        }
      } else {
        if (a.id === 'chica' && NAV_NODES[a.currentNode]?.room === '6') {
          a.kitchenTimer -= dt;
          if (a.kitchenTimer <= 0) {
            a.kitchenTimer = 2.4 + Math.random() * 2;
            this.audio.playKitchenClatter(a.rig.root.position, playerPos, playerYaw);
          }
        }

        a.decisionTimer -= dt;
        if (a.decisionTimer <= 0 && effectiveAI > 0) {
          a.decisionTimer = 4.5 + Math.random() * 1.5;
          const roll = 1 + Math.floor(Math.random() * 20);
          if (roll <= effectiveAI) {
            if (!(a.id === 'freddy' && watchedByCam && Math.random() < 0.85)) {
              this._pickPatrolGoal(a, playerPos, playerYaw);
              onCameraDisrupt(NAV_NODES[a.currentNode]?.room);
            }
          }
        }
      }

      this._animateAgent(a, dt, playerPos, false);
    }
  }

  _updateFoxy(a, dt, effectiveAI, ctx) {
    const {
      playerPos, playerYaw, playerInOffice, doors, activeCamId, camerasOpen,
      onJumpscare, onFoxyDoorHit, onCameraDisrupt,
    } = ctx;

    const watched = (camerasOpen && activeCamId === '1C') ||
      (Math.hypot(playerPos.x - (-9.5), playerPos.z - (-6.2)) < 4.5);

    if (a.state === 'IDLE') {
      if (effectiveAI <= 0) return;
      if (!watched) {
        const rate = (effectiveAI / 20) * 0.058;
        a.foxyProgress += dt * rate;
        if (a.foxyProgress >= 1) {
          a.foxyProgress = 0;
          a.foxyStage = Math.min(3, a.foxyStage + 1);
          onCameraDisrupt('1C');
          if (a.foxyStage === 1) {
            this.audio.playFoxyHum(a.rig.root.position, playerPos, playerYaw);
          } else if (a.foxyStage === 2) {
            a.hasLeftStage = true;
            a.rig.setScaryEyes(true);
            a.rig.setEyelids(0.95);
            a.rig.root.position.set(-8.6, 0.2, -6.3);
          } else if (a.foxyStage === 3) {
            a.state = 'FOXY_CHARGE';
            a.hasLeftStage = true;
            a.rig.setScaryEyes(true);
            a.rig.setEyelids(1.0);
            if (a.rig.eyepatch) a.rig.eyepatch.rotation.x = -1.35;
            a.path = findPath('PIRATE_EXIT', 'WEST_HALL_S');
            this.audio.playSpotAlert();
          }
        }
      } else {
        a.foxyProgress = Math.max(0, a.foxyProgress - dt * 0.015);
      }
    } else if (a.state === 'FOXY_CHARGE') {
      const arrived = this._followPath(a, dt, a.baseSpeed, playerPos, playerYaw);
      if (arrived) {
        if (doors.left && playerInOffice) {
          this.audio.playFoxyKnock();
          onFoxyDoorHit();
          a.state = 'RETREAT';
          a.path = findPath('WEST_HALL_S', 'PIRATE_STAGE');
        } else if (playerInOffice) {
          onJumpscare(a);
        } else {
          a.state = 'CHASE';
          a.chaseMemoryTimer = 6.0;
        }
      }
    } else if (a.state === 'RETREAT') {
      const arrived = this._followPath(a, dt, 3.6, playerPos, playerYaw);
      if (arrived) {
        a.state = 'IDLE';
        a.foxyStage = 0;
        a.foxyProgress = 0;
        a.hasLeftStage = false;
        a.rig.setScaryEyes(false);
        a.rig.setEyelids(0.15);
        if (a.rig.eyepatch) a.rig.eyepatch.rotation.x = 0;
        a.rig.root.rotation.y = Math.PI / 2;
      }
    }
  }

  _pickPatrolGoal(a, playerPos, playerYaw) {
    a.hasLeftStage = true;
    const cur = a.currentNode;
    let target = cur;

    if (a.id === 'bonnie') {
      const route = ['STAGE_FRONT', 'DINING_NW', 'BACKSTAGE_IN', 'DINING_WEST_MID', 'WEST_HALL_N', 'WEST_HALL_MID', 'CLOSET_IN', 'WEST_WINDOW', 'WEST_HALL_S'];
      if (cur === 'STAGE_BONNIE') target = 'DINING_NW';
      else if (cur === 'WEST_HALL_MID') target = Math.random() < 0.35 ? 'CLOSET_IN' : (Math.random() < 0.5 ? 'WEST_WINDOW' : 'WEST_HALL_S');
      else if (cur === 'CLOSET_IN') target = 'WEST_HALL_S';
      else if (cur === 'DINING_NW' && Math.random() < 0.35) target = 'BACKSTAGE_IN';
      else {
        const idx = route.indexOf(cur);
        const step = Math.random() < 0.78 ? 1 : -1;
        target = route[Math.max(1, Math.min(route.length - 1, (idx === -1 ? 2 : idx) + step))];
      }
    } else if (a.id === 'chica') {
      const route = ['STAGE_FRONT', 'DINING_NE', 'RESTROOM_IN', 'KITCHEN_IN', 'DINING_EAST_MID', 'EAST_HALL_N', 'EAST_HALL_MID', 'EAST_WINDOW', 'EAST_HALL_S'];
      if (cur === 'STAGE_CHICA') target = 'DINING_NE';
      else if (cur === 'DINING_NE' && Math.random() < 0.45) target = 'RESTROOM_IN';
      else if (cur === 'RESTROOM_IN') target = Math.random() < 0.6 ? 'KITCHEN_IN' : 'DINING_EAST_MID';
      else if (cur === 'EAST_HALL_MID') target = Math.random() < 0.48 ? 'EAST_WINDOW' : 'EAST_HALL_S';
      else {
        const idx = route.indexOf(cur);
        const step = Math.random() < 0.8 ? 1 : -1;
        target = route[Math.max(1, Math.min(route.length - 1, (idx === -1 ? 2 : idx) + step))];
      }
    } else if (a.id === 'freddy') {
      const route = ['STAGE_FREDDY', 'DINING_NORTH_MID', 'RESTROOM_IN', 'KITCHEN_IN', 'EAST_HALL_N', 'EAST_HALL_MID', 'EAST_CORNER', 'EAST_HALL_S'];
      const idx = route.indexOf(cur);
      target = route[Math.min(route.length - 1, (idx === -1 ? 1 : idx) + 1)];
      if (playerPos) this.audio.playFreddyLaugh(a.rig.root.position, playerPos, playerYaw);
    }

    if (target !== cur) this._startPath(a, target);
  }

  _startPath(a, targetNode) {
    const startNode = findNearestNode(a.rig.root.position.x, a.rig.root.position.z);
    const p = findPath(startNode, targetNode);
    if (p.length > 1 && p[0] === startNode) p.shift();
    a.path = p;
    a.state = 'WALK';
    const scary = targetNode.includes('HALL_S') || targetNode.includes('WINDOW') || targetNode.includes('CORNER');
    a.rig.setScaryEyes(scary);
    a.rig.setEyelids(scary ? 0.95 : 0.35);
  }

  _followPath(a, dt, speed, playerPos, playerYaw) {
    if (!a.path || a.path.length === 0) return true;
    const nextId = a.path[0];
    const target = NAV_NODES[nextId];
    if (!target) return true;

    const arrived = this._moveTowardPoint(a, target.x, target.y, target.z, dt, speed, playerPos, playerYaw);
    if (arrived) {
      a.currentNode = nextId;
      a.path.shift();
      if (a.path.length === 0) return true;
    }
    return false;
  }

  _moveTowardPoint(a, tx, ty, tz, dt, speed, playerPos, playerYaw) {
    const pos = a.rig.root.position;
    const dx = tx - pos.x;
    const dz = tz - pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.08) {
      pos.x = tx; pos.z = tz; pos.y = ty;
      return true;
    }

    const move = Math.min(dist, speed * dt);
    pos.x += (dx / dist) * move;
    pos.z += (dz / dist) * move;
    pos.y += (ty - pos.y) * Math.min(1, dt * 8);

    const desiredYaw = Math.atan2(dx, dz);
    let diff = desiredYaw - a.rig.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    a.rig.root.rotation.y += diff * Math.min(1, dt * 8.5);

    a.stridePhase += (move / 0.58) * Math.PI;
    a.stepAccumulator += move;
    const strideLen = a.id === 'foxy' && a.state === 'FOXY_CHARGE' ? 0.85 : 1.05;
    if (a.stepAccumulator >= strideLen) {
      a.stepAccumulator = 0;
      this.audio.playFootstep(pos, playerPos, playerYaw, a.id !== 'foxy');
    }
    return false;
  }

  _isDoorBlocking(a, playerInOffice, doors) {
    if (!playerInOffice) return false;
    if (a.rig.root.position.x < -2.2 && doors.left) return true;
    if (a.rig.root.position.x > 2.2 && doors.right) return true;
    return false;
  }

  _hasLineOfSight(fromPos, toPos, wallColliders) {
    const x0 = fromPos.x, z0 = fromPos.z;
    const x1 = toPos.x, z1 = toPos.z;
    for (const box of wallColliders) {
      if (box.isFurniture) continue;
      if (segmentIntersectsAABB(x0, z0, x1, z1, box)) return false;
    }
    return true;
  }

  _animateAgent(a, dt, playerPos, aggressive) {
    const r = a.rig;
    const t = a.animTime;
    const sm = Math.min(1, dt * 11);

    // Twitch spasm
    if (a.twitchTimer > 0) {
      a.twitchTimer -= dt;
      r.head.rotation.z = Math.sin(t * 62) * 0.52;
      r.head.rotation.y = Math.cos(t * 48) * 0.44;
      r.jaw.rotation.x = 0.30 + Math.abs(Math.sin(t * 38)) * 0.42;
    } else if (Math.random() < (aggressive ? 0.015 : 0.0035)) {
      a.twitchTimer = 0.24 + Math.random() * 0.22;
    }

    const isWalking = a.state === 'WALK' || a.state === 'CHASE' || a.state === 'FOXY_CHARGE' || a.state === 'RETREAT';
    const isStaring = a.state === 'WINDOW_STARE' || a.state === 'DOOR_WAIT';

    if (isWalking) {
      const sprint = a.state === 'FOXY_CHARGE' || a.state === 'CHASE';
      const p = a.stridePhase;
      const amp = sprint ? 0.78 : 0.46;
      const limp = a.id === 'chica' ? 0.14 : 0; // Chica's unsettling uneven limp

      const targetHipL = mechStride(p) * amp;
      const targetHipR = -mechStride(p + limp) * amp;
      r.leftLeg.hip.rotation.x = lerp(r.leftLeg.hip.rotation.x, targetHipL, sm);
      r.rightLeg.hip.rotation.x = lerp(r.rightLeg.hip.rotation.x, targetHipR, sm);
      r.leftLeg.knee.rotation.x = lerp(r.leftLeg.knee.rotation.x, Math.max(0.05, -Math.cos(p) * amp * 0.9), sm);
      r.rightLeg.knee.rotation.x = lerp(r.rightLeg.knee.rotation.x, Math.max(0.05, Math.cos(p + limp) * amp * 0.9), sm);

      // Weighty hip drop & lateral sway
      const hipDrop = Math.abs(Math.sin(p)) * (sprint ? 0.10 : 0.055);
      r.hips.position.y = lerp(r.hips.position.y, 1.04 - 0.04 + hipDrop, sm);
      r.hips.rotation.z = lerp(r.hips.rotation.z, Math.cos(p) * 0.05, sm);
      r.torso.rotation.x = lerp(r.torso.rotation.x, sprint ? 0.32 : 0.11, sm);
      r.torso.rotation.y = lerp(r.torso.rotation.y, Math.sin(p) * 0.14, sm);
      r.torso.rotation.z = lerp(r.torso.rotation.z, -Math.cos(p) * 0.06, sm);

      if (a.id === 'foxy' && sprint) {
        r.rightArm.shoulder.rotation.x = lerp(r.rightArm.shoulder.rotation.x, -1.35 + Math.sin(p) * 0.25, sm);
        r.rightArm.elbow.rotation.x = lerp(r.rightArm.elbow.rotation.x, -0.35, sm);
        r.leftArm.shoulder.rotation.x = lerp(r.leftArm.shoulder.rotation.x, -Math.sin(p) * 0.65, sm);
      } else {
        const reach = aggressive ? -0.68 : -0.18;
        r.leftArm.shoulder.rotation.x = lerp(r.leftArm.shoulder.rotation.x, reach - Math.sin(p) * 0.34, sm);
        r.rightArm.shoulder.rotation.x = lerp(r.rightArm.shoulder.rotation.x, reach + Math.sin(p) * 0.34, sm);
        r.leftArm.elbow.rotation.x = lerp(r.leftArm.elbow.rotation.x, aggressive ? -0.45 : -0.25, sm);
        r.rightArm.elbow.rotation.x = lerp(r.rightArm.elbow.rotation.x, aggressive ? -0.45 : -0.25, sm);
      }

      if (a.twitchTimer <= 0) {
        const headCock = a.id === 'chica' ? 0.28 : 0.10;
        r.head.rotation.z = lerp(r.head.rotation.z, headCock + Math.sin(p * 0.5) * 0.09, sm);
        r.head.rotation.x = lerp(r.head.rotation.x, sprint ? -0.20 : 0.04, sm);
        r.head.rotation.y = lerp(r.head.rotation.y, -Math.sin(p) * 0.1, sm);
        r.jaw.rotation.x = lerp(r.jaw.rotation.x, aggressive ? 0.38 + Math.sin(t * 10) * 0.12 : 0.14, sm);
      }
    } else if (isStaring) {
      const dx = playerPos.x - r.root.position.x;
      const dz = playerPos.z - r.root.position.z;
      const lookYaw = Math.atan2(dx, dz);
      let diff = lookYaw - r.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      r.root.rotation.y += diff * Math.min(1, dt * 6);

      r.leftLeg.hip.rotation.x = lerp(r.leftLeg.hip.rotation.x, 0, sm);
      r.rightLeg.hip.rotation.x = lerp(r.rightLeg.hip.rotation.x, 0, sm);
      r.leftLeg.knee.rotation.x = lerp(r.leftLeg.knee.rotation.x, 0.08, sm);
      r.rightLeg.knee.rotation.x = lerp(r.rightLeg.knee.rotation.x, 0.08, sm);
      r.hips.position.y = lerp(r.hips.position.y, 1.04, sm);
      r.hips.rotation.z = lerp(r.hips.rotation.z, 0, sm);
      r.torso.rotation.x = lerp(r.torso.rotation.x, 0.16, sm);
      // Lean sideways around the doorframe / window!
      r.torso.rotation.z = lerp(r.torso.rotation.z, (a.doorSide === 'left' ? -1 : 1) * 0.18, sm);

      // Door pounding animation if bangTimer > 0
      if (a.bangTimer > 0) {
        r.rightArm.shoulder.rotation.x = -1.35 + Math.sin(t * 28) * 0.5;
        r.leftArm.shoulder.rotation.x = -1.1;
      } else {
        r.leftArm.shoulder.rotation.x = lerp(r.leftArm.shoulder.rotation.x, -0.45, sm);
        r.rightArm.shoulder.rotation.x = lerp(r.rightArm.shoulder.rotation.x, -0.45, sm);
      }

      if (a.twitchTimer <= 0) {
        r.head.rotation.z = lerp(r.head.rotation.z, 0.42 * (a.doorSide === 'left' ? 1 : -1) + Math.sin(t * 1.5) * 0.04, sm);
        r.head.rotation.x = lerp(r.head.rotation.x, -0.06, sm);
        r.jaw.rotation.x = lerp(r.jaw.rotation.x, 0.24 + Math.max(0, Math.sin(t * 3.4)) * 0.16, sm);
      }
    } else {
      // IDLE (Stage performance or lurking)
      const onStage = !a.hasLeftStage;
      r.leftLeg.hip.rotation.x = lerp(r.leftLeg.hip.rotation.x, 0, sm);
      r.rightLeg.hip.rotation.x = lerp(r.rightLeg.hip.rotation.x, 0, sm);
      r.leftLeg.knee.rotation.x = lerp(r.leftLeg.knee.rotation.x, 0.05, sm);
      r.rightLeg.knee.rotation.x = lerp(r.rightLeg.knee.rotation.x, 0.05, sm);
      r.hips.position.y = lerp(r.hips.position.y, 1.04, sm);
      r.hips.rotation.z = lerp(r.hips.rotation.z, 0, sm);
      r.torso.rotation.x = lerp(r.torso.rotation.x, onStage ? Math.sin(t * 1.5) * 0.045 : 0.08, sm);
      r.torso.rotation.z = lerp(r.torso.rotation.z, onStage ? Math.sin(t * 0.9 + (a.id === 'bonnie' ? 1 : 0)) * 0.055 : 0, sm);

      if (onStage && a.id !== 'foxy') {
        r.rightArm.shoulder.rotation.x = lerp(r.rightArm.shoulder.rotation.x, -0.62 + Math.sin(t * 2.2) * 0.12, sm);
        r.leftArm.shoulder.rotation.x = lerp(r.leftArm.shoulder.rotation.x, -0.28 + Math.cos(t * 1.8) * 0.09, sm);
        r.rightArm.elbow.rotation.x = lerp(r.rightArm.elbow.rotation.x, -0.55, sm);
        r.leftArm.elbow.rotation.x = lerp(r.leftArm.elbow.rotation.x, -0.35, sm);
        if (a.twitchTimer <= 0) {
          // Stepped robotic head look
          const snapY = Math.round(Math.sin(t * 0.8) * 3) / 3 * 0.25;
          r.head.rotation.y = lerp(r.head.rotation.y, snapY, sm * 0.7);
          r.head.rotation.z = lerp(r.head.rotation.z, Math.sin(t * 1.3) * 0.08, sm);
          r.jaw.rotation.x = lerp(r.jaw.rotation.x, 0.08 + Math.max(0, Math.sin(t * 4.2)) * 0.18, sm);
        }
      } else {
        r.rightArm.shoulder.rotation.x = lerp(r.rightArm.shoulder.rotation.x, -0.18, sm);
        r.leftArm.shoulder.rotation.x = lerp(r.leftArm.shoulder.rotation.x, -0.18, sm);
        if (a.twitchTimer <= 0) {
          r.head.rotation.y = lerp(r.head.rotation.y, Math.sin(t * 0.5) * 0.18, sm);
          r.head.rotation.z = lerp(r.head.rotation.z, 0.18, sm);
          r.jaw.rotation.x = lerp(r.jaw.rotation.x, 0.20, sm);
        }
      }
    }

    // Second-order damped spring physics on Bonnie's floppy ears!
    if (a.id === 'bonnie') {
      const target = isWalking ? Math.sin(a.stridePhase) * 0.22 : Math.sin(t * 1.5) * 0.05;
      const force = (target - a.earSpring.pos) * 42 - a.earSpring.vel * 6.5;
      a.earSpring.vel += force * dt;
      a.earSpring.pos += a.earSpring.vel * dt;
      r.ears.forEach((e, idx) => {
        e.earBase.rotation.z = (idx === 0 ? -0.16 : 0.16) + a.earSpring.pos * 0.6;
        e.earTip.rotation.x = 0.26 + Math.abs(a.earSpring.pos) * 1.4;
      });
    }
  }
}

function segmentIntersectsAABB(x0, z0, x1, z1, box) {
  let t0 = 0;
  let t1 = 1;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const checks = [
    [-dx, x0 - box.minX],
    [dx, box.maxX - x0],
    [-dz, z0 - box.minZ],
    [dz, box.maxZ - z0],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}
