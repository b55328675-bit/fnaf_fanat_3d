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

export class AnimatronicManager {
  constructor(scene, textures, audio, wallMeshes) {
    this.scene = scene;
    this.audio = audio;
    this.raycaster = new THREE.Raycaster();
    this.agents = [];

    const specs = [
      { id: 'freddy', startNode: 'STAGE_FREDDY', baseSpeed: 2.05, doorSide: 'right' },
      { id: 'bonnie', startNode: 'STAGE_BONNIE', baseSpeed: 2.25, doorSide: 'left' },
      { id: 'chica',  startNode: 'STAGE_CHICA',  baseSpeed: 2.15, doorSide: 'right' },
      { id: 'foxy',   startNode: 'PIRATE_STAGE', baseSpeed: 5.5,  doorSide: 'left' },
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
        state: 'IDLE', // IDLE | WALK | DOOR_WAIT | WINDOW_STARE | CHASE | FOXY_CHARGE | STUNNED | RETREAT
        waitTimer: 2 + Math.random() * 4,
        decisionTimer: 3.5 + Math.random() * 2,
        stepAccumulator: 0,
        animTime: Math.random() * 10,
        twitchTimer: 0,
        twitchAngle: 0,
        flinchCooldown: 0,
        stunTimer: 0,
        foxyStage: 0, // 0..3
        foxyProgress: 0,
        chaseMemoryTimer: 0,
        hasLeftStage: false,
        kitchenTimer: 0,
        windowStingPlayed: false,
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
      a.rig.setScaryEyes(false);
      if (a.rig.eyepatch) a.rig.eyepatch.rotation.x = 0;
      a.path = [];
      a.state = 'IDLE';
      a.waitTimer = 3 + Math.random() * 4;
      a.decisionTimer = 4.2 + Math.random() * 2;
      a.foxyStage = 0;
      a.foxyProgress = 0;
      a.chaseMemoryTimer = 0;
      a.stunTimer = 0;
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
    return Math.max(0, Math.min(1, 1 - (minD - 2.2) / 9));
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

    // FNAF 1 hour-based AI ramp (Freddy & others get slightly sharper as 6 AM nears)
    const hourBoost = hour >= 3 ? 2 : hour >= 2 ? 1 : 0;

    for (const a of this.agents) {
      a.animTime += dt;
      if (a.flinchCooldown > 0) a.flinchCooldown -= dt;
      if (a.stunTimer > 0) {
        a.stunTimer -= dt;
        this._animateAgent(a, dt, playerPos, false);
        continue;
      }

      const effectiveAI = a.aiLevel > 0 ? Math.min(20, a.aiLevel + hourBoost) : 0;
      const distToPlayer = Math.hypot(
        a.rig.root.position.x - playerPos.x,
        a.rig.root.position.z - playerPos.z
      );

      // 1. Check direct player collision / capture
      if (a.state !== 'IDLE' || a.hasLeftStage) {
        if (distToPlayer < 0.92 && Math.abs(a.rig.root.position.y - playerPos.y) < 1.2) {
          // Blocked if door is closed between them and player is in office
          const blocked = this._isDoorBlocking(a, playerInOffice, doors);
          if (!blocked) {
            onJumpscare(a);
            return;
          }
        }
      }

      // 2. Flashlight Flinch Counterplay (for Bonnie & Chica in corridors outside office)
      if (!playerInOffice && flashlightOn && a.id !== 'foxy' && a.flinchCooldown <= 0 && distToPlayer < 6.2 && a.hasLeftStage) {
        const toAgent = new THREE.Vector3(
          a.rig.root.position.x - playerPos.x,
          0,
          a.rig.root.position.z - playerPos.z
        ).normalize();
        const lookFlat = new THREE.Vector3(cameraDir.x, 0, cameraDir.z).normalize();
        if (toAgent.dot(lookFlat) > 0.91 && this._hasLineOfSight(playerPos, a.rig.root.position, worldColliders)) {
          a.stunTimer = 0.85;
          a.flinchCooldown = 6.5;
          a.twitchTimer = 0.7;
          this.audio.playStaticBurst(0.12, 0.22);
          continue;
        }
      }

      // 3. Free-Roam Line-of-Sight Detection when player leaves the Office!
      if (!playerInOffice && effectiveAI > 0 && (a.id !== 'foxy' || a.foxyStage >= 2)) {
        const detectRange = playerCrouching
          ? (flashlightOn ? 5.2 : 3.1)
          : (flashlightOn ? 9.8 : 6.6);
        if (distToPlayer < detectRange && this._hasLineOfSight(a.rig.root.position, playerPos, worldColliders)) {
          if (a.state !== 'CHASE' && a.state !== 'FOXY_CHARGE') {
            a.state = 'CHASE';
            a.hasLeftStage = true;
            a.rig.setScaryEyes(true);
            this.audio.playSpotAlert();
          }
          a.chaseMemoryTimer = 4.5;
        }
      }

      // 4. Foxy Special Behavior
      if (a.id === 'foxy') {
        this._updateFoxy(a, dt, effectiveAI, {
          playerPos, playerYaw, playerInOffice, doors, activeCamId, camerasOpen,
          onJumpscare, onFoxyDoorHit, onCameraDisrupt,
        });
        this._animateAgent(a, dt, playerPos, a.state === 'FOXY_CHARGE' || a.state === 'CHASE');
        continue;
      }

      // 5. Chase behavior when pursuing roaming player
      if (a.state === 'CHASE') {
        a.chaseMemoryTimer -= dt;
        const playerNode = findNearestNode(playerPos.x, playerPos.z);
        if (a.chaseMemoryTimer <= 0 || playerInOffice) {
          a.state = 'WALK';
          a.path = findPath(findNearestNode(a.rig.root.position.x, a.rig.root.position.z), a.doorSide === 'left' ? 'WEST_HALL_S' : 'EAST_HALL_S');
        } else {
          // Move smoothly toward player or nearest node path
          if (distToPlayer < 4.5 && this._hasLineOfSight(a.rig.root.position, playerPos, worldColliders)) {
            this._moveTowardPoint(a, playerPos.x, 0, playerPos.z, dt, a.baseSpeed * 1.28, playerPos, playerYaw);
          } else {
            if (a.path.length === 0 || a.path[a.path.length - 1] !== playerNode) {
              const cur = findNearestNode(a.rig.root.position.x, a.rig.root.position.z);
              a.path = findPath(cur, playerNode);
              if (a.path[0] === cur && a.path.length > 1) a.path.shift();
            }
            this._followPath(a, dt, a.baseSpeed * 1.22, playerPos, playerYaw);
          }
        }
        this._animateAgent(a, dt, playerPos, true);
        continue;
      }

      // 6. Standard FNAF 1 Real-Time Patrol & Office Siege
      const watchedByCam = camerasOpen && activeCamId === NAV_NODES[a.currentNode]?.room;

      if (a.state === 'WALK') {
        // Freddy slows/pauses when directly stared at on camera!
        const speedMult = (a.id === 'freddy' && watchedByCam) ? 0.12 : 1.0;
        const arrived = this._followPath(a, dt, a.baseSpeed * speedMult, playerPos, playerYaw);
        if (arrived) {
          const room = NAV_NODES[a.currentNode]?.room;
          if (a.currentNode === 'WEST_WINDOW' || a.currentNode === 'EAST_WINDOW') {
            a.state = 'WINDOW_STARE';
            a.waitTimer = 3.8 + Math.random() * 3.5;
            a.windowStingPlayed = false;
            a.rig.setScaryEyes(true);
          } else if (a.currentNode === 'WEST_HALL_S' || a.currentNode === 'EAST_HALL_S') {
            a.state = 'DOOR_WAIT';
            a.waitTimer = 2.8 + Math.random() * 3.0;
            a.windowStingPlayed = false;
            a.rig.setScaryEyes(true);
          } else if (a.currentNode === 'OFFICE_LEFT_IN' || a.currentNode === 'OFFICE_RIGHT_IN') {
            // Entered office!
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
        // Play classic sting when player flips hall light on them!
        const lightOn = a.doorSide === 'left' ? hallLights.left : hallLights.right;
        if (lightOn && !a.windowStingPlayed && playerInOffice) {
          a.windowStingPlayed = true;
          this.audio.playWindowSting();
        }

        a.waitTimer -= dt;
        if (a.waitTimer <= 0) {
          const doorClosed = a.doorSide === 'left' ? doors.left : doors.right;
          if (a.state === 'WINDOW_STARE') {
            // Move to door or back to corner
            const nextNode = a.doorSide === 'left' ? 'WEST_HALL_S' : 'EAST_HALL_S';
            this._startPath(a, nextNode);
          } else if (!doorClosed && playerInOffice) {
            // Door is OPEN! Attack inside office (Freddy waits if you aren't looking on cams or sneaks right in!)
            const enterNode = a.doorSide === 'left' ? 'OFFICE_LEFT_IN' : 'OFFICE_RIGHT_IN';
            this._startPath(a, enterNode);
          } else if (!doorClosed && !playerInOffice) {
            // Player is out roaming — patrol back into Dining / Hall to hunt!
            this._pickPatrolGoal(a);
          } else {
            // Door is CLOSED! Bang softly or retreat back down the hall!
            this.audio.playFootstep(a.rig.root.position, playerPos, playerYaw, true);
            const retreatNode = a.doorSide === 'left'
              ? (Math.random() < 0.55 ? 'DINING_SW' : 'WEST_HALL_N')
              : (Math.random() < 0.55 ? 'DINING_SE' : 'EAST_HALL_N');
            a.rig.setScaryEyes(false);
            this._startPath(a, retreatNode);
          }
        }
      } else {
        // IDLE in a room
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
          // Roll 1..20 <= effectiveAI (authentic FNAF 1 movement opportunity!)
          const roll = 1 + Math.floor(Math.random() * 20);
          if (roll <= effectiveAI) {
            // Freddy avoids moving off camera if directly watched on 1A/his current cam
            if (a.id === 'freddy' && watchedByCam && Math.random() < 0.85) {
              // Stalled by camera!
            } else {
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

      // Watching CAM 1C stalls Foxy; neglecting him builds up his stages!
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
            a.rig.root.position.set(-8.6, 0.2, -6.3);
          } else if (a.foxyStage === 3) {
            // LAUNCH SPRINT DOWN WEST HALL!
            a.state = 'FOXY_CHARGE';
            a.hasLeftStage = true;
            a.rig.setScaryEyes(true);
            if (a.rig.eyepatch) a.rig.eyepatch.rotation.x = -1.3; // Eyepatch flips up!
            a.path = findPath('PIRATE_EXIT', 'WEST_HALL_S');
            this.audio.playSpotAlert();
          }
        }
      } else {
        // Slowly cool down slightly while watched
        a.foxyProgress = Math.max(0, a.foxyProgress - dt * 0.015);
      }
    } else if (a.state === 'FOXY_CHARGE') {
      const arrived = this._followPath(a, dt, a.baseSpeed, playerPos, playerYaw);
      if (arrived) {
        if (doors.left && playerInOffice) {
          // Slams closed West Blast Door!
          this.audio.playFoxyKnock();
          onFoxyDoorHit();
          a.state = 'RETREAT';
          a.path = findPath('WEST_HALL_S', 'PIRATE_STAGE');
        } else if (playerInOffice) {
          onJumpscare(a);
        } else {
          // Player wasn't in office, Foxy hunts toward player!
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
        const nextIdx = Math.max(1, Math.min(route.length - 1, (idx === -1 ? 2 : idx) + step));
        target = route[nextIdx];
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
        const nextIdx = Math.max(1, Math.min(route.length - 1, (idx === -1 ? 2 : idx) + step));
        target = route[nextIdx];
      }
    } else if (a.id === 'freddy') {
      const route = ['STAGE_FREDDY', 'DINING_NORTH_MID', 'RESTROOM_IN', 'KITCHEN_IN', 'EAST_HALL_N', 'EAST_HALL_MID', 'EAST_CORNER', 'EAST_HALL_S'];
      const idx = route.indexOf(cur);
      const nextIdx = Math.min(route.length - 1, (idx === -1 ? 1 : idx) + 1);
      target = route[nextIdx];
      if (playerPos) this.audio.playFreddyLaugh(a.rig.root.position, playerPos, playerYaw);
    }

    if (target !== cur) {
      this._startPath(a, target);
    }
  }

  _startPath(a, targetNode) {
    const startNode = findNearestNode(a.rig.root.position.x, a.rig.root.position.z);
    const p = findPath(startNode, targetNode);
    if (p.length > 1 && p[0] === startNode) p.shift();
    a.path = p;
    a.state = 'WALK';
    a.rig.setScaryEyes(targetNode.includes('HALL_S') || targetNode.includes('WINDOW') || targetNode.includes('CORNER'));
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
      pos.x = tx;
      pos.z = tz;
      pos.y = ty;
      return true;
    }

    const move = Math.min(dist, speed * dt);
    pos.x += (dx / dist) * move;
    pos.z += (dz / dist) * move;
    pos.y += (ty - pos.y) * Math.min(1, dt * 8);

    // Smooth yaw toward direction of travel
    const desiredYaw = Math.atan2(dx, dz);
    let diff = desiredYaw - a.rig.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    a.rig.root.rotation.y += diff * Math.min(1, dt * 9);

    // Metallic footsteps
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
    // 2D segment vs AABB intersection check (super fast, zero mesh raycast overhead!)
    const x0 = fromPos.x, z0 = fromPos.z;
    const x1 = toPos.x, z1 = toPos.z;
    for (const box of wallColliders) {
      // Ignore short furniture like tables (maxY check not needed if colliders only include walls, or check min/max)
      if (box.isFurniture) continue;
      if (segmentIntersectsAABB(x0, z0, x1, z1, box)) return false;
    }
    return true;
  }

  _animateAgent(a, dt, playerPos, aggressive) {
    const r = a.rig;
    const t = a.animTime;

    // Periodic uncanny FNAF twitching spasm
    if (a.twitchTimer > 0) {
      a.twitchTimer -= dt;
      r.head.rotation.z = Math.sin(t * 58) * 0.48;
      r.head.rotation.y = Math.cos(t * 43) * 0.42;
      r.jaw.rotation.x = 0.25 + Math.abs(Math.sin(t * 36)) * 0.35;
    } else if (Math.random() < (aggressive ? 0.012 : 0.003)) {
      a.twitchTimer = 0.22 + Math.random() * 0.2;
    }

    if (a.state === 'WALK' || a.state === 'CHASE' || a.state === 'FOXY_CHARGE' || a.state === 'RETREAT') {
      const sprint = a.state === 'FOXY_CHARGE' || a.state === 'CHASE';
      const freq = sprint ? 11.5 : 5.2;
      const amp = sprint ? 0.72 : 0.42;
      const phase = t * freq;

      // Leg stride
      r.leftLeg.hip.rotation.x = Math.sin(phase) * amp;
      r.rightLeg.hip.rotation.x = -Math.sin(phase) * amp;
      r.leftLeg.knee.rotation.x = Math.max(0, -Math.cos(phase) * amp * 0.85);
      r.rightLeg.knee.rotation.x = Math.max(0, Math.cos(phase) * amp * 0.85);

      // Torso bob & predatory lean
      r.hips.position.y = 1.0 + Math.abs(Math.sin(phase)) * (sprint ? 0.09 : 0.045);
      r.torso.rotation.x = sprint ? 0.30 : 0.10;
      r.torso.rotation.y = Math.sin(phase) * 0.1;

      // Arms
      if (a.id === 'foxy' && sprint) {
        r.rightArm.shoulder.rotation.x = -1.25 + Math.sin(phase) * 0.25; // Hook raised forward!
        r.leftArm.shoulder.rotation.x = -Math.sin(phase) * 0.6;
      } else {
        r.leftArm.shoulder.rotation.x = -Math.sin(phase) * 0.32 - (aggressive ? 0.55 : 0.1);
        r.rightArm.shoulder.rotation.x = Math.sin(phase) * 0.32 - (aggressive ? 0.55 : 0.1);
      }

      if (a.twitchTimer <= 0) {
        r.head.rotation.z = Math.sin(t * 2.1) * 0.12;
        r.head.rotation.x = sprint ? -0.18 : 0.05;
        r.head.rotation.y = 0;
        r.jaw.rotation.x = aggressive ? 0.35 + Math.sin(t * 9) * 0.12 : 0.12;
      }
    } else if (a.state === 'WINDOW_STARE' || a.state === 'DOOR_WAIT') {
      // Smoothly turn to stare right at the player inside the office!
      const dx = playerPos.x - r.root.position.x;
      const dz = playerPos.z - r.root.position.z;
      const lookYaw = Math.atan2(dx, dz);
      r.root.rotation.y += (lookYaw - r.root.rotation.y) * Math.min(1, dt * 6);

      r.leftLeg.hip.rotation.x = 0;
      r.rightLeg.hip.rotation.x = 0;
      r.leftLeg.knee.rotation.x = 0;
      r.rightLeg.knee.rotation.x = 0;
      r.hips.position.y = 1.02;
      r.torso.rotation.x = 0.14;
      r.torso.rotation.z = (a.doorSide === 'left' ? -1 : 1) * 0.12;
      r.leftArm.shoulder.rotation.x = -0.3;
      r.rightArm.shoulder.rotation.x = -0.3;

      if (a.twitchTimer <= 0) {
        r.head.rotation.z = 0.36 * (a.doorSide === 'left' ? 1 : -1) + Math.sin(t * 1.4) * 0.05;
        r.head.rotation.x = -0.05;
        r.jaw.rotation.x = 0.22 + Math.max(0, Math.sin(t * 3.2)) * 0.14;
      }
    } else {
      // IDLE (Stage performance or lurking in dark room)
      const onStage = !a.hasLeftStage;
      r.leftLeg.hip.rotation.x = 0;
      r.rightLeg.hip.rotation.x = 0;
      r.leftLeg.knee.rotation.x = 0;
      r.rightLeg.knee.rotation.x = 0;
      r.hips.position.y = 1.02;
      r.torso.rotation.x = onStage ? Math.sin(t * 1.5) * 0.04 : 0.08;
      r.torso.rotation.z = onStage ? Math.sin(t * 0.9 + (a.id === 'bonnie' ? 1 : 0)) * 0.05 : 0;

      if (onStage && a.id !== 'foxy') {
        r.rightArm.shoulder.rotation.x = -0.55 + Math.sin(t * 2.2) * 0.1;
        r.leftArm.shoulder.rotation.x = -0.25 + Math.cos(t * 1.8) * 0.08;
        if (a.twitchTimer <= 0) {
          r.head.rotation.y = Math.sin(t * 0.8) * 0.22;
          r.head.rotation.z = Math.sin(t * 1.3) * 0.08;
          r.jaw.rotation.x = 0.08 + Math.max(0, Math.sin(t * 4.2)) * 0.16;
        }
      } else {
        r.rightArm.shoulder.rotation.x = -0.15;
        r.leftArm.shoulder.rotation.x = -0.15;
        if (a.twitchTimer <= 0) {
          r.head.rotation.y = Math.sin(t * 0.5) * 0.15;
          r.head.rotation.z = 0.16;
          r.jaw.rotation.x = 0.18;
        }
      }
    }

    // Bonnie's floppy segmented ears bounce slightly
    if (a.id === 'bonnie') {
      r.ears.forEach((e, idx) => {
        e.earBase.rotation.z = (idx === 0 ? -0.15 : 0.15) + Math.sin(t * 3.5 + idx) * 0.06;
        e.earTip.rotation.x = 0.28 + Math.sin(t * 5 + idx) * 0.08;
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
