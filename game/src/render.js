// render.js — DOM rendering: card faces, lanes, hands, life bars and crowns.

import { ABILITIES, LANES, SUITS } from './cards.js';
import { START_LIFE, cardPower, lanePower } from './state.js';

const $ = (id) => document.getElementById(id);

export function cardFace(card, { mini = false, effective = null } = {}) {
  const suit = SUITS[card.suit];
  const ability = ABILITIES[card.ability];
  const el = document.createElement('div');
  el.className = `card suit-${card.suit}${mini ? ' mini' : ''}`;
  el.style.setProperty('--suit', suit.color);
  el.style.setProperty('--suit-deep', suit.deep);
  const power = effective === null ? card.power : effective;
  const boosted = effective !== null && effective !== card.power;
  el.innerHTML = `
    <div class="card-top">
      <span class="card-cost" title="Energy cost">${card.cost}</span>
      <span class="card-suit">${suit.glyph}</span>
    </div>
    <div class="card-art"><span class="card-glyph">${card.glyph}</span><span class="card-glyph-shadow">${suit.glyph}</span></div>
    <div class="card-name">${card.name}</div>
    <div class="card-ability">${ability.name ? `<b>${ability.name}</b> — ${ability.text}` : `${suit.name} · steady and true`}</div>
    <div class="card-power${boosted ? ' boosted' : ''}" title="Power">${power}</div>`;
  return el;
}

export function cardBack() {
  const el = document.createElement('div');
  el.className = 'card card-back';
  el.innerHTML = '<div class="back-lantern">◆</div><div class="back-ring"></div>';
  return el;
}

function renderCrowns(el, count) {
  el.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const crown = document.createElement('span');
    crown.className = `crown${i < count ? ' won' : ''}`;
    crown.textContent = '♛';
    el.appendChild(crown);
  }
}

function renderLanes(state, handlers) {
  const wrap = $('lanes');
  wrap.innerHTML = '';
  state.lanes.forEach((lane, laneIndex) => {
    const suit = SUITS[lane.suit];
    const pPower = lanePower(state, lane, 'player');
    const kPower = lanePower(state, lane, 'keeper');
    const section = document.createElement('section');
    section.className = `lane suit-${lane.suit}`;
    section.style.setProperty('--suit', suit.color);
    section.dataset.lane = String(laneIndex);
    const leading = pPower > kPower ? 'player' : kPower > pPower ? 'keeper' : 'tied';
    section.innerHTML = `
      <div class="lane-head">
        <span class="lane-title">${suit.glyph} ${suit.name.toUpperCase()} LANE</span>
        <span class="lane-key">${suit.laneKey}</span>
      </div>
      <div class="lane-side keeper-side"></div>
      <div class="lane-versus">
        <span class="power-chip keeper-chip ${leading === 'keeper' ? 'leading' : ''}">${kPower}</span>
        <span class="versus-mark">${leading === 'tied' ? '⚖' : leading === 'player' ? '▲' : '▼'}</span>
        <span class="power-chip player-chip ${leading === 'player' ? 'leading' : ''}">${pPower}</span>
      </div>
      <div class="lane-side player-side"></div>
      <div class="lane-foot">${state.selected >= 0 ? 'Click to play here · suit match +2' : `${suit.name} cards gain +2 here`}</div>`;
    const keeperSide = section.querySelector('.keeper-side');
    const playerSide = section.querySelector('.player-side');
    lane.keeper.forEach((card) => keeperSide.appendChild(cardFace(card, { mini: true, effective: cardPower(state, lane, 'keeper', card) })));
    lane.player.forEach((card) => playerSide.appendChild(cardFace(card, { mini: true, effective: cardPower(state, lane, 'player', card) })));
    if (lane.keeper.length === 0) keeperSide.innerHTML = '<div class="lane-empty">Keeper has played nothing here</div>';
    if (lane.player.length === 0) playerSide.innerHTML = '<div class="lane-empty">Your side is empty</div>';
    section.addEventListener('click', () => handlers.onLane(laneIndex));
    wrap.appendChild(section);
  });
}

