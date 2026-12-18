// state.js — match state, lane maths, round resolution and the Keeper's AI.

import { LANES, buildDeck } from './cards.js';

export const START_LIFE = 24;
export const CROWNS_TO_WIN = 3;
export const HAND_SIZE = 5;

// Small seeded PRNG so screenshot states and rematches can be deterministic.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function emptyLanes() {
  return LANES.map((suit) => ({ suit, player: [], keeper: [] }));
}

export function newMatch(seed = Math.floor(Math.random() * 1e9)) {
  const random = mulberry32(seed);
  const state = {
    seed, random,
    phase: 'title', // title | play | keeper | resolve | over
    round: 0,
    player: { life: START_LIFE, crowns: 0, hand: [], deck: buildDeck(random), guard: 0 },
    keeper: { life: START_LIFE, crowns: 0, hand: [], deck: buildDeck(random), guard: 0 },
    lanes: emptyLanes(),
    energy: 0, maxEnergy: 0,
    selected: -1,
    intent: 'watching your hand…',
    log: [],
    stats: { cardsPlayed: 0, lanesWon: 0, damageDealt: 0, biggestLane: 0 },
    winner: null,
  };
  drawTo(state.player, HAND_SIZE);
  drawTo(state.keeper, HAND_SIZE);
  return state;
}

export function drawTo(side, size) {
  while (side.hand.length < size && side.deck.length > 0) side.hand.push(side.deck.pop());
}

export function startRound(state) {
  state.round += 1;
  state.lanes = emptyLanes();
  state.player.guard = 0;
  state.keeper.guard = 0;
  state.maxEnergy = Math.min(3 + state.round - 1, 7);
  state.energy = state.maxEnergy;
  state.selected = -1;
  drawTo(state.player, HAND_SIZE);
  drawTo(state.keeper, HAND_SIZE);
  state.intent = keeperIntent(state);
  state.phase = 'play';
  return state;
}

// Effective power of one card in its lane, abilities included.
export function cardPower(state, lane, sideName, card) {
  let power = card.power;
  if (card.suit === lane.suit) power += 2; // suit-to-lane match
  const mine = lane[sideName];
  const theirs = lane[sideName === 'player' ? 'keeper' : 'player'];
  if (card.ability === 'echo') power += mine.length + theirs.length - 1;
  if (card.ability === 'surge') {
    const myBase = mine.reduce((sum, c) => sum + c.power + (c.suit === lane.suit ? 2 : 0), 0);
    const theirBase = theirs.reduce((sum, c) => sum + c.power + (c.suit === lane.suit ? 2 : 0), 0);
    if (myBase < theirBase) power += 3;
  }
  return power;
}

export function lanePower(state, lane, sideName) {
  return lane[sideName].reduce((sum, card) => sum + cardPower(state, lane, sideName, card), 0);
}

export function laneWinner(state, lane) {
  const p = lanePower(state, lane, 'player');
  const k = lanePower(state, lane, 'keeper');
  if (p === k) return { side: null, margin: 0, player: p, keeper: k };
  return { side: p > k ? 'player' : 'keeper', margin: Math.abs(p - k), player: p, keeper: k };
}

export function canPlay(state, card) {
  return state.phase === 'play' && card.cost <= state.energy;
}

// Play a hand card to a lane; returns an event describing side effects for the UI.
export function playCard(state, sideName, handIndex, laneIndex) {
  const side = state[sideName];
  const card = side.hand[handIndex];
  if (!card) return null;
  side.hand.splice(handIndex, 1);
  state.lanes[laneIndex][sideName].push(card);
  const event = { card, laneIndex, healed: 0, drew: false, guarded: false };
  if (card.ability === 'drain') {
    event.healed = Math.min(2, START_LIFE - side.life);
    side.life += event.healed;
  }
  if (card.ability === 'spark' && side.deck.length > 0 && side.hand.length < 7) {
    side.hand.push(side.deck.pop());
    event.drew = true;
  }
  if (card.ability === 'guard') { side.guard += 2; event.guarded = true; }
  if (sideName === 'player') {
    state.energy -= card.cost;
    state.selected = -1;
    state.stats.cardsPlayed += 1;
  }
  return event;
}

// The Keeper telegraphs the lane it values most, so the player can counter it.
export function keeperIntent(state) {
  const best = state.keeper.hand
    .filter((c) => c.cost <= state.maxEnergy)
    .sort((a, b) => b.power - a.power)[0];
  if (!best) return 'the Keeper is biding its time…';
  const laneName = best.suit[0].toUpperCase() + best.suit.slice(1);
  return `the Keeper eyes the ${laneName} lane…`;
}

// Keeper AI: greedy lane-flipping with suit matching, spending its full energy.
export function keeperTurn(state) {
  const plays = [];
  let energy = state.maxEnergy;
  for (;;) {
    let best = null;
    state.keeper.hand.forEach((card, handIndex) => {
      if (card.cost > energy) return;
      LANES.forEach((_, laneIndex) => {
        const lane = state.lanes[laneIndex];
        const before = lanePower(state, lane, 'keeper') - lanePower(state, lane, 'player');
        lane.keeper.push(card);
        const after = lanePower(state, lane, 'keeper') - lanePower(state, lane, 'player');
        lane.keeper.pop();
        // Value flipping a lane most, then widening a lead, then raw efficiency.
        let score = (after - before) * 2 + (before <= 0 && after > 0 ? 9 : 0);
        score += card.suit === lane.suit ? 2 : 0;
        score += card.ability === 'drain' && state.keeper.life < 14 ? 3 : 0;
        score += card.ability === 'guard' ? 1.5 : 0;
        score -= card.cost * 0.4;
        if (!best || score > best.score) best = { score, handIndex, laneIndex, cost: card.cost };
      });
    });
    if (!best) break;
    energy -= best.cost;
    const event = playCard(state, 'keeper', best.handIndex, best.laneIndex);
    if (event) plays.push(event);
  }
  return plays;
}

// Resolve all three lanes: damage, crowns, then check for a winner.
export function resolveRound(state) {
  const results = state.lanes.map((lane) => {
    const verdict = laneWinner(state, lane);
    const pierce = [...lane.player, ...lane.keeper].some((c) => c.ability === 'pierce');
    const cap = pierce ? 9 : 6;
    let damage = Math.min(verdict.margin, cap);
    if (verdict.side === 'player') {
      damage = Math.max(0, damage - state.keeper.guard);
      state.keeper.life -= damage;
      state.stats.lanesWon += 1;
      state.stats.damageDealt += damage;
      state.stats.biggestLane = Math.max(state.stats.biggestLane, verdict.player);
    } else if (verdict.side === 'keeper') {
      damage = Math.max(0, damage - state.player.guard);
      state.player.life -= damage;
    } else {
      damage = 0;
    }
    return { ...verdict, suit: lane.suit, damage };
  });
  const playerLanes = results.filter((r) => r.side === 'player').length;
  const keeperLanes = results.filter((r) => r.side === 'keeper').length;
  let crown = null;
  if (playerLanes >= 2) { state.player.crowns += 1; crown = 'player'; }
  if (keeperLanes >= 2) { state.keeper.crowns += 1; crown = 'keeper'; }
  if (state.keeper.life <= 0 || state.player.crowns >= CROWNS_TO_WIN) state.winner = 'player';
  else if (state.player.life <= 0 || state.keeper.crowns >= CROWNS_TO_WIN) state.winner = 'keeper';
  if (state.winner) state.phase = 'over';
  return { results, crown, playerLanes, keeperLanes };
}
