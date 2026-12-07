// Sunset Strikers — tuning, teams and pitch geometry.
// Every number that shapes how the game feels lives here, so the other
// modules can stay about behaviour instead of magic constants.

export const VIEW = { width: 1280, height: 720 };

// The pitch sits inside the arena stands. Goals sit just outside the
// touchlines at each end; GOAL_DEPTH is how far the net sticks out.
export const PITCH = { x: 90, y: 110, width: 1100, height: 500 };
export const GOAL = { mouth: 150, depth: 34 };

// One half, two minutes on the clock. Short enough to finish, long
// enough for a comeback.
export const MATCH_SECONDS = 120;

// Player and ball sizes, in pitch pixels.
export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 7;

// Movement, in pixels per second.
export const WALK_SPEED = 172;
export const SPRINT_SPEED = 244;
export const AI_SPEED = 168;
export const GK_SPEED = 205;

// Stamina: sprinting drains it, walking and standing refill it. Below
// the floor a player cannot sprint, so shaping a move beats chasing.
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 24;
export const STAMINA_REGEN = 15;
export const STAMINA_SPRINT_FLOOR = 18;

// Ball: how fast it travels and how quickly it slows down.
export const PASS_SPEED = 540;
export const SHOT_SPEED = 820;
export const SHOT_LIFT = 300;
export const CLEAR_SPEED = 640;
export const BALL_FRICTION = 1.15;
export const BALL_STOP = 12;
export const GRAVITY = 900;

// How close a player must be to trap a loose ball, and how far a
// tackle reaches.
export const TRAP_RADIUS = 26;
export const TACKLE_RADIUS = 36;
export const TACKLE_COOLDOWN = 1.6;

// A goal celebration lasts this long before the conceding team kicks off.
export const CELEBRATION_SECONDS = 2.6;
export const RESTART_FREEZE = 0.9;

// The two teams. Original names, original kits.
export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Foxes',
    short: 'FOX',
    shirt: '#ff5a3c',
    shirtDark: '#c93318',
    shorts: '#fff3e0',
    socks: '#ff5a3c',
    skin: ['#f2c89b', '#c98d5f', '#8a5a3b'],
    attacks: 1, // home attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Azure Herons',
    short: 'HER',
    shirt: '#2f7fe0',
    shirtDark: '#1d5cb0',
    shorts: '#e8f2ff',
    socks: '#2f7fe0',
    skin: ['#f2c89b', '#c98d5f', '#8a5a3b'],
    attacks: -1, // away attacks the left-hand goal
  },
};

// Starting spots as fractions of the pitch, from each team's own
// goalmouth towards the opponent's. 5-a-side: keeper, two defenders,
// a midfielder and a striker.
export const FORMATION = [
  { role: 'gk', x: 0.045, y: 0.5 },
  { role: 'df', x: 0.26, y: 0.27 },
  { role: 'df', x: 0.26, y: 0.73 },
  { role: 'mf', x: 0.5, y: 0.5 },
  { role: 'fw', x: 0.7, y: 0.5 },
];

export const SHIRT_NUMBERS = {
  home: [1, 4, 5, 8, 9],
  away: [1, 2, 3, 7, 10],
};

// Crowd colours for the stands, picked from a warm evening palette.
export const CROWD_COLORS = [
  '#ffd166', '#ef476f', '#06d6a0', '#f8f9fa', '#ff9f1c',
  '#8ecae6', '#fb8500', '#e0aaff', '#caffbf', '#ffc6ff',
];

// Where the ball restarts after it leaves play: a throw-in from the
// nearest touchline, or a goal kick from the keeper's box.
export const THROW_IN_SPOT_MARGIN = 14;