function renderHand(state, handlers) {
  const hand = $('player-hand');
  hand.innerHTML = '';
  state.player.hand.forEach((card, index) => {
    const affordable = card.cost <= state.energy && state.phase === 'play';
    const wrap = document.createElement('button');
    wrap.type = 'button';
    wrap.className = `hand-card${state.selected === index ? ' selected' : ''}${affordable ? '' : ' unaffordable'}`;
    wrap.setAttribute('aria-label', `${card.name}, cost ${card.cost}, power ${card.power}`);
    wrap.appendChild(cardFace(card));
    const key = document.createElement('span');
    key.className = 'hand-key';
    key.textContent = String(index + 1);
    wrap.appendChild(key);
    wrap.addEventListener('click', () => handlers.onCard(index));
    hand.appendChild(wrap);
  });
  if (state.player.hand.length === 0) {
    hand.innerHTML = '<div class="hand-empty">Your hand is empty — end the turn.</div>';
  }
  const keeperHand = $('keeper-hand');
  keeperHand.innerHTML = '';
  state.keeper.hand.forEach(() => keeperHand.appendChild(cardBack()));
}

function renderEnergy(state) {
  const el = $('energy');
  el.innerHTML = '<span class="energy-label">ENERGY</span>';
  for (let i = 0; i < state.maxEnergy; i++) {
    const gem = document.createElement('span');
    gem.className = `energy-gem${i < state.energy ? ' full' : ''}`;
    gem.textContent = '◆';
    el.appendChild(gem);
  }
  const count = document.createElement('strong');
  count.textContent = `${state.energy}/${state.maxEnergy}`;
  el.appendChild(count);
}

export function renderAll(state, handlers) {
  $('keeper-life').textContent = String(Math.max(0, state.keeper.life));
  $('player-life').textContent = String(Math.max(0, state.player.life));
  $('keeper-life-fill').style.width = `${Math.max(0, state.keeper.life) / START_LIFE * 100}%`;
  $('player-life-fill').style.width = `${Math.max(0, state.player.life) / START_LIFE * 100}%`;
  $('keeper-intent').textContent = state.intent;
  $('keeper-deck').querySelector('strong').textContent = String(state.keeper.deck.length);
  $('player-deck').querySelector('strong').textContent = String(state.player.deck.length);
  $('match-meta').textContent = state.round > 0
    ? `Round ${state.round} · crowns ${state.player.crowns}–${state.keeper.crowns} · first to 3 crowns`
    : 'First to 3 crowns · or break the Keeper\u2019s lantern';
  renderCrowns($('keeper-crowns'), state.keeper.crowns);
  renderCrowns($('player-crowns'), state.player.crowns);
  renderLanes(state, handlers);
  renderHand(state, handlers);
  renderEnergy(state);
  const endBtn = $('end-turn');
  endBtn.disabled = state.phase !== 'play';
  endBtn.innerHTML = state.phase === 'play'
    ? 'End turn<br><small>Enter ↵</small>'
    : state.phase === 'keeper' ? 'Keeper plays…' : 'Resolving…';
  $('player-hint').textContent = state.phase !== 'play'
    ? 'the lanes are deciding…'
    : state.selected >= 0
      ? `${state.player.hand[state.selected]?.name ?? ''} chosen — click a lane or press Q / W / E`
      : 'pick a card, then a lane';
}

export function showBanner(text, kind = '') {
  const banner = $('banner');
  banner.textContent = text;
  banner.className = `show ${kind}`;
  clearTimeout(showBanner.timer);
  showBanner.timer = setTimeout(() => { banner.className = 'hidden'; }, 1900);
}

export function showToast(text) {
  const toast = $('toast');
  toast.textContent = text;
  toast.className = 'show';
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { toast.className = 'hidden'; }, 2400);
}

export function floatDamage(laneIndex, text, kind) {
  const lane = document.querySelector(`.lane[data-lane="${laneIndex}"]`);
  if (!lane) return;
  const el = document.createElement('div');
  el.className = `float-damage ${kind}`;
  el.textContent = text;
  lane.appendChild(el);
  setTimeout(() => el.remove(), 1700);
}

export function renderTitleFan(cards) {
  const fan = $('title-fan');
  fan.innerHTML = '';
  cards.forEach((card, i) => {
    const face = cardFace(card);
    face.style.transform = `rotate(${(i - 2) * 9}deg) translateY(${Math.abs(i - 2) * 10}px)`;
    fan.appendChild(face);
  });
}

export { LANES };
