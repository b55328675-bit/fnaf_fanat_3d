// Complete layout, collision geometry, navigation graph, cameras, and interactive items
// Coordinate system: 1 unit = 1 meter. North = -Z, South = +Z, West = -X, East = +X.

export const WALL_HEIGHT = 3.3;
export const DINING_WALL_HEIGHT = 3.8;
export const WALL_THICKNESS = 0.24;

// Each wall segment generates both a 3D mesh and an accurate AABB collider.
// { x1, z1, x2, z2, yMin?, yMax?, style?: 'hall'|'office'|'tile'|'dark', thickness?, noCollide? }
export const WALL_SEGMENTS = [
  // ================= SECURITY OFFICE (X: -2.4..2.4, Z: 8.0..12.2) =================
  { x1: -2.52, z1: 8.0, x2: 2.52, z2: 8.0, style: 'office' }, // North front wall (desk wall)
  { x1: -2.52, z1: 12.2, x2: 2.52, z2: 12.2, style: 'office' }, // South back wall

  // Office West Wall (X = -2.4) with Left Door (Z: 8.9..10.3) & Left Window (Z: 10.6..11.7)
  { x1: -2.4, z1: 8.0, x2: -2.4, z2: 8.9, style: 'office' },
  { x1: -2.4, z1: 8.9, x2: -2.4, z2: 10.3, yMin: 2.4, yMax: WALL_HEIGHT, style: 'office', noCollide: true }, // door lintel
  { x1: -2.4, z1: 10.3, x2: -2.4, z2: 10.6, style: 'office' }, // frame pillar
  { x1: -2.4, z1: 10.6, x2: -2.4, z2: 11.7, yMin: 0, yMax: 0.95, style: 'office' }, // window sill wall
  { x1: -2.4, z1: 10.6, x2: -2.4, z2: 11.7, yMin: 2.25, yMax: WALL_HEIGHT, style: 'office', noCollide: true }, // above window
  { x1: -2.4, z1: 11.7, x2: -2.4, z2: 12.2, style: 'office' },

  // Office East Wall (X = +2.4) with Right Door (Z: 8.9..10.3) & Right Window (Z: 10.6..11.7)
  { x1: 2.4, z1: 8.0, x2: 2.4, z2: 8.9, style: 'office' },
  { x1: 2.4, z1: 8.9, x2: 2.4, z2: 10.3, yMin: 2.4, yMax: WALL_HEIGHT, style: 'office', noCollide: true },
  { x1: 2.4, z1: 10.3, x2: 2.4, z2: 10.6, style: 'office' },
  { x1: 2.4, z1: 10.6, x2: 2.4, z2: 11.7, yMin: 0, yMax: 0.95, style: 'office' },
  { x1: 2.4, z1: 10.6, x2: 2.4, z2: 11.7, yMin: 2.25, yMax: WALL_HEIGHT, style: 'office', noCollide: true },
  { x1: 2.4, z1: 11.7, x2: 2.4, z2: 12.2, style: 'office' },

  // ================= WEST HALL (X: -5.2..-2.4, Z: -2.0..12.2) =================
  { x1: -2.4, z1: -2.0, x2: -2.4, z2: 8.0, style: 'hall' }, // Inner core West wall
  { x1: -5.2, z1: -2.0, x2: -5.2, z2: 4.1, style: 'hall' }, // Outer West wall North
  { x1: -5.2, z1: 4.1, x2: -5.2, z2: 5.7, yMin: 2.45, yMax: WALL_HEIGHT, style: 'hall', noCollide: true }, // Closet lintel
  { x1: -5.2, z1: 5.7, x2: -5.2, z2: 12.2, style: 'hall' }, // Outer West wall South
  { x1: -5.32, z1: 12.2, x2: -2.4, z2: 12.2, style: 'hall' }, // West Corner South wall

  // ================= SUPPLY CLOSET (X: -8.8..-5.2, Z: 3.0..6.8) =================
  { x1: -8.8, z1: 3.0, x2: -5.2, z2: 3.0, style: 'dark' },
  { x1: -8.8, z1: 6.8, x2: -5.2, z2: 6.8, style: 'dark' },
  { x1: -8.8, z1: 2.88, x2: -8.8, z2: 6.92, style: 'dark' },

  // ================= EAST HALL (X: 2.4..5.2, Z: -2.0..12.2) =================
  { x1: 2.4, z1: -2.0, x2: 2.4, z2: 8.0, style: 'hall' }, // Inner core East wall
  { x1: 5.2, z1: -2.0, x2: 5.2, z2: 12.2, style: 'hall' }, // Outer East wall
  { x1: 2.4, z1: 12.2, x2: 5.32, z2: 12.2, style: 'hall' }, // East Corner South wall

  // ================= DINING AREA (X: -7.5..7.5, Z: -12.0..-2.0) =================
  // South wall (Z = -2.0) with West & East Hall openings
  { x1: -7.62, z1: -2.0, x2: -5.2, z2: -2.0, yMax: DINING_WALL_HEIGHT, style: 'hall' },
  { x1: -2.4, z1: -2.0, x2: 2.4, z2: -2.0, yMax: DINING_WALL_HEIGHT, style: 'hall' },
  { x1: 5.2, z1: -2.0, x2: 7.62, z2: -2.0, yMax: DINING_WALL_HEIGHT, style: 'hall' },

  // West wall (X = -7.5) with Backstage door (-11.6..-10.0) & Pirate Cove arch (-8.0..-4.6)
  { x1: -7.5, z1: -12.12, x2: -7.5, z2: -11.6, yMax: DINING_WALL_HEIGHT, style: 'hall' },
  { x1: -7.5, z1: -11.6, x2: -7.5, z2: -10.0, yMin: 2.5, yMax: DINING_WALL_HEIGHT, style: 'hall', noCollide: true },
  { x1: -7.5, z1: -10.0, x2: -7.5, z2: -8.0, yMax: DINING_WALL_HEIGHT, style: 'hall' },
  { x1: -7.5, z1: -8.0, x2: -7.5, z2: -4.6, yMin: 2.8, yMax: DINING_WALL_HEIGHT, style: 'hall', noCollide: true },
  { x1: -7.5, z1: -4.6, x2: -7.5, z2: -2.0, yMax: DINING_WALL_HEIGHT, style: 'hall' },

  // East wall (X = +7.5) with Restrooms door (-11.6..-9.8) & Kitchen door (-6.0..-4.2)
  { x1: 7.5, z1: -12.12, x2: 7.5, z2: -11.6, yMax: DINING_WALL_HEIGHT, style: 'hall' },
  { x1: 7.5, z1: -11.6, x2: 7.5, z2: -9.8, yMin: 2.5, yMax: DINING_WALL_HEIGHT, style: 'hall', noCollide: true },
  { x1: 7.5, z1: -9.8, x2: 7.5, z2: -6.0, yMax: DINING_WALL_HEIGHT, style: 'hall' },
  { x1: 7.5, z1: -6.0, x2: 7.5, z2: -4.2, yMin: 2.5, yMax: DINING_WALL_HEIGHT, style: 'hall', noCollide: true },
  { x1: 7.5, z1: -4.2, x2: 7.5, z2: -2.0, yMax: DINING_WALL_HEIGHT, style: 'hall' },

  // North wall (Z = -12.0) framing Show Stage (-4.5..4.5)
  { x1: -7.5, z1: -12.0, x2: -4.5, z2: -12.0, yMax: DINING_WALL_HEIGHT, style: 'hall' },
  { x1: 4.5, z1: -12.0, x2: 7.5, z2: -12.0, yMax: DINING_WALL_HEIGHT, style: 'hall' },

  // ================= SHOW STAGE (X: -4.5..4.5, Z: -16.2..-12.0) =================
  { x1: -4.5, z1: -16.2, x2: -4.5, z2: -12.0, yMax: DINING_WALL_HEIGHT, style: 'dark' },
  { x1: 4.5, z1: -16.2, x2: 4.5, z2: -12.0, yMax: DINING_WALL_HEIGHT, style: 'dark' },
  { x1: -4.62, z1: -16.2, x2: 4.62, z2: -16.2, yMax: DINING_WALL_HEIGHT, style: 'dark' },

  // ================= PIRATE COVE (X: -12.5..-7.5, Z: -9.0..-3.4) =================
  { x1: -12.5, z1: -9.0, x2: -7.5, z2: -9.0, style: 'dark' },
  { x1: -12.5, z1: -3.4, x2: -7.5, z2: -3.4, style: 'dark' },
  { x1: -12.5, z1: -9.12, x2: -12.5, z2: -3.28, style: 'dark' },

  // ================= BACKSTAGE / PARTS & SERVICE (X: -12.5..-7.5, Z: -14.2..-9.4) =================
  { x1: -12.5, z1: -14.2, x2: -7.5, z2: -14.2, style: 'dark' },
  { x1: -12.5, z1: -9.4, x2: -7.5, z2: -9.4, style: 'dark' },
  { x1: -12.5, z1: -14.32, x2: -12.5, z2: -9.28, style: 'dark' },
  { x1: -7.5, z1: -14.2, x2: -7.5, z2: -12.0, style: 'dark' },

  // ================= RESTROOMS (X: 7.5..13.0, Z: -14.2..-8.4) =================
  { x1: 7.5, z1: -14.2, x2: 13.0, z2: -14.2, style: 'tile' },
  { x1: 7.5, z1: -8.4, x2: 13.0, z2: -8.4, style: 'tile' },
  { x1: 13.0, z1: -14.32, x2: 13.0, z2: -8.28, style: 'tile' },
  { x1: 7.5, z1: -14.2, x2: 7.5, z2: -12.0, style: 'tile' },
  { x1: 7.5, z1: -9.8, x2: 7.5, z2: -8.4, style: 'tile' },
  // Divider wall inside restrooms with doorway
  { x1: 10.4, z1: -14.2, x2: 10.4, z2: -12.4, style: 'tile' },
  { x1: 10.4, z1: -10.8, x2: 10.4, z2: -8.4, style: 'tile' },

  // ================= KITCHEN (X: 7.5..13.0, Z: -7.8..-2.2) =================
  { x1: 7.5, z1: -7.8, x2: 13.0, z2: -7.8, style: 'tile' },
  { x1: 7.5, z1: -2.2, x2: 13.0, z2: -2.2, style: 'tile' },
  { x1: 13.0, z1: -7.92, x2: 13.0, z2: -2.08, style: 'tile' },
  { x1: 7.5, z1: -7.8, x2: 7.5, z2: -6.0, style: 'tile' },
  { x1: 7.5, z1: -4.2, x2: 7.5, z2: -2.2, style: 'tile' },
];

