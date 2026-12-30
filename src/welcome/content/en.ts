import type { WelcomeText } from './sv'
export const en: WelcomeText = {
  title: 'NEXTGEN PUTT · 3D mini golf',
  skip: 'Skip to the guide',
  nav: ['How to play', 'Online', 'Expedition', 'Course Studio', 'Develop'],
  menu: 'Menu',
  editScene: 'Edit',
  playHere: 'Set up a match here',
  guide: 'Module guide',
  intro: 'Play 18 holes from Tylösand to Rio. Build a hole or play friends online.',
  onlineTitle: 'Different screens, one green.',
  onlineIntro:
    'Pick a nickname and one of ten avatars. Take turns putting and watch every shot live on your own screen.',
  onlineFriends:
    'Pick a hole and invite friends with a room code, link or QR code. Start when everyone is in.',
  onlineDuel:
    'See how many players are waiting and practise while you queue. When an opponent joins, you’ll see a message and the match starts automatically.',
  play: 'Enter the game',
  how: 'How to play',
  hole: 'Hole',
  previous: 'Previous hole',
  next: 'Next hole',
  scene: 'In-game view',
  photo: 'Course view',
  gameTitle: 'Your first putt',
  start:
    'Reach the cup in as few strokes as possible. Quick Play starts in Krabi. Turn on play history to return to your last hole next time.',
  steps: [
    [
      'Line it up',
      'Drag sideways on the course. Use the arrows to fine-tune your aim. Use two fingers to rotate the view and zoom.',
    ],
    [
      'Set power and putt',
      'Pull back on the ball. The arrows show power. Drag left to aim right, or right to aim left. Release to putt or return to the start to cancel. Use ← → to aim and ↑ ↓ to set power. Press Enter to putt or hold and release Space.',
    ],
    [
      'Read the course',
      'Slopes, wind and surfaces change your shot. Try banking off a rail. A water hazard costs a penalty stroke and returns you to your last lie.',
    ],
  ],
  controls:
    'Quick Play moves on automatically after each original hole. Choose Stay here to play it again. In Settings you can turn off auto-advance and choose a separate Putt button.',
  practice: 'Try it here',
  pitch: 'Practice green',
  distance: '4.0 m',
  shot: 'Putt',
  retry: 'Try again',
  rolling: 'Rolling…',
  aim: 'Aim',
  power: 'Power',
  diagram: 'Practice green seen from above. The cup is four metres straight ahead of the ball.',
  practiceHint: 'Pull down for power, sideways to aim. Release to putt.',
  tooSoft: 'A little short. Try more power.',
  hard: 'Past the cup. Try less power.',
  wide: 'Close! Fine-tune your aim.',
  ace: 'Hole in one! Now try a bank shot.',
  downloadRound: 'Download round',
  challenge: 'Nine hard holes · Par 45',
  journey:
    'Jump the water in Waitomo, cross a bridge under the northern lights in Lofoten and putt high above Rio. The back nine has routes of about 49–76 metres.',
  tryOne: 'Play this hole',
  world: 'World Tour',
  worldInfo:
    'Play nine holes in order, from the west coast of Sweden to the last rays of sunlight in Thailand. Par 27.',
  match: 'Local match',
  matchInfo:
    'Mix up to eight players on one device, including computers with six difficulty levels. Play 1, 3, 9 or all 18 holes, or make a playlist.',
  beat: 'Beat That Shot',
  beatInfo:
    'Watch the full match in Replays or pick a shot and take turns trying to beat it from the same spot in the same wind.',
  studio: 'Course Studio',
  studioTitle: 'Build your first hole',
  studioIntro:
    'Follow the guide from the first curve to the first putt. In Quick build you can also start with a layout, from a straight to a two-level crossing.',
  build: [
    [
      'Draw a path',
      'Tap the three numbered points or draw a freehand path with your finger. Drag the points to shape the bend and choose Apply.',
    ],
    [
      'Set the scene',
      'Plant palms with your finger or choose Line the course. Place a cave or a pyramid passage over the straight and explore your hole in 3D.',
    ],
    [
      'Playtest and share',
      'Play it yourself or run an AI test. Open All tools to change the wind, paint sand or analyse a jump. Share a link or export the hole as a .ngputt.json file.',
    ],
  ],
  bonus: 'More holes made with Course Studio',
  bonusInfo: 'Tap a picture to set up a local match. Choose Edit to make a copy of your own.',
  bonusRound: 'Choose several holes',
  bonusPlay: 'Play',
  par: 'Par',
  openStudio: 'Open Course Studio',
  getFile: 'Download hole',
  template: 'Select a template',
  browse: 'Explore',
  catalogue: 'Parts library',
  toolCode: 'View source',
  select: 'Use in',
  available: 'pieces',
  storage:
    'Holes and rounds are stored locally in your browser. A shared link carries a copy of the course. Choose Export to keep a backup.',
  open: 'Open source · GPLv3',
  devTitle: 'Extend the game',
  devIntro:
    'Start with a course file or change the code. Physics, rules, 3D and interface live in separate modules. This page’s practice green uses the same ball simulation as the game and its computer players.',
  task: 'Pick a project',
  modules: [
    [
      'A new hole',
      'Export a hole from Course Studio. Add the file to docs/examples with a name like my-hole.ngputt.json. Restart the dev server. The game automatically adds links to play the hole and edit a copy.',
    ],
    [
      'A scenery object',
      'Give it an ID, a category and a size. Model it in the matching category under render/objects. Add both translations and run npm run courses and npm run previews.',
    ],
    [
      'A playable obstacle',
      'Define dimensions and movement in the course module. Use them for collision surfaces and the 3D model. Test a clean pass and a hit.',
    ],
    [
      'A new landscape',
      'Use Krabi as a guide. Build the landscape in a separate module, register it in environments.ts and add sky, water and ambience. Check each camera angle.',
    ],
  ],
  run: 'Run locally',
  prereq:
    'Use Git and Node.js 22.13+ in the 22 series or Node.js 24+. Open the local address printed by Vite.',
  check: 'Run npm run check before submitting a change. The static build goes into dist/.',
  copy: 'Copy commands',
  copied: 'Copied',
  manual: 'Select the commands and copy them.',
  contribute: 'Contribution guide',
  code: 'Source code',
  direct: 'Direct game link',
  top: 'Back to top',
  devices: 'Desktop, iPad and iPhone · WebGL 2',
}
