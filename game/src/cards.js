// cards.js — the three suits, the card pool and deck building for Lantern & Blade.

export const SUITS = {
  ember: { id: 'ember', name: 'Ember', glyph: '◆', laneKey: 'Q', color: '#ff7a3c', deep: '#7a2408' },
  tide: { id: 'tide', name: 'Tide', glyph: '●', laneKey: 'W', color: '#39c2d7', deep: '#0a3d52' },
  thorn: { id: 'thorn', name: 'Thorn', glyph: '▲', laneKey: 'E', color: '#8fd14f', deep: '#274d0d' },
};

export const LANES = ['ember', 'tide', 'thorn'];

export const ABILITIES = {
  none: { name: '', text: '' },
  surge: { name: 'Surge', text: '+3 power if you are behind in this lane' },
  guard: { name: 'Guard', text: 'Your lantern takes 2 less damage this round' },
  drain: { name: 'Drain', text: 'Heal your lantern 2 when played' },
  spark: { name: 'Spark', text: 'Draw a card when played' },
  echo: { name: 'Echo', text: '+1 power for each other card in this lane' },
  pierce: { name: 'Pierce', text: 'Lane damage cap rises to 9 for this lane' },
};

// name, suit, cost, power, ability, flavour glyph drawn large on the card face
const POOL = [
  ['Cinder Imp', 'ember', 1, 2, 'spark', '♨'],
  ['Ash Runner', 'ember', 1, 3, 'none', '➤'],
  ['Coal Knight', 'ember', 2, 4, 'guard', '♞'],
  ['Flame Dancer', 'ember', 2, 3, 'surge', '♀'],
  ['Ember Golem', 'ember', 3, 6, 'none', '♜'],
  ['Pyre Witch', 'ember', 3, 4, 'drain', '☾'],
  ['Sun Herald', 'ember', 4, 7, 'pierce', '☀'],
  ['Last Lantern', 'ember', 4, 5, 'echo', '✦'],
  ['Pond Sprite', 'tide', 1, 2, 'spark', '❀'],
  ['Mist Archer', 'tide', 1, 3, 'none', '➶'],
  ['River Warden', 'tide', 2, 4, 'guard', '⚓'],
  ['Undertow', 'tide', 2, 3, 'surge', '≈'],
  ['Tide Serpent', 'tide', 3, 6, 'none', '∿'],
  ['Moon Fisher', 'tide', 3, 4, 'drain', '☽'],
  ['Storm Admiral', 'tide', 4, 7, 'pierce', '⚡'],
  ['Deep Choir', 'tide', 4, 5, 'echo', '♫'],
  ['Bramble Pup', 'thorn', 1, 2, 'spark', '✿'],
  ['Thorn Scout', 'thorn', 1, 3, 'none', '➹'],
  ['Bark Shield', 'thorn', 2, 4, 'guard', '♣'],
  ['Vine Lancer', 'thorn', 2, 3, 'surge', '♠'],
  ['Old Treant', 'thorn', 3, 6, 'none', '♧'],
  ['Spore Mother', 'thorn', 3, 4, 'drain', '❁'],
  ['Thorn Queen', 'thorn', 4, 7, 'pierce', '♛'],
  ['Grove Echo', 'thorn', 4, 5, 'echo', '♬'],
];

let nextId = 1;

export function makeCard([name, suit, cost, power, ability, glyph]) {
  return { id: nextId++, name, suit, cost, power, ability, glyph };
}

// A 24-card deck: the full pool, shuffled with the match's seeded random.
export function buildDeck(random) {
  const deck = POOL.map(makeCard);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function cardTitle(card) {
  return `${card.name} — ${SUITS[card.suit].name}, cost ${card.cost}, power ${card.power}`;
}