// Floor & Ceiling zones
export const FLOOR_ZONES = [
  { name: 'Office', x1: -2.5, z1: 8.0, x2: 2.5, z2: 12.2, h: WALL_HEIGHT, tileRepeat: 2.2 },
  { name: 'WestHall', x1: -5.2, z1: -2.0, x2: -2.4, z2: 12.2, h: WALL_HEIGHT, tileRepeat: 2.0 },
  { name: 'EastHall', x1: 2.4, z1: -2.0, x2: 5.2, z2: 12.2, h: WALL_HEIGHT, tileRepeat: 2.0 },
  { name: 'SupplyCloset', x1: -8.8, z1: 3.0, x2: -5.2, z2: 6.8, h: WALL_HEIGHT, tileRepeat: 1.5 },
  { name: 'DiningArea', x1: -7.5, z1: -12.0, x2: 7.5, z2: -2.0, h: DINING_WALL_HEIGHT, tileRepeat: 5.5 },
  { name: 'ShowStage', x1: -4.5, z1: -16.2, x2: 4.5, z2: -12.0, h: DINING_WALL_HEIGHT, tileRepeat: 3.2 },
  { name: 'PirateCove', x1: -12.5, z1: -9.0, x2: -7.5, z2: -3.4, h: WALL_HEIGHT, tileRepeat: 2.2 },
  { name: 'Backstage', x1: -12.5, z1: -14.2, x2: -7.5, z2: -9.4, h: WALL_HEIGHT, tileRepeat: 2.2 },
  { name: 'Restrooms', x1: 7.5, z1: -14.2, x2: 13.0, z2: -8.4, h: WALL_HEIGHT, tileRepeat: 2.5 },
  { name: 'Kitchen', x1: 7.5, z1: -7.8, x2: 13.0, z2: -2.2, h: WALL_HEIGHT, tileRepeat: 2.5 },
];

