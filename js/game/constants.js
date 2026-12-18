// Core numbers for Boom Buddies. Time is in ticks (60 per second).
export const W = 15, H = 13;
export const TPS = 60;
export const FLOOR = 0, WALL = 1, BRICK = 2, BLOCK = 3;
export const FUSE = 150;          // 2.5 s
export const FLAME_T = 30;        // 0.5 s
export const ROUND_T = 120 * TPS; // 2:00, then the deathmatch: the walls close in
export const HURRY_T = 10 * TPS;  // warning before the deathmatch
export const CLOSE_EVERY = 14;    // ticks between falling blocks (the whole board takes about 26 s)
export const GRACE_T = 90;        // wait before declaring the round result
export const INVULN_T = 60;       // 1 s after the shield breaks or the animal is lost
export const SHIELD_T = 30 * TPS; // a shield fades after 30 s
export const SHIELD_WARN = 5 * TPS; // and blinks for the last 5
export const PET_SPEED_LVL = 5;   // riding is as fast as 5 speed upgrades
export const PET_COLORS = 5;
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
// Chance per brick, in 100ths: bomb, fire, speed, kick 1 in 10 each; shield 1 in 20; gun and animal 1 in 25 each.
export const ITEM_WEIGHTS = [['bomb', 10], ['fire', 10], ['speed', 10], ['kick', 10], ['shield', 5], ['gun', 4], ['pet', 4]];
export const ITEM_CHANCE = 53 / 100;
export const SPAWNS = [[1, 1], [13, 1], [1, 11], [13, 11]];
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const ACT_BUFFER = 9;       // ticks an early press of the bomb button is remembered
