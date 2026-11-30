// Ember Isle tuning: every number the rules and the renderer share. The island is a fixed
// 1280x720 logical area; the renderer scales it to the window, so nothing depends on screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds in one full day-and-night cycle. Dawn is at phase 0, dusk at 0.55, deep night after 0.68. */
export const DAY_SECONDS = 96;
export const PHASE_DUSK = 0.55;
export const PHASE_NIGHT = 0.68;
export const PHASE_DAWN = 0.97;

export const PLAYER = {
  radius: 15,
  speed: 215,
  maxHp: 100,
  maxHunger: 100,
  swingSeconds: 0.38,
  reach: 52,
};

/** Hunger points lost per second; starving (hunger 0) then costs health instead. */
export const HUNGER_PER_SECOND = 0.62;
export const STARVE_HP_PER_SECOND = 2.6;
/** Health regained per second while resting inside a campfire's light with food in your belly. */
export const REST_HP_PER_SECOND = 3.2;
export const FIRE_LIGHT_RADIUS = 118;

export const COST_CAMPFIRE = { wood: 5, stone: 3 };
export const COST_WALL = { wood: 2 };

export const TREE_HITS = 3;
export const TREE_WOOD = 3;
export const ROCK_HITS = 4;
export const ROCK_STONE = 3;
export const BUSH_BERRIES = 2;
export const BERRY_HUNGER = 18;
export const MEAT_HUNGER = 45;

export const WOLF = {
  radius: 16,
  speed: 97,
  hp: 3,
  biteDamage: 5,
  biteSeconds: 1.0,
  /** A wolf's first bite is telegraphed: it lunges, waits this long, then bites.
      Night 1 already sends up to 3 wolves at once, so the first bite should never
      land in the same instant a wolf reaches the player. */
  firstBiteDelay: 0.6,
  /** Wolves will not cross into a campfire's light. */
  fearRadius: FIRE_LIGHT_RADIUS,
};