// Static furniture AABB colliders (tables, desks, stages, kitchen counters)
// Note: Stage & Pirate Stage are walkable platforms handled by floor height!
export const PROP_COLLIDERS = [
  // Office Desk
  { minX: -1.55, maxX: 1.55, minZ: 8.15, maxZ: 9.05, maxY: 0.9 },
  // Dining Tables (4 party tables)
  { minX: -3.15, maxX: -1.55, minZ: -9.6, maxZ: -7.5, maxY: 0.9 },
  { minX: 1.55, maxX: 3.15, minZ: -9.6, maxZ: -7.5, maxY: 0.9 },
  { minX: -3.15, maxX: -1.55, minZ: -5.8, maxZ: -3.7, maxY: 0.9 },
  { minX: 1.55, maxX: 3.15, minZ: -5.8, maxZ: -3.7, maxY: 0.9 },
  // Backstage workbench
  { minX: -12.3, maxX: -11.0, minZ: -13.2, maxZ: -10.4, maxY: 1.0 },
  // Kitchen counters & oven
  { minX: 11.7, maxX: 12.9, minZ: -7.6, maxZ: -2.4, maxY: 1.0 },
  { minX: 8.6, maxX: 10.8, minZ: -7.6, maxZ: -6.7, maxY: 1.0 },
  // Supply closet shelves
  { minX: -8.65, maxX: -7.85, minZ: 3.15, maxZ: 6.65, maxY: 1.8 },
];

