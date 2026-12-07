// Sunset Strikers — everything the eye sees.
//
// One canvas, drawn fresh every frame: the arena and its crowd, the
// striped pitch with its markings, the two goals and their nets, the
// players and the ball (with a shadow that stays on the grass while a
// shot rises), the scoreboard and clock, and the title, goal and
// full-time screens. Nothing here changes the match; it only shows it.

import { VIEW, PITCH, GOAL, PLAYER_RADIUS, BALL_RADIUS, TEAMS, MATCH_SECONDS } from './config.js';
import { clockText, matchWinner } from './world.js';

// Colours for the arena: a warm evening sky above the stands, dark
// boards around the pitch, green stripes on the grass.
const ARENA = {
  sky: '#1b2a4a',
  standTop: '#232c3d',
  standBottom: '#1a2230',
  board: '#0e1420',
  grassA: '#3da35a',
  grassB: '#35924f',
  line: 'rgba(255,255,255,0.92)',
  net: 'rgba(255,255,255,0.55)',
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const renderer = {
    draw(world) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      drawArena(world);
      drawPitch();
      drawGoals(world);
      drawPlayers(world);
      drawBall(world);
      drawConfetti(world);
      drawScoreboard(world);
      drawBanner(world);
      if (world.phase === 'title') drawTitle(world);
      if (world.phase === 'fulltime') drawFullTime(world);
      if (world.paused && world.phase === 'play') drawPaused();
      drawHints(world);
    },
  };

  // The stands, the crowd dots and the boards around the pitch.
  function drawArena(world) {
    ctx.fillStyle = ARENA.sky;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = ARENA.standTop;
    ctx.fillRect(0, 0, VIEW.width, 100);
    ctx.fillStyle = ARENA.standBottom;
    ctx.fillRect(0, 626, VIEW.width, 94);
    // Floodlight glow at the top corners.
    const glow = ctx.createRadialGradient(90, 20, 10, 90, 20, 260);
    glow.addColorStop(0, 'rgba(255,240,180,0.28)');
    glow.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 360, 160);
    const glow2 = ctx.createRadialGradient(1190, 20, 10, 1190, 20, 260);
    glow2.addColorStop(0, 'rgba(255,240,180,0.28)');
    glow2.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(920, 0, 360, 160);

    // The crowd: dots that bob when the crowd is excited.
    for (const dot of world.crowd) {
      const bob = world.crowdExcite > 0
        ? Math.sin(world.elapsed * dot.bobSpeed + dot.bob) * 3 * world.crowdExcite
        : 0;
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y + bob, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Boards between the stands and the pitch.
    ctx.fillStyle = ARENA.board;
    ctx.fillRect(0, 100, VIEW.width, 10);
    ctx.fillRect(0, 610, VIEW.width, 16);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ SUNSET STRIKERS · HARBOR CUP FINAL ★', VIEW.width / 2, 636 - 20 + 8);
    ctx.fillStyle = ARENA.board;
    ctx.fillRect(0, 626, VIEW.width, 2);
  }

  // Mowing stripes and every line the game needs.
  function drawPitch() {
    const stripes = 11;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? ARENA.grassA : ARENA.grassB;
      ctx.fillRect(
        PITCH.x + (PITCH.width / stripes) * i,
        PITCH.y,
        PITCH.width / stripes + 1,
        PITCH.height,
      );
    }
    ctx.strokeStyle = ARENA.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    dot(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
    // Penalty boxes, goal areas and spots, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(x0, PITCH.y + 115, 148 * dir, 270);
      ctx.strokeRect(x0, PITCH.y + 185, 62 * dir, 130);
      dot(x0 + dir * 104, PITCH.y + PITCH.height / 2);
    }
    // Corner arcs, drawn properly: a quarter circle at each corner.
    ctx.beginPath();
    ctx.arc(PITCH.x, PITCH.y, 16, 0, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width, PITCH.y, 16, Math.PI / 2, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x, PITCH.y + PITCH.height, 16, -Math.PI / 2, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width, PITCH.y + PITCH.height, 16, Math.PI, Math.PI * 1.5);
    ctx.stroke();
    function dot(x, y) {
      ctx.fillStyle = ARENA.line;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Two goals: white posts, a net drawn as a loose grid, and a glow
  // on the goal that has just been scored in.
  function drawGoals(world) {
    const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
    const mouthBottom = mouthTop + GOAL.mouth;
    for (const side of ['left', 'right']) {
      const x0 = side === 'left' ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 'left' ? -1 : 1;
      const netX = x0 + dir * GOAL.depth;
      // Net: a pale box with a grid.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(Math.min(x0, netX), mouthTop, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = ARENA.net;
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= GOAL.depth; gx += 8) {
        ctx.beginPath();
        ctx.moveTo(x0 + dir * gx, mouthTop);
        ctx.lineTo(x0 + dir * gx, mouthBottom);
        ctx.stroke();
      }
      for (let gy = mouthTop; gy <= mouthBottom; gy += 12) {
        ctx.beginPath();
        ctx.moveTo(x0, gy);
        ctx.lineTo(netX, gy);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x0, mouthTop);
      ctx.lineTo(x0, mouthBottom);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x0, mouthTop, 5, 0, Math.PI * 2);
      ctx.arc(x0, mouthBottom, 5, 0, Math.PI * 2);
      ctx.fill();
      // A fresh goal flashes its net gold.
      if (world.goalFlash > 0 && world.goalFlashTeam) {
        const scoredLeft = world.goalFlashTeam === 'away';
        if ((side === 'left') === scoredLeft) {
          ctx.fillStyle = `rgba(255,209,102,${0.35 * world.goalFlash})`;
          ctx.fillRect(Math.min(x0, netX), mouthTop, GOAL.depth, GOAL.mouth);
        }
      }
    }
    if (world.goalFlash > 0) world.goalFlash = Math.max(0, world.goalFlash - 0.008);
  }

  // Players: shadow, shirt, shorts, head, number, and a gold ring
  // plus a stamina bar for the one you control.
  function drawPlayers(world) {
    const sorted = [...world.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      const team = TEAMS[p.team];
      // Shadow on the grass.
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, PLAYER_RADIUS * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      // The controlled player gets a gold ring and a direction arrow.
      if (p === world.controlled && world.phase === 'play') {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_RADIUS + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 16);
        ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 26);
        ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 26);
        ctx.closePath();
        ctx.fill();
      }
      // Body: shirt circle with a darker trim, then shorts and head.
      ctx.fillStyle = team.shirt;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.shirtDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS - 1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = team.shorts;
      ctx.beginPath();
      ctx.arc(p.x, p.y + 6, 6, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = p.skin;
      ctx.beginPath();
      ctx.arc(p.x + p.facing * 3, p.y - 4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      // Shirt number, small but readable.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.number), p.x, p.y + 1);
      ctx.textBaseline = 'alphabetic';
      // Stamina bar over the controlled player.
      if (p === world.controlled && world.phase === 'play') {
        const w = 34;
        const frac = p.stamina / 100;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(p.x - w / 2, p.y - PLAYER_RADIUS - 12, w, 5);
        ctx.fillStyle = frac > 0.35 ? '#06d6a0' : '#ef476f';
        ctx.fillRect(p.x - w / 2 + 1, p.y - PLAYER_RADIUS - 11, (w - 2) * frac, 3);
      }
    }
  }

  // The ball: its shadow stays on the grass while the ball itself
  // rises on a shot, so a chip reads at a glance. A little spin.
  function drawBall(world) {
    const ball = world.ball;
    const lift = ball.z * 0.55;
    const scale = 1 + ball.z / 500;
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL_RADIUS - 1, BALL_RADIUS * (1 - ball.z / 900), BALL_RADIUS * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - lift;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL_RADIUS * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL_RADIUS * scale, 0, Math.PI * 2);
    ctx.stroke();
    // Pentagon spots that rotate with the ball's spin.
    ctx.fillStyle = '#222222';
    for (let i = 0; i < 3; i++) {
      const a = ball.spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 3.4 * scale, by + Math.sin(a) * 3.4 * scale, 1.8 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(ball.x, by, 1.6 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Confetti pieces from a goal celebration.
  function drawConfetti(world) {
    for (const piece of world.confetti) {
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.rot);
      ctx.globalAlpha = Math.max(0, Math.min(1, piece.life));
      ctx.fillStyle = piece.color;
      ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // The scoreboard: a dark pill at the top with both teams, the score
  // and the clock in the middle.
  function drawScoreboard(world) {
    const cx = VIEW.width / 2;
    const w = 430;
    const h = 46;
    const y = 12;
    ctx.fillStyle = 'rgba(10,14,24,0.88)';
    roundRect(cx - w / 2, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    roundRect(cx - w / 2, y, w, h, 10);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = TEAMS.home.shirt;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('FOX', cx - 168, y + h / 2);
    ctx.fillStyle = TEAMS.away.shirt;
    ctx.fillText('HER', cx + 168, y + h / 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`${world.score.home}  –  ${world.score.away}`, cx - 58, y + h / 2 + 1);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 22px "SF Mono", ui-monospace, monospace';
    ctx.fillText(clockText(world), cx + 62, y + h / 2 + 1);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('HARBOR CUP FINAL', cx, y + h + 12);
    ctx.textBaseline = 'alphabetic';
  }

  // A big centre banner: GOAL!, KICK OFF, THROW-IN, GOAL KICK. Only
  // during play: the title and full-time screens have their own text.
  function drawBanner(world) {
    if (!world.banner || world.bannerTimer <= 0) return;
    if (world.phase === 'title' || world.phase === 'fulltime') return;
    const alpha = Math.min(1, world.bannerTimer * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(10,14,24,0.85)';
    ctx.strokeText(world.banner, VIEW.width / 2, 330);
    ctx.fillStyle = world.banner === 'GOAL!' ? '#ffd166' : '#ffffff';
    ctx.fillText(world.banner, VIEW.width / 2, 330);
    if (world.banner === 'GOAL!' && world.celebrateScorer) {
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(
        `${TEAMS[world.celebrateScorer].name} score! ${world.score.home} – ${world.score.away}`,
        VIEW.width / 2, 380,
      );
    }
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
  }

  // The title screen: the game's name over the lined-up teams.
  function drawTitle(world) {
    ctx.fillStyle = 'rgba(8,12,22,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 76px system-ui, sans-serif';
    ctx.fillText('SUNSET STRIKERS', VIEW.width / 2, 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Ember Foxes  vs  Azure Herons', VIEW.width / 2, 272);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Harbor Cup Final · 5-a-side · 2-minute match', VIEW.width / 2, 306);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 22px system-ui, sans-serif';
    const blink = Math.sin(world.elapsed * 4) > -0.4;
    if (blink) ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 380);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Move: WASD / Arrows · Sprint: Shift · Pass: Space or click · Shoot: X · Tackle: C · Pause: P', VIEW.width / 2, 440);
    ctx.fillText('Passing, pressing and stamina win matches — shape the move, don’t chase the ball.', VIEW.width / 2, 470);
  }

  // The full-time screen: the final score and who lifted the cup.
  function drawFullTime(world) {
    ctx.fillStyle = 'rgba(8,12,22,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const winner = matchWinner(world);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW.width / 2, 230);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(
      `${TEAMS.home.name} ${world.score.home} – ${world.score.away} ${TEAMS.away.name}`,
      VIEW.width / 2, 300,
    );
    ctx.font = 'bold 26px system-ui, sans-serif';
    if (winner === 'draw') {
      ctx.fillStyle = '#ffffff';
      ctx.fillText('It ends level — a draw under the lights.', VIEW.width / 2, 352);
    } else {
      ctx.fillStyle = TEAMS[winner].shirt;
      ctx.fillText(`🏆 ${TEAMS[winner].name} lift the Harbor Cup!`, VIEW.width / 2, 352);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(
      `Passes ${world.stats.passes} · Shots ${world.stats.shots} · Tackles ${world.stats.tackles} · Goals ${world.stats.goals}`,
      VIEW.width / 2, 396,
    );
    const blink = Math.sin(world.elapsed * 4) > -0.4;
    if (blink) {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('Press R to play again', VIEW.width / 2, 448);
    }
  }

  // A dimmed pause overlay.
  function drawPaused() {
    ctx.fillStyle = 'rgba(8,12,22,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW.width / 2, 340);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to resume', VIEW.width / 2, 384);
  }

  // The control hints along the bottom, only while playing. A dark
  // pill behind them keeps the text readable over the crowd.
  function drawHints(world) {
    if (world.phase !== 'play' || world.paused) return;
    const text = 'WASD move · Shift sprint · Space pass · X shoot · C tackle · Click pitch to pass there · P pause';
    ctx.font = '13px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 24;
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    roundRect((VIEW.width - w) / 2, 694, w, 20, 10);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(text, VIEW.width / 2, 708);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return renderer;
}
