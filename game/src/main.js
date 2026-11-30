// Ember Isle's entry point: wires the world, the input and the renderer together.
// With ?shot=<scene> it stages that screenshot scene and draws one frame; otherwise it
// runs the title screen, the game loop (fixed-step simulation, render each frame) and
// the game-over screen.
import { FIELD, STEP } from './config.js';
import { createInput } from './input.js';
import { drawGame, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { playBuild, playChop, playDawn, playEat, playHurt, playPickup, playWolfDown } from './sound.js';
import { createWorld, EVENT_BUILD, EVENT_CHOP, EVENT_EAT, EVENT_HURT, EVENT_PICKUP, EVENT_WOLF_DOWN } from './world.js';

const canvas = document.getElementById('game');
canvas.width = FIELD.width;
canvas.height = FIELD.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isInteger(seedParam) && seedParam > 0 ? seedParam : (Date.now() % 90000) + 1;

const shot = params.get('shot');
if (shot !== null) {
  const world = createWorld(seed);
  const staged = stageShot(shot, world);
  drawGame(ctx, world.state, staged.screen, 1400);
  status.textContent = `Ember Isle screenshot scene: ${shot}`;
  window.__shotReady = true;
} else {
  const input = createInput(canvas);
  let world = createWorld(seed);
  let screen = SCREEN_TITLE;
  let lastDay = world.state.day;
  let accumulator = 0;
  let lastTime = performance.now();

  function playEvents(events) {
    if (events & EVENT_CHOP) playChop();
    if (events & EVENT_PICKUP) playPickup();
    if (events & EVENT_EAT) playEat();
    if (events & EVENT_BUILD) playBuild();
    if (events & EVENT_HURT) playHurt();
    if (events & EVENT_WOLF_DOWN) playWolfDown();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - lastTime) / 1000;
    lastTime = now;
    if (dt > 0.25) dt = 0.25;
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE) {
      // The island idles behind the title: time passes, nothing hunts yet.
      world.step(STEP, { moveX: 0, moveY: 0 });
      if (actions.start) {
        // The title world is only scenery; the run itself starts from a fresh island.
        world = createWorld(seed);
        lastDay = world.state.day;
        screen = SCREEN_PLAY;
      }
    } else if (screen === SCREEN_PLAY) {
      accumulator += dt;
      let first = true;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const axes = input.moveAxes();
        const events = world.step(STEP, {
          moveX: axes.x,
          moveY: axes.y,
          aimX: input.aim.x,
          aimY: input.aim.y,
          swing: input.swinging(),
          gather: first && actions.gather,
          eat: first && actions.eat,
          buildFire: first && actions.buildFire,
          buildWall: first && actions.buildWall,
        });
        first = false;
        playEvents(events);
        if (world.state.day !== lastDay) {
          lastDay = world.state.day;
          playDawn();
        }
        if (world.state.over) {
          screen = SCREEN_OVER;
          break;
        }
      }
    } else if (screen === SCREEN_OVER && actions.restart) {
      world = createWorld((Date.now() % 90000) + 1);
      lastDay = world.state.day;
      accumulator = 0;
      screen = SCREEN_PLAY;
    }
    drawGame(ctx, world.state, screen, now);
    const s = world.state;
    status.textContent = `Day ${s.day}. Health ${Math.ceil(s.player.hp)}, hunger ${Math.ceil(s.player.hunger)}. Wood ${s.inv.wood}, stone ${s.inv.stone}, berries ${s.inv.berry}, meat ${s.inv.meat}.`;
  }
  requestAnimationFrame(frame);
}