// Walkable elevated platforms
export const ELEVATED_PLATFORMS = [
  { minX: -4.45, maxX: 4.45, minZ: -16.15, maxZ: -12.15, height: 0.48 }, // Show Stage
  { minX: -4.0, maxX: 4.0, minZ: -12.15, maxZ: -11.75, height: 0.30 },   // Stage step 2
  { minX: -4.0, maxX: 4.0, minZ: -11.75, maxZ: -11.35, height: 0.14 },   // Stage step 1
  { minX: -12.4, maxX: -8.7, minZ: -8.8, maxZ: -3.6, height: 0.36 },     // Pirate Cove stage
  { minX: -8.7, maxX: -8.25, minZ: -7.6, maxZ: -4.8, height: 0.18 },     // Pirate Cove step
];

// Security Cameras (11 authentic FNAF 1 cams)
export const CAMERAS = [
  { id: '1A', name: 'CAM 1A', labelRu: 'Сцена', labelEn: 'Show Stage', pos: [2.8, 3.05, -10.4], lookAt: [0, 1.35, -14.5], fov: 62, panAmp: 0.14, audioOnly: false, mapX: 46, mapY: 12 },
  { id: '1B', name: 'CAM 1B', labelRu: 'Обеденный зал', labelEn: 'Dining Area', pos: [-6.4, 3.15, -2.5], lookAt: [0.5, 1.1, -8.5], fov: 68, panAmp: 0.22, audioOnly: false, mapX: 42, mapY: 32 },
  { id: '1C', name: 'CAM 1C', labelRu: 'Пиратская бухта', labelEn: 'Pirate Cove', pos: [-7.7, 2.75, -4.1], lookAt: [-10.7, 1.2, -6.3], fov: 58, panAmp: 0.1, audioOnly: false, mapX: 24, mapY: 44 },
  { id: '5',  name: 'CAM 5',  labelRu: 'Закулисье', labelEn: 'Backstage', pos: [-7.9, 2.7, -9.8], lookAt: [-11.3, 1.2, -11.8], fov: 66, panAmp: 0.12, audioOnly: false, mapX: 16, mapY: 22 },
  { id: '7',  name: 'CAM 7',  labelRu: 'Туалеты', labelEn: 'Restrooms', pos: [7.8, 2.75, -9.0], lookAt: [10.8, 1.1, -11.6], fov: 65, panAmp: 0.16, audioOnly: false, mapX: 80, mapY: 25 },
  { id: '6',  name: 'CAM 6',  labelRu: 'Кухня (ТОЛЬКО АУДИО)', labelEn: 'Kitchen (AUDIO ONLY)', pos: [7.8, 2.75, -2.6], lookAt: [10.8, 1.1, -5.5], fov: 65, panAmp: 0.05, audioOnly: true, mapX: 78, mapY: 54 },
  { id: '3',  name: 'CAM 3',  labelRu: 'Кладовка', labelEn: 'Supply Closet', pos: [-5.5, 2.65, 3.4], lookAt: [-7.6, 1.0, 5.2], fov: 66, panAmp: 0.08, audioOnly: false, mapX: 25, mapY: 67 },
  { id: '2A', name: 'CAM 2A', labelRu: 'Западный коридор', labelEn: 'West Hall', pos: [-3.8, 2.75, -0.4], lookAt: [-3.8, 1.0, 7.5], fov: 64, panAmp: 0.08, audioOnly: false, mapX: 37, mapY: 67 },
  { id: '2B', name: 'CAM 2B', labelRu: 'Угол Зап. коридора', labelEn: 'W. Hall Corner', pos: [-4.8, 2.7, 11.8], lookAt: [-3.2, 1.2, 9.6], fov: 62, panAmp: 0.06, audioOnly: false, mapX: 37, mapY: 83 },
  { id: '4A', name: 'CAM 4A', labelRu: 'Восточный коридор', labelEn: 'East Hall', pos: [3.8, 2.75, -0.4], lookAt: [3.8, 1.0, 7.5], fov: 64, panAmp: 0.08, audioOnly: false, mapX: 61, mapY: 67 },
  { id: '4B', name: 'CAM 4B', labelRu: 'Угол Вост. коридора', labelEn: 'E. Hall Corner', pos: [4.8, 2.7, 11.8], lookAt: [3.2, 1.2, 9.6], fov: 62, panAmp: 0.06, audioOnly: false, mapX: 61, mapY: 83 },
];

