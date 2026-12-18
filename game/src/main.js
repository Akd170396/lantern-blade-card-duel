// main.js — input (mouse + keyboard), turn flow, overlays and screenshot states.

import { LANES } from './cards.js';
import {
  canPlay, drawTo, keeperTurn, newMatch, playCard, resolveRound, startRound,
} from './state.js';
import {
  floatDamage, renderAll, renderTitleFan, showBanner, showToast,
} from './render.js';
import {
  isMuted, playCardSound, playCrown, playDefeat, playDenied, playKeeperSound,
  playLaneLose, playLaneWin, playSelect, playVictory, setMuted,
} from './audio.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

let state = newMatch(seed);

function render() { renderAll(state, { onCard: selectCard, onLane: playSelectedToLane }); }

function selectCard(index) {
  if (state.phase !== 'play') return;
  const card = state.player.hand[index];
  if (!card) return;
  if (!canPlay(state, card)) {
    showToast(`${card.name} costs ${card.cost} — you have ${state.energy} energy.`);
    playDenied();
    return;
  }
  state.selected = state.selected === index ? -1 : index;
  playSelect();
  render();
}

function playSelectedToLane(laneIndex) {
  if (state.phase !== 'play') return;
  if (state.selected < 0) {
    showToast('Select a card from your hand first (keys 1–5).');
    return;
  }
  const card = state.player.hand[state.selected];
  const event = playCard(state, 'player', state.selected, laneIndex);
  playCardSound();
  const notes = [];
  if (card.suit === LANES[laneIndex]) notes.push('suit match +2');
  if (event.healed) notes.push(`healed ${event.healed}`);
  if (event.drew) notes.push('drew a card');
  if (event.guarded) notes.push('guard raised');
  showToast(`${card.name} → ${LANES[laneIndex]} lane${notes.length ? ` · ${notes.join(' · ')}` : ''}`);
  render();
}

function endTurn() {
  if (state.phase !== 'play') return;
  state.phase = 'keeper';
  state.selected = -1;
  state.intent = 'the Keeper makes its move…';
  render();
  const plays = keeperTurn(state);
  plays.forEach((event, i) => {
    setTimeout(() => {
      playKeeperSound();
      showToast(`Keeper plays ${event.card.name} → ${LANES[event.laneIndex]} lane`);
      render();
    }, 450 * (i + 1));
  });
  setTimeout(resolveAndAdvance, 450 * (plays.length + 1) + 350);
}

function resolveAndAdvance() {
  state.phase = 'resolve';
  render();
  const { results, crown } = resolveRound(state);
  results.forEach((result, laneIndex) => {
    setTimeout(() => {
      if (result.side === 'player') {
        floatDamage(laneIndex, `−${result.damage} 🔥`, 'good');
        playLaneWin();
      } else if (result.side === 'keeper') {
        floatDamage(laneIndex, `−${result.damage} 🔥`, 'bad');
        playLaneLose();
      } else {
        floatDamage(laneIndex, '⚖ tied', 'tie');
      }
      render();
    }, 420 * laneIndex);
  });
  setTimeout(() => {
    if (crown === 'player') { showBanner('♛ Crown is yours!'); playCrown(); }
    else if (crown === 'keeper') { showBanner('♛ Keeper takes the crown', 'bad'); }
    render();
  }, 420 * 3 + 150);
  setTimeout(() => {
    if (state.winner) showEndScreen();
    else {
      startRound(state);
      showBanner(`Round ${state.round} — ${state.maxEnergy} energy`);
      render();
    }
  }, 420 * 3 + 1750);
}

function spawnEmbers(count = 46) {
  for (let i = 0; i < count; i++) {
    const ember = document.createElement('div');
    ember.className = 'ember';
    const size = 4 + Math.random() * 8;
    ember.style.width = `${size}px`;
    ember.style.height = `${size}px`;
    ember.style.left = `${Math.random() * 100}vw`;
    ember.style.bottom = `${Math.random() * 18}vh`;
    ember.style.animationDuration = `${2.2 + Math.random() * 2.4}s`;
    document.body.appendChild(ember);
    setTimeout(() => ember.remove(), 5200);
  }
}

