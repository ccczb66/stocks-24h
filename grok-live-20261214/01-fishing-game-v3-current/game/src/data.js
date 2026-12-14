// GRANDMA'S POND PANIC — data: 120 depths, 72 hat-wearing species,
// 12 Hat Baron bosses, 8 modes, 60 medals, hat shop stock.
// Every fish in Granny Mabel's pond wears a stolen hat. Catch the fish,
// win the hat back, fill the hat rack.

export const PONDS = [
  'Mabel\'s Back Pond', 'Duckweed Hollow', 'Teacup Tarn', 'Pickle Jar Pond',
  'Bingo Night Lagoon', 'Knitting Needle Creek', 'Biscuit Tin Bay',
  'Rocking Chair Reef', 'Jam Session Shoals', 'Pension Day Pool',
  'Sunday Roast Reservoir', 'The Baron\'s Bathtub',
];
export const DEPTHS_PER_POND = 10;
export const TOTAL_DEPTHS = PONDS.length * DEPTHS_PER_POND; // 120

const FIRST = ['Sir', 'Captain', 'Professor', 'Auntie', 'Baron', 'Doctor',
  'Major', 'Sister', 'Uncle', 'Madame', 'Colonel', 'Granny'];
const KIND = ['Bubblefin', 'Mudwhisker', 'Sunscale', 'Pondskipper', 'Teacup Trout',
  'Biscuit Bream', 'Jamjar Carp', 'Pickle Pike', 'Doily Dace', 'Button Perch',
  'Thimble Tench', 'Scone Salmon'];
const HATS = ['Top Hat', 'Sun Bonnet', 'Bowler', 'Party Cone', 'Flat Cap',
  'Flower Crown', 'Chef Toque', 'Pirate Tricorn', 'Witch Point', 'Baseball Cap',
  'Sombrero', 'Tiny Crown'];
const COLORS = ['#ff5d5d', '#ffb340', '#ffe14d', '#7ee06b', '#3fd2c7', '#4da3ff',
  '#9b6bff', '#ff6bd5', '#ff8a3d', '#5de08a', '#53c7ff', '#f45db1'];

// 72 species: 12 kinds x 6 hat families, each with its own stolen hat.
export const SPECIES = [];
for (let i = 0; i < 72; i++) {
  const kind = KIND[i % 12], hat = HATS[(i * 5 + Math.floor(i / 12)) % 12];
  SPECIES.push({
    id: i,
    name: `${FIRST[(i * 7) % 12]} ${kind}`,
    hat,
    color: COLORS[i % 12],
    belly: COLORS[(i + 5) % 12],
    size: 0.55 + ((i * 37) % 50) / 55,          // 0.55 .. 1.44
    fight: 1 + ((i * 13) % 10),                  // 1..10 temper
    coins: 8 + ((i * 29) % 90),
    depth: 1 + Math.floor(i * TOTAL_DEPTHS / 72),
  });
}

// 12 Hat Barons: one guards the deepest hole of every pond, wearing a
// whole stack of stolen hats. Screenshot 1 is Baron No. 5 mid-leap.
export const BOSSES = PONDS.map((pond, i) => ({
  id: i,
  name: ['Baron von Bubble', 'The Duckweed Duchess', 'Sir Steeps-a-Lot',
    'Picklebeard the Brined', 'Bingo-Caller Babs', 'Needlepoint Ned',
    'Crumbcake the Vast', 'Old Rocker', 'Jammy Dodger', 'Payday Percy',
    'Gravy Boat Gertie', 'THE HAT BARON'][i],
  pond,
  depth: (i + 1) * DEPTHS_PER_POND,
  hats: 3 + i,                                   // hats in the stack
  color: COLORS[(i * 5 + 2) % 12],
  belly: COLORS[(i * 5 + 8) % 12],
  fight: 8 + i,
  coins: 250 + i * 175,
}));

export const MODES = [
  { key: '1', name: 'Sunday Afternoon', rule: 'The classic hat hunt.' },
  { key: '2', name: 'Hat Heist Rush', rule: '90 seconds, hats fly double.' },
  { key: '3', name: 'Baron Hunt', rule: 'Only bosses bite. Bring spare hats.' },
  { key: '4', name: 'Tiny Rod, Huge Fish', rule: 'A cocktail stick vs. the pond.' },
  { key: '5', name: 'Storm in a Teacup', rule: 'Wind shoves every cast sideways.' },
  { key: '6', name: 'Midnight Bingo', rule: 'Lantern light, glowing hats.' },
  { key: '7', name: 'No-Hat November', rule: 'One stolen hat ends the day.' },
  { key: '8', name: 'Golden Hour Gala', rule: 'Every hat is solid gold. Briefly.' },
];

const MEDAL_WORDS = ['First Cast', 'Hat Trick', 'Bonnet Bandit', 'Bowler Basher',
  'Crown Snatcher', 'Pond Legend', 'Combo Keeper', 'Baron Botherer',
  'Deep Diver', 'Hat Rack Royalty'];
export const MEDALS = [];
for (let i = 0; i < 60; i++) {
  MEDALS.push({
    name: `${MEDAL_WORDS[i % 10]} ${['I', 'II', 'III', 'IV', 'V', 'VI'][Math.floor(i / 10)]}`,
    need: 1 + i * 2,
  });
}

export const SHOP = [
  { name: 'Bamboo Rod', price: 0, note: 'Smells faintly of biscuits.' },
  { name: 'Knitting-Needle Rod', price: 120, note: '+1 tension zone, very pointy.' },
  { name: 'Umbrella Rod', price: 340, note: 'Doubles as rain cover. Fish respect it.' },
  { name: 'Chandelier Rod', price: 900, note: 'Hats are drawn to the sparkle.' },
  { name: 'Biscuit Bait (x10)', price: 40, note: 'No fish resists a dunked biscuit.' },
  { name: 'Jam Sandwich Bait', price: 90, note: 'Barons have been seen queuing.' },
  { name: 'Hat Insurance', price: 200, note: 'First stolen hat daily: refunded.' },
  { name: 'Spare Bonnet', price: 60, note: 'A decoy hat. The fish fall for it.' },
];

export function speciesAtDepth(depth, rng) {
  const pool = SPECIES.filter(s => Math.abs(s.depth - depth) <= 14);
  return pool[Math.floor(rng() * pool.length)] || SPECIES[0];
}
export function bossAtDepth(depth) {
  return BOSSES.find(b => b.depth === depth) || null;
}