// Waypoint Navigation Graph for real-time animatronic walking
export const NAV_NODES = {
  STAGE_FREDDY:     { x: 0.0,   y: 0.48, z: -14.3, room: '1A', neighbors: ['STAGE_FRONT'] },
  STAGE_BONNIE:     { x: -2.1,  y: 0.48, z: -13.9, room: '1A', neighbors: ['STAGE_FRONT'] },
  STAGE_CHICA:      { x: 2.1,   y: 0.48, z: -13.9, room: '1A', neighbors: ['STAGE_FRONT'] },
  STAGE_FRONT:      { x: 0.0,   y: 0.0,  z: -10.6, room: '1B', neighbors: ['STAGE_FREDDY', 'STAGE_BONNIE', 'STAGE_CHICA', 'DINING_NORTH_MID', 'DINING_NW', 'DINING_NE'] },
  DINING_NORTH_MID: { x: 0.0,   y: 0.0,  z: -10.3, room: '1B', neighbors: ['STAGE_FRONT', 'DINING_NW', 'DINING_NE', 'DINING_CENTER'] },
  DINING_NW:        { x: -4.8,  y: 0.0,  z: -10.3, room: '1B', neighbors: ['STAGE_FRONT', 'DINING_NORTH_MID', 'BACKSTAGE_DOOR', 'DINING_WEST_MID'] },
  DINING_NE:        { x: 4.8,   y: 0.0,  z: -10.3, room: '1B', neighbors: ['STAGE_FRONT', 'DINING_NORTH_MID', 'RESTROOM_DOOR', 'DINING_EAST_MID'] },
  DINING_WEST_MID:  { x: -4.8,  y: 0.0,  z: -6.6,  room: '1B', neighbors: ['DINING_NW', 'DINING_CENTER', 'PIRATE_EXIT', 'DINING_SW'] },
  DINING_CENTER:    { x: 0.0,   y: 0.0,  z: -6.6,  room: '1B', neighbors: ['DINING_NORTH_MID', 'DINING_WEST_MID', 'DINING_EAST_MID', 'DINING_SOUTH_MID'] },
  DINING_EAST_MID:  { x: 4.8,   y: 0.0,  z: -6.6,  room: '1B', neighbors: ['DINING_NE', 'DINING_CENTER', 'KITCHEN_DOOR', 'DINING_SE'] },
  DINING_SW:        { x: -4.3,  y: 0.0,  z: -3.0,  room: '1B', neighbors: ['DINING_WEST_MID', 'DINING_SOUTH_MID', 'WEST_HALL_N', 'PIRATE_EXIT'] },
  DINING_SOUTH_MID: { x: 0.0,   y: 0.0,  z: -3.0,  room: '1B', neighbors: ['DINING_CENTER', 'DINING_SW', 'DINING_SE'] },
  DINING_SE:        { x: 4.3,   y: 0.0,  z: -3.0,  room: '1B', neighbors: ['DINING_EAST_MID', 'DINING_SOUTH_MID', 'EAST_HALL_N'] },

  PIRATE_STAGE:     { x: -10.5, y: 0.36, z: -6.3,  room: '1C', neighbors: ['PIRATE_EXIT'] },
  PIRATE_EXIT:      { x: -6.6,  y: 0.0,  z: -6.3,  room: '1C', neighbors: ['PIRATE_STAGE', 'DINING_WEST_MID', 'DINING_SW'] },

  BACKSTAGE_DOOR:   { x: -6.6,  y: 0.0,  z: -10.8, room: '5',  neighbors: ['DINING_NW', 'BACKSTAGE_IN'] },
  BACKSTAGE_IN:     { x: -9.5,  y: 0.0,  z: -11.2, room: '5',  neighbors: ['BACKSTAGE_DOOR'] },

  RESTROOM_DOOR:    { x: 6.6,   y: 0.0,  z: -10.7, room: '7',  neighbors: ['DINING_NE', 'RESTROOM_IN'] },
  RESTROOM_IN:      { x: 9.4,   y: 0.0,  z: -11.0, room: '7',  neighbors: ['RESTROOM_DOOR'] },

  KITCHEN_DOOR:     { x: 6.6,   y: 0.0,  z: -5.1,  room: '6',  neighbors: ['DINING_EAST_MID', 'KITCHEN_IN'] },
  KITCHEN_IN:       { x: 9.8,   y: 0.0,  z: -5.0,  room: '6',  neighbors: ['KITCHEN_DOOR'] },

  WEST_HALL_N:      { x: -3.8,  y: 0.0,  z: -0.6,  room: '2A', neighbors: ['DINING_SW', 'WEST_HALL_MID'] },
  WEST_HALL_MID:    { x: -3.8,  y: 0.0,  z: 4.9,   room: '2A', neighbors: ['WEST_HALL_N', 'CLOSET_IN', 'WEST_HALL_S'] },
  CLOSET_IN:        { x: -6.8,  y: 0.0,  z: 4.9,   room: '3',  neighbors: ['WEST_HALL_MID'] },
  WEST_HALL_S:      { x: -3.6,  y: 0.0,  z: 9.6,   room: '2B', neighbors: ['WEST_HALL_MID', 'WEST_WINDOW', 'WEST_CORNER', 'OFFICE_LEFT_IN'] },
  WEST_WINDOW:      { x: -3.3,  y: 0.0,  z: 11.15, room: '2B', neighbors: ['WEST_HALL_S', 'WEST_CORNER'] },
  WEST_CORNER:      { x: -3.9,  y: 0.0,  z: 11.1,  room: '2B', neighbors: ['WEST_HALL_S', 'WEST_WINDOW'] },

  EAST_HALL_N:      { x: 3.8,   y: 0.0,  z: -0.6,  room: '4A', neighbors: ['DINING_SE', 'EAST_HALL_MID'] },
  EAST_HALL_MID:    { x: 3.8,   y: 0.0,  z: 4.9,   room: '4A', neighbors: ['EAST_HALL_N', 'EAST_HALL_S'] },
  EAST_HALL_S:      { x: 3.6,   y: 0.0,  z: 9.6,   room: '4B', neighbors: ['EAST_HALL_MID', 'EAST_WINDOW', 'EAST_CORNER', 'OFFICE_RIGHT_IN'] },
  EAST_WINDOW:      { x: 3.3,   y: 0.0,  z: 11.15, room: '4B', neighbors: ['EAST_HALL_S', 'EAST_CORNER'] },
  EAST_CORNER:      { x: 3.9,   y: 0.0,  z: 11.1,  room: '4B', neighbors: ['EAST_HALL_S', 'EAST_WINDOW'] },

  OFFICE_LEFT_IN:   { x: -1.4,  y: 0.0,  z: 9.6,   room: 'OFFICE', neighbors: ['WEST_HALL_S', 'OFFICE_CENTER'] },
  OFFICE_RIGHT_IN:  { x: 1.4,   y: 0.0,  z: 9.6,   room: 'OFFICE', neighbors: ['EAST_HALL_S', 'OFFICE_CENTER'] },
  OFFICE_CENTER:    { x: 0.0,   y: 0.0,  z: 10.6,  room: 'OFFICE', neighbors: ['OFFICE_LEFT_IN', 'OFFICE_RIGHT_IN'] },
};

