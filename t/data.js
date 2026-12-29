// All the text of the site lives here. Change a line, both the island and the list update.
const STOPS = [
  { id: 'rogue', name: 'Driving Rogue', img: 'img/rogue.jpg', video: 'video/rogue.mp4', kind: 'Online co-op driving roguelite, PC',
    role: 'Unity game programmer, Gravity Software', proof: '95% positive from 634 Steam reviews (Dec 2026)',
    did: ['Vehicle movement, physics, gearbox and customization', 'AI traffic', 'Save system', 'Controller input for online co-op'], link: ['View on Steam', 'https://store.steampowered.com/app/3088700/NeuraDrift/'] },
  { id: 'autonomica', name: 'Autonomica', img: 'img/autonomica.jpg', video: 'video/autonomica.mp4', kind: 'Survival automation game with co-op, PC',
    role: 'Senior Unity developer, Crytivo', about: 'Build supply chains in an alternate 1980s, then jump through time to find rare tech.',
    did: ['Rebuilt the core game UI', 'Localization with Addressables', 'Multiplayer spawning and movement', 'Farming and driving systems'], link: ['View on Steam', 'https://store.steampowered.com/app/895160/Autonomica/'] },
  { id: 'gambit', name: "King's Gambit", img: 'img/gambit.jpg', video: 'video/gambit.mp4', kind: 'Turn-based co-op deckbuilder with chess pieces, PC',
    role: 'Unity game programmer, Gravity Software', did: ['Audio system', 'In-game UI', 'Multiplayer fixes'],
    link: ['View on Steam', 'https://store.steampowered.com/app/3077910/Kings_Gambit'] },
  { id: 'bananaclip', name: 'Banana Clip', img: 'img/bananaclip.jpg', kind: 'Eight WebGL games for bananaclip.io',
    role: 'Unity developer', about: 'Banana Cannon, Plane Ride, Classy Slots, Fish Catch and four online games.',
    did: ['BomberPig, 8-Ball Pool, Ball.io and Chess on Photon Quantum', 'Matchmaking and state sync'], link: ['Open the games', 'https://demo.bananaclip.io/'] },
  { id: 'trenches', name: 'Trenches', img: 'img/trenches.jpg', kind: 'Online multiplayer shooter, plays in the browser',
    role: 'Senior Unity developer', about: 'Fight a friend 1v1 or play Battle Royale, climb the ranks and unlock new soldiers.',
    did: ['New characters, animation and kinematics', 'New gameplay features', 'Multiplayer fixes and faster loading'], link: ['Play it now', 'https://www.playtrenches.com/'] },
  { id: 'saniboy', name: 'The Amazing Saniboy', img: 'img/saniboy.jpg', video: 'video/saniboy.mp4', kind: 'Adventure game, Android',
    role: 'Unity developer and Scrum Master, Ready To Tek', proof: '100K+ downloads, 4.2 stars on Google Play',
    did: ['Led the development team', 'Procedural level generation', 'Enemy and boss AI', 'Game UI and cloud save'],
    link: ['View on Google Play', 'https://play.google.com/store/apps/details?id=com.readytoplay.saniboy'] },
  { id: 'liquid', name: 'Liquid Balance', img: 'img/liquid.jpg', kind: 'Pouring and balance puzzle, Android',
    role: 'Senior Unity developer and team lead, Stolen Pad Studio', about: 'Pour each colour into its glass without tipping the hanging plank.',
    did: ['Tilt and rope-snap system', 'World map, tutorial, hints and undo', 'Full game UI'], link: ['View on Google Play', 'https://play.google.com/store/apps/details?id=com.Stolenpad.LiquidBalance'] },
  { id: 'balance', name: 'Balance Jam', img: 'img/balance.jpg', kind: 'Furniture balance puzzle, Android',
    role: 'Senior Unity developer and team lead, Stolen Pad Studio', about: 'Load furniture into trucks of the same colour before the rope snaps.',
    did: ['HTML prototype turned into a 180-level Unity game', 'Optimized for low-end Android phones', 'Google Play releases and market tests'], link: ['View on Google Play', 'https://play.google.com/store/apps/details?id=com.Stolenpad.BalanceJam'] },
  { id: 'fuel', name: 'Fuel Jam', img: 'img/fuel.jpg', video: 'video/fuel.mp4', kind: 'Car and fuel pump puzzle, mobile, in development',
    role: 'Senior Unity developer and team lead, Stolen Pad Studio', about: 'Tap the right pump, fill every car in the queue and keep the lanes moving.', did: [], link: null },
  { id: 'garage', name: 'Tune the car', img: '', kind: '', role: '', did: [], link: null },
  { id: 'skills', name: 'Skills', img: '', kind: '', role: '', did: [], link: null },
  { id: 'ai', name: 'AI', img: '', kind: '', role: '', did: [], link: null },
  { id: 'cv', name: 'CV', img: '', kind: '', role: '', did: [], link: null },
  { id: 'contact', name: 'Contact', img: 'img/hassan.jpg', kind: 'Open to remote Unity work and freelance projects',
    role: 'medhassansmati@gmail.com', did: [], link: ['LinkedIn', 'https://www.linkedin.com/in/mohamed-smati/'] }
];
// the tour: up the Steam road, down the mobile road next to it, then the middle road to the lighthouse
const TOUR = ['rogue', 'autonomica', 'gambit', 'bananaclip', 'trenches', 'fuel', 'balance', 'liquid', 'saniboy', 'skills', 'ai', 'cv', 'contact'];
// car setups, 0 to 100
const TUNE = [['grip', 'Grip', 'Slides', 'Sticks'], ['engine', 'Engine', 'Calm', 'Wild'], ['susp', 'Suspension', 'Soft', 'Stiff'], ['steer', 'Steering', 'Slow', 'Sharp']];
const SETUPS = { Standard: [50, 50, 50, 50], Drift: [8, 75, 40, 85], Rally: [38, 60, 6, 60], Race: [95, 100, 96, 70] };
const JOBS = [
  ['2026–now', 'Senior Unity developer, Stolen Pad', 'Also team lead. Liquid Balance and Balance Jam'],
  ['2025–2026', 'Senior Unity developer, Crytivo', 'Autonomica'],
  ['2025–2026', 'Senior Unity developer, Trenches', 'Online multiplayer shooter in the browser'],
  ['2024–2025', 'Senior Unity developer, Deplike', 'Also helped set up the company in Tunisia. AI Learn Guitar (Chordie) and Chordie AI Ukulele'],
  ['2022–2023', 'Unity developer, Gravity Software', "Driving Rogue, King's Gambit, and WebGL games for bananaclip.io, with BomberPig, 8-Ball Pool, Ball.io and Chess on Photon Quantum"],
  ['2020–2022', 'Unity developer, Ready To Tek', 'The Amazing Saniboy'],
  ['2020', 'Junior Unity developer, Delta Team TN', 'RobotFire, a multiplayer battle royale']
];

const CV = 'cv/Hassan-Smati-CV.pdf';
const SKILLS = [
  ['Unity and C#', 'Gameplay systems, vehicle physics, NavMesh AI, VFX'],
  ['Multiplayer', 'Photon Quantum, Photon PUN, matchmaking, lag compensation'],
  ['Performance', 'Profiler, Frame Debugger, pooling, Addressables'],
  ['Game UI', 'Full game interfaces, localization in many languages'],
  ['Web and mobile', 'Android, WebGL, React Native, Java'],
  ['Teamwork', 'Certified Scrum Master, Git, Scrum and Kanban']
];
const AI = [
  ['Prototypes', 'Playable web games in days, to test ideas before Unity'],
  ['Tools and 3D', 'Editor tools, and Blender scripts that model game objects'],
  ['Art drafts', 'Icons, UI and sprites in ChatGPT, then cleaned for the game'],
  ['Testing', 'Automatic play tests that find bugs before players do']
];
let AINOTE = 'I use Claude and ChatGPT every day. I design the game, check the code and test the result. This island is one example.';