function showEndScreen() {
  const won = state.winner === 'player';
  const end = $('end-screen');
  end.classList.remove('hidden');
  end.querySelector('.end-card').classList.toggle('lost', !won);
  $('end-kicker').textContent = won ? 'THE KEEPER\u2019S LANTERN GOES DARK' : 'YOUR LANTERN FLICKERS OUT';
  $('end-title').textContent = won ? 'Victory!' : 'Defeat';
  $('end-sub').textContent = won
    ? `You took the duel ${state.player.crowns} crowns to ${state.keeper.crowns}, with ${Math.max(0, state.player.life)} lantern light to spare. The table is yours.`
    : `The Keeper holds the table ${state.keeper.crowns} crowns to ${state.player.crowns}. Study its intent line, counter its favourite lane, and duel again.`;
  $('end-stats').innerHTML = `
    <div><b>${state.round}</b><span>rounds</span></div>
    <div><b>${state.stats.cardsPlayed}</b><span>cards played</span></div>
    <div><b>${state.stats.lanesWon}</b><span>lanes won</span></div>
    <div><b>${state.stats.damageDealt}</b><span>damage dealt</span></div>
    <div><b>${state.stats.biggestLane}</b><span>biggest lane</span></div>`;
  if (won) { playVictory(); spawnEmbers(); } else playDefeat();
  render();
}

function beginDuel() {
  $('title-screen').classList.add('hidden');
  $('end-screen').classList.add('hidden');
  startRound(state);
  showBanner(`Round 1 — win two lanes for the crown`);
  render();
}

function newDuel(toTitle = false) {
  state = newMatch(Math.floor(Math.random() * 1e9));
  $('end-screen').classList.add('hidden');
  $('title-screen').classList.toggle('hidden', !toTitle);
  if (toTitle) { renderTitleFan(state.player.hand); render(); }
  else beginDuel();
}

// ---- deterministic screenshot states (?shot=title|play|win|loss&seed=n) ----
function setupShot() {
  renderTitleFan(state.player.hand);
  if (shot === 'title') { render(); return; }
  $('title-screen').classList.add('hidden');
  startRound(state);
  // A lively mid-duel table: both sides committed across all three lanes.
  state.round = 3;
  state.maxEnergy = 5;
  state.player.life = 19;
  state.keeper.life = 15;
  state.player.crowns = 1;
  state.keeper.crowns = 1;
  const playFrom = (side, laneIndex, energy) => {
    const index = state[side].hand.findIndex((c) => c.cost <= energy);
    if (index >= 0) playCard(state, side, index, laneIndex);
  };
  playFrom('player', 0, 5); playFrom('player', 1, 5); playFrom('player', 2, 5);
  playFrom('keeper', 0, 5); playFrom('keeper', 2, 5); playFrom('keeper', 1, 5);
  drawTo(state.player, 5);
  drawTo(state.keeper, 5);
  state.energy = 4;
  state.intent = 'the Keeper eyes the Ember lane…';
  state.stats = { cardsPlayed: 11, lanesWon: 5, damageDealt: 17, biggestLane: 13 };
  if (shot === 'play') {
    state.selected = state.player.hand.findIndex((c) => c.cost <= state.energy);
    render(); return;
  }
  if (shot === 'win') {
    state.player.crowns = 3; state.keeper.life = 4; state.winner = 'player'; state.phase = 'over';
    showEndScreen(); spawnEmbers(30); return;
  }
  if (shot === 'loss') {
    state.keeper.crowns = 3; state.player.life = 3; state.winner = 'keeper'; state.phase = 'over';
    showEndScreen(); return;
  }
  render();
}

// ---- wiring ----
$('start-btn').addEventListener('click', beginDuel);
$('again-btn').addEventListener('click', () => newDuel(false));
$('restart-btn').addEventListener('click', () => newDuel(false));
$('end-turn').addEventListener('click', endTurn);
$('help-btn').addEventListener('click', () => $('help-screen').classList.remove('hidden'));
$('help-close').addEventListener('click', () => $('help-screen').classList.add('hidden'));
$('sound-btn').addEventListener('click', () => {
  setMuted(!isMuted());
  $('sound-btn').textContent = isMuted() ? '♪ Sound off' : '♪ Sound on';
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key >= '1' && key <= '5') selectCard(Number(key) - 1);
  else if (key === 'q') playSelectedToLane(0);
  else if (key === 'w') playSelectedToLane(1);
  else if (key === 'e') playSelectedToLane(2);
  else if (key === 'enter') {
    if (!$('title-screen').classList.contains('hidden')) beginDuel();
    else endTurn();
  } else if (key === ' ') {
    event.preventDefault();
    if (!$('title-screen').classList.contains('hidden')) beginDuel();
    else if (state.phase === 'over') newDuel(true);
  } else if (key === 'r') newDuel(false);
  else if (key === 'h') $('help-screen').classList.toggle('hidden');
  else if (key === 'm') $('sound-btn').click();
  else if (key === 'escape') $('help-screen').classList.add('hidden');
});

setupShot();