// BFS shortest path over NAV_NODES
export function findPath(startId, goalId) {
  if (startId === goalId) return [goalId];
  const queue = [[startId]];
  const visited = new Set([startId]);
  while (queue.length > 0) {
    const path = queue.shift();
    const node = path[path.length - 1];
    const neighbors = NAV_NODES[node]?.neighbors || [];
    for (const next of neighbors) {
      if (visited.has(next)) continue;
      const nextPath = [...path, next];
      if (next === goalId) return nextPath;
      visited.add(next);
      queue.push(nextPath);
    }
  }
  return [startId];
}

export function findNearestNode(x, z) {
  let best = 'OFFICE_CENTER';
  let bestDist = Infinity;
  for (const [id, n] of Object.entries(NAV_NODES)) {
    const d = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  return best;
}

// Compute wall AABBs once for player collision
export function buildStaticColliders() {
  const boxes = [];
  const halfT = WALL_THICKNESS / 2;
  for (const w of WALL_SEGMENTS) {
    if (w.noCollide) continue;
    const minX = Math.min(w.x1, w.x2) - halfT;
    const maxX = Math.max(w.x1, w.x2) + halfT;
    const minZ = Math.min(w.z1, w.z2) - halfT;
    const maxZ = Math.max(w.z1, w.z2) + halfT;
    boxes.push({ minX, maxX, minZ, maxZ });
  }
  for (const p of PROP_COLLIDERS) {
    boxes.push({ minX: p.minX, maxX: p.maxX, minZ: p.minZ, maxZ: p.maxZ, isFurniture: true });
  }
  return boxes;
}
