// Core numbers for Boom Buddies. Time is in ticks (60 per second).
export const W = 15, H = 13;
export const TPS = 60;
export const FLOOR = 0, WALL = 1, BRICK = 2, BLOCK = 3;
export const FUSE = 150;          // 2.5 s
export const FLAME_T = 30;        // 0.5 s
export const ROUND_T = 180 * TPS; // 3:00
export const OVERTIME_T = 30 * TPS; // 0:30
export const CLOSE_EVERY = 8;     // ticks between falling blocks
export const GRACE_T = 90;        // wait before declaring the round result
export const INVULN_T = 60;       // 1 s after the shield breaks
export const BASE_SPEED = 0.055;  // tiles per tick
export const SPEED_STEP = 0.013;
export const MAX_SPEED_LVL = 3;
export const START_RANGE = 2;
export const GUN_SHOTS = 2;
export const GUN_COOLDOWN = 18; // ticks between two gun shots
export const BULLET_SPEED = 0.17;    // about 10 squares a second: from a few squares away you can still step aside
export const KICK_SPEED = 0.16;
export const CONVEYOR_SPEED = 0.025;
export const JUMP_T = 24;
export const WAVE_EVERY = 20 * TPS;
export const WAVE_WARN = 4 * TPS; // long enough to get out of the way
export const WAVE_ROWS = 2;       // how many lines of squares a wave floods
export const VENT_CYCLE = 6 * TPS;
export const VENT_WARN = 150;     // 2.5 s of warning before a vent erupts
export const ITEM_CHANCE = 1 / 3;
export const ITEM_WEIGHTS = [['bomb', 20], ['fire', 20], ['speed', 20], ['kick', 20], ['shield', 10], ['gun', 10]];
export const SPAWNS = [[1, 1], [13, 1], [1, 11], [13, 11]];
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const ACT_BUFFER = 9;       // ticks an early press of the bomb button is remembered
