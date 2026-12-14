// Lanternfall Abyss — content tables.
// 120 depths in 12 zones, 64 species, 9 leviathan bosses, 6 modes, 40 medals.
// Every species is drawn to ONE lure-light colour; light also wakes leviathans.
'use strict';
const LURES = [
  { id: 'amber',  name: 'Amber',  hex: '#ffb347', glow: 'rgba(255,179,71,' },
  { id: 'cyan',   name: 'Cyan',   hex: '#37e6ff', glow: 'rgba(55,230,255,' },
  { id: 'violet', name: 'Violet', hex: '#b78bff', glow: 'rgba(183,139,255,' },
  { id: 'rose',   name: 'Rose',   hex: '#ff6fa5', glow: 'rgba(255,111,165,' },
];
const ZONES = [
  'Moonlit Shallows', 'Kelp Cathedral', 'Lantern Reef', 'The Glass Trench',
  'Ember Vents', 'Cathedral of Teeth', 'The Drowned Observatory', 'Whalefall Gardens',
  'The Violet Deep', 'Sunken Bell Tower', 'The Ninth Dark', 'Heart of the Abyss',
];
// name, lure index, min depth, size class 1-5, coin value, fight (tension speed)
const SPECIES = [
  ['Moon Minnow',0,1,1,4,0.5],['Silver Dart',1,1,1,5,0.6],['Petal Guppy',3,2,1,6,0.5],
  ['Dusk Perch',2,3,2,9,0.8],['Copper Bream',0,4,2,11,0.8],['Tide Sprat',1,5,1,7,0.7],
  ['Lantern Tetra',1,6,1,12,0.6],['Amber Koi',0,8,2,18,0.7],['Rosefin Tetra',3,9,1,14,0.6],
  ['Kelp Pike',0,11,3,24,1.1],['Glass Eel',1,12,2,22,1.0],['Violet Wrasse',2,13,2,26,0.9],
  ['Coral Grouper',3,15,3,34,1.0],['Ember Tetra',0,17,1,20,0.8],['Frost Anchovy',1,18,1,16,0.9],
  ['Bell Jelly Drifter',2,20,2,30,0.7],['Crimson Snapper',3,22,3,42,1.2],['Gilded Carp',0,24,3,55,1.0],
  ['Abyssal Lanternfish',1,26,2,48,1.1],['Thornback Ray',2,28,3,60,1.2],['Blossom Squid',3,30,2,52,1.3],
  ['Magma Trout',0,33,3,70,1.4],['Crystal Barracuda',1,35,4,88,1.6],['Umbral Catfish',2,37,3,76,1.3],
  ['Rose Leviathan Fry',3,40,3,95,1.5],['Sunken Crown Bass',0,43,4,120,1.6],
  ['Phosphor Shark',1,46,4,140,1.9],['Violet Maw',2,49,4,150,1.8],['Heartlight Angler',3,52,3,135,1.7],
  ['Ember Coelacanth',0,55,4,175,1.7],['Glacier Sturgeon',1,58,4,190,1.8],
  ['Nightmare Viperfish',2,61,3,180,2.1],['Petal Dragonfish',3,64,4,210,2.0],
  ['Golden Oarfish',0,67,5,260,1.9],['Starfall Mackerel',1,70,3,220,2.2],
  ['Violet Chimera',2,73,4,250,2.1],['Rosewood Seahorse King',3,76,3,240,1.8],
  ['Cinder Leviathan Pup',0,79,5,330,2.3],['Tidal Glass Shark',1,82,5,360,2.5],
  ['Eclipse Moray',2,85,4,340,2.4],['Blossom Krakenling',3,88,5,390,2.6],
  ['Amber Titan Turtle',0,91,5,430,2.0],['Cyan Abyss Ray',1,94,5,460,2.4],
  ['Violet World-Eel',2,97,5,500,2.7],['Rose Moon Jelly Queen',3,100,5,540,2.5],
  ['Ember Sunfish',0,103,5,580,2.6],['Frozen Comet Koi',1,106,4,560,2.8],
  ['Umbral Serpent',2,109,5,640,3.0],['Heart of Roses',3,112,5,700,2.9],
  ['First Lantern Fish',0,115,5,800,3.0],['The Pale Signal',1,117,5,850,3.1],
  ['Violet God-Eye',2,119,5,950,3.2],['Rose at the Bottom',3,120,5,1200,3.3],
  ['Mothlight Sardine',0,7,1,10,0.6],['Bubble Seahorse',1,14,1,18,0.6],
  ['Dusk Lantern Crab',2,19,2,28,0.9],['Petal Puffer',3,27,2,44,1.0],
  ['Copper Lantern Eel',0,31,3,64,1.3],['Mirror Moonfish',1,39,3,92,1.4],
  ['Violet Bell Squid',2,45,3,125,1.6],['Rose Glass Turtle',3,51,4,160,1.5],
  ['Amber Reef Shark',0,57,4,200,2.0],['Cyan Crown Jelly',1,63,4,235,1.9],
  ['Drowned Bell Fish',2,69,4,275,2.2],['Final Petal Leviathan',3,75,5,380,2.7],
];
// 9 leviathan bosses — one wakes every ~13 depths if your light burns too long.
const BOSSES = [
  'Old Lanternjaw', 'The Kelp Widow', 'Glass Leviathan', 'Embermouth',
  'Cathedral Shark', 'The Bell Ringer', 'Whalefall King', 'Violet Leviathan',
  'MOTHER OF LANTERNS',
];
const MODES = ['Abyss Run (120 depths)', 'Lantern Duel', 'Zen Drift',
  'Boss Rush — 9 Leviathans', 'Colourblind Reef', 'One Light Only'];
const MEDALS = [
  'First Light','Ten in the Log','Amber Adept','Cyan Adept','Violet Adept','Rose Adept',
  'Depth 25','Depth 50','Depth 75','Depth 100','The Bottom','Boss Slayer I','Boss Slayer V',
  'Mother Slayer','No Snap Day','Perfect Tension','Golden Hour','Whalefall Friend',
  'Bell Ringer','Glass Walker','Ember Diver','Rose Keeper','64 Species','Full Log',
  'Rich Fisher','Coin Baron','Lantern Baron','Speed Reel','Slow Lantern','One Colour Run',
  'Four Colours','Night Owl','Dawn Catch','Storm Fisher','Calm Sea','Kraken Friend',
  'Turtle Friend','Eel Whisperer','Abyss Cartographer','Legend of the Light',
];
const SHOP = [
  { name: 'Braided Silk Line', cost: 120, desc: '+25% tension limit' },
  { name: 'Twin Lantern Rig', cost: 260, desc: 'two lure colours at once' },
  { name: 'Abyssal Reel', cost: 420, desc: 'reel 40% faster' },
  { name: 'Leviathan Bell', cost: 600, desc: 'warns before a boss wakes' },
  { name: 'Heartlight Lantern', cost: 900, desc: 'all species drift closer' },
  { name: 'Hull of the First Boat', cost: 1500, desc: 'bosses cannot capsize you' },
];
