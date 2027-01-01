// git add -A
// git commit -m "Hello World"
// git push

// =====================================================================
//  PIXEL-ART RENDERING
//  Everything is drawn onto a small, low-resolution "buffer" canvas where
//  1 buffer pixel = PIXEL world units. Each frame the buffer is stretched
//  onto the real canvas with smoothing turned off, so every pixel becomes
//  a crisp square. That's what makes the whole game look like pixel art.
// =====================================================================
const canvas = document.querySelector('canvas')
const c = canvas.getContext('2d')          // the real, full-size canvas
const buffer = document.createElement('canvas')
let ctx = buffer.getContext('2d')          // the canvas all the drawing helpers draw on (normally the pixel buffer)
// The extra transparent canvases the scene is split into for smooth scrolling (see drawPass)
function makePass() { const cv = document.createElement('canvas'); return { canvas: cv, ctx: cv.getContext('2d'), frac: 0 } }
const PASS = { sky: { canvas: buffer, ctx, frac: 0 }, near: makePass(), fg: makePass(), elf: makePass(), fgOver: makePass(), top: makePass() }
let drawnScroll = 0                       // the camera position the picture was drawn with

function sizePasses() {
    for (const key in PASS) if (key !== 'sky') {
        PASS[key].canvas.width = buffer.width + 2     // a spare column for the sub-pixel shift
        PASS[key].canvas.height = buffer.height
    }
}


const WORLD_HEIGHT = 600
const PIXEL = 2                            // world units per pixel (600 / 2 = 300 pixels tall)
let scale = 1

// On phones the touch buttons live in a bar under the game. In the menu the bar is tucked
// away below the screen and the game fills the whole screen; when you press Start it slides
// up (controlsShown goes 0 → 1) and the game view shrinks to make room, at the same pace.
// offsetHeight is the bar's real height (it ignores the slide), and it's 0 on desktop,
// where the bar is hidden, so nothing changes there.
const buttonBar = document.getElementById('buttons')
let controlsShown = 0            // 0 = hidden below the screen, 1 = fully up
let controlsTarget = 0
const CONTROLS_SLIDE_FRAMES = 50

function layoutGame() {
    const e = controlsShown * controlsShown * (3 - 2 * controlsShown)   // smoothstep: eases in and out
    const buttonsHeight = Math.round(buttonBar.offsetHeight * e)
    buttonBar.style.translate = `0 ${(1 - e) * 105}%`
    const viewW = document.documentElement.clientWidth, viewH = document.documentElement.clientHeight
    if (canvas.width !== viewW || canvas.height !== viewH - buttonsHeight) {
        canvas.width = viewW
        canvas.height = viewH - buttonsHeight
    }
    scale = canvas.height / WORLD_HEIGHT
    buffer.width = Math.ceil(canvas.width / scale / PIXEL)
    buffer.height = WORLD_HEIGHT / PIXEL
    sizePasses()
}

function updateControlsSlide() {
    if (controlsShown === controlsTarget) return
    const step = 1 / CONTROLS_SLIDE_FRAMES
    controlsShown = controlsTarget > controlsShown
        ? Math.min(controlsTarget, controlsShown + step)
        : Math.max(controlsTarget, controlsShown - step)
    layoutGame()
}

function resize() {
    layoutGame()
    document.querySelectorAll('.hanging-lights').forEach(lights => {
        lights.width = Math.ceil(innerWidth / 4)
    })
}

resize()
addEventListener('resize', resize)
// Phones: the browser's toolbars slide in and out, which changes the visible height.
// visualViewport reports that change (plain 'resize' doesn't always fire on iPhones).
if (window.visualViewport) visualViewport.addEventListener('resize', resize)

// Runs some drawing code on a different canvas: all helpers (rect, drawSprite, drawPresent...)
// use `ctx`, so we point it somewhere else for a moment. Used for cached trees and menu art.
function renderTo(target, draw) {
    const previous = ctx
    ctx = target.getContext('2d')
    draw()
    ctx = previous
}

// Converts world units to buffer pixels.
const P = v => Math.round(v / PIXEL)

function rect(x, y, w, h, color) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
}

// A filled pixel circle, with an optional shaded right side (light comes from the top-left).
function disc(cx, cy, r, color, shade) {
    for (let dy = -r; dy <= r; dy++) {
        const dx = Math.floor(Math.sqrt(r * r - dy * dy))
        rect(cx - dx, cy + dy, dx * 2 + 1, 1, color)
        if (shade && dy > -r * 0.4) {
            const cut = Math.floor(dx * 0.35)
            rect(cx + cut, cy + dy, dx - cut + 1, 1, shade)
        }
    }
}

// Repeatable "random" number (0–1) for a given input. Used for speckles and
// ornaments so they stay in the same place every frame instead of flickering.
function hash(n) {
    n = Math.imul(n | 0, 374761393)
    n = Math.imul(n ^ (n >>> 13), 1274126177)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

// Draws a sprite: an array of strings where each character is one pixel and
// `colors` says which colour each character means ('.' = transparent).
function drawSprite(rows, colors, x, y, flip = false) {
    rows.forEach((row, r) => {
        for (let i = 0; i < row.length; i++) {
            const ch = row[i]
            if (ch === '.') continue
            ctx.fillStyle = colors[ch]
            ctx.fillRect(x + (flip ? row.length - 1 - i : i), y + r, 1, 1)
        }
    })
}

// Santa's sleigh and reindeer, facing right (they fly left to right across the sky).
// Rows are padded to a fixed width with padEnd, so a row that's a bit short can't break the sprite.
const SLEIGH = [
    '........WW',
    '.......WRRR',
    '........RRRR',
    '.......RRRRR',
    '.......WWWWWWW',
    '.......SSKSSKS',
    '..gY...SPSSSPS',
    '.nggn..WWSSWWWS',
    'nnnnnnWWWWWWWWSS',
    'nnnnnnRRWWWWRR',
    'nnnnnnRRRLYLRR',
    'kYkkkkkkkkkkkkkkkkkkkkkYY',
    'kRRRRRRRRRRRRRRRRRRRRRRRRk',
    '.kRRYYRRRRYYYYYYRRRRYYRRk',
    '..kRRRRRRRRRRRRRRRRRRRRk',
    '...kkkkkkkkkkkkkkkkkkkk',
    '...Y..Y............Y..Y',
    '.YYYYYYYYYYYYYYYYYYYYYYYYY',
    'Y',
].map(row => row.padEnd(26, '.'))
const SLEIGH_COLORS = {
    W: '#f4f4f4', R: '#d42a2a', S: '#f5cba7', K: '#1b1b1b', P: '#e8747c', L: '#1b1b1b',
    k: '#3a1010', Y: '#ffd23f', n: '#8a5a32', g: '#2fa043'
}
const REINDEER_TOP = [
    '..........b.b',
    '..........bbb',
    '.........kDDk',
    '.........kBKBN',
    '.........kBBB',
    'wkkkkkkkkkBk',
    'kBBBBBBHBBBk',
    'kLBBBBBHYBk',
    '.kLLLLLLLk',
].map(row => row.padEnd(14, '.'))
const REINDEER = [                                    // two gallop frames
    [...REINDEER_TOP, '.kB.kB..kB.kB', '.k..k...k..k'].map(row => row.padEnd(14, '.')),
    [...REINDEER_TOP, 'kB...kBkB...kB', 'k.....k.k....k'].map(row => row.padEnd(14, '.')),
]
const REINDEER_COLORS = {
    B: '#8a5a32', D: '#6e4424', L: '#c49a6c', b: '#e0cf9a', k: '#3a2414', K: '#1b1b1b',
    N: '#1b1b1b', w: '#f4f4f4', H: '#c62828', Y: '#ffd23f'
}
const RUDOLPH_COLORS = { ...REINDEER_COLORS, N: '#ff3b3b' }  // the lead reindeer's red nose
const REINDEER_COUNT = 5

// Santa's head, for peeking out of the cabin's chimney (16 × 16 pixels)
const SANTA_HEAD = [                         // 16 × 16
    '.............WW.',
    '..........RRRWWW',
    '.......RRRRRRRk.',
    '.....RRRRRRRRk..',
    '....RRRRRRRRRk..',
    '...WWWWWWWWWWW..',
    '..WWWWWWWWWWWWW.',
    '...SSwwSSSwwSS..',
    '...SSKSSSSKSSS..',
    '..SPSSSNNSSSPS..',
    '..WWWWWWWWWWWWW.',
    '.WWWWWWSSWWWWWWW',
    '.WWWWWWWWWWWWWW.',
    '..WWWWWWWWWWWW..',
    '...WWWWWWWWWW...',
    '.....WWWWWW.....',
]
const SANTA_HAT = SANTA_HEAD.slice(0, 5)     // the hat, drawn separately so it can pop up
const SANTA_FACE = SANTA_HEAD.slice(5)       // everything from the fur band down
const SANTA_COLORS = { W: '#f4f4f4', w: '#ffffff', R: '#d42a2a', k: '#8e1b1b', S: '#f5cba7', K: '#1b1b1b', P: '#e8747c', N: '#eea3a0' }

const LIGHT_COLORS = ['#ff3b3b', '#3bff6b', '#ffd23f', '#3bb6ff']
const mod = (a, n) => ((a % n) + n) % n   // remainder that is never negative
const lightColor = (i, speed = 20) => LIGHT_COLORS[mod(Math.floor(i) + Math.floor(frame / speed), LIGHT_COLORS.length)]

// =====================================================================
//  SPRITES
// =====================================================================
// The elf, seen from the side, facing right. 15 pixels wide (30 world units,
// the same size as the old cube). The top 5 rows are the floppy hat, which
// pokes out above the 15×15 hitbox. 'k' is the dark outline.
const ELF_COLORS = {
    k: '#2a1a12', G: '#2fa043', g: '#1f7a30', h: '#6fd27c', Y: '#ffd23f', W: '#f4f4f4',
    S: '#f5cba7', s: '#d9a47c', K: '#1b1b1b', P: '#e8747c', L: '#3a2a1a', R: '#d42a2a', B: '#6b3e1f'
}
const ELF_BODY = [
    '.....kkkk......',
    '...kkGGGGk.....',
    '.kkGGGGGGGk....',
    'kYkgGGGGGGGk...',
    'kYkggGGGGGGGk..',
    '.k.kWWWWWWWWWk.',   // ← hitbox starts here (fur trim of the hat)
    '..kSkSSSSSSSk..',   // pointed ear at the back of the head
    '.kSskSSSSSKSk..',   // eye
    '..kSSSSSSSSSSk.',   // nose
    '...kksSSSPSkk..',   // rosy cheek
    '....kksSSSk....',
    '...kGGGGGGGk...',
    '..kGhGGGGGGGk..',
    '..kLLLLYYLLLk..',   // belt with a gold buckle
    '..kGGGGGGGSSk..',   // hand
    '...kgGGGGGGk...',
]
// Legs (4 rows each). Cycling apart → together → apart (other leg in front) → together = a walk.
const LEGS_APART   = ['...kRWk.kWRk...', '...kWRk.kRWk...', '..kBBBk.kBBBBk.', '..kkkkk.kkkkkk.']
const LEGS_APART_2 = ['...kWRk.kRWk...', '...kRWk.kWRk...', '..kBBBk.kBBBBk.', '..kkkkk.kkkkkk.']
const LEGS_TOGETHER = ['.....kRWRk.....', '.....kWRWk.....', '....kBBBBBBk...', '....kkkkkkkk...']
const ELF_STAND = [...ELF_BODY, ...LEGS_TOGETHER]
const ELF_WALK = [
    [...ELF_BODY, ...LEGS_APART],
    [...ELF_BODY, ...LEGS_TOGETHER],
    [...ELF_BODY, ...LEGS_APART_2],
    [...ELF_BODY, ...LEGS_TOGETHER],
]
const ELF_JUMP = [...ELF_BODY, ...LEGS_APART]
const ELF_HAT_ROWS = 5

// Extra poses for slipping into a snowman's snow pile:
// lying flat (the standing sprite turned 90°, head towards the back) and sitting up.
function rotateLeft(rows) {            // turns a sprite a quarter turn anticlockwise
    const w = rows[0].length
    return Array.from({ length: w }, (_, i) => rows.map(row => row[w - 1 - i]).join(''))
}
const ELF_LYING = rotateLeft(ELF_STAND)                   // 20 wide × 15 tall
const ELF_SIT = [...ELF_BODY.slice(0, 15), '..kRWRWRWBBBBk.', '..kkkkkkkkkkkk.']
const STUN_LENGTH = 150      // frames: lie 0–55, sit up 55–80, stand and brush the hat 80–150

// Brushing snow off his hat: the standing sprite with the hand moved up to the hat.
// editSprite() changes single pixels, given as [row, column, new character].
function editSprite(rows, edits) {
    const grid = rows.map(row => row.split(''))
    edits.forEach(([r, c, ch]) => { grid[r][c] = ch })
    return grid.map(row => row.join(''))
}
const HAND_DOWN_GONE = [[14, 10, 'G'], [14, 11, 'G']]                              // hide the usual hand
const RAISED_ARM = [6, 7, 8, 9, 10, 11].flatMap(r => [[r, 13, 'G'], [r, 14, 'k']])  // sleeve up the side
const ELF_BRUSH = [
    editSprite(ELF_STAND, [...HAND_DOWN_GONE, ...RAISED_ARM, [5, 13, 'S'], [5, 14, 'S'], [4, 13, 'S']]),  // hand on the brim
    editSprite(ELF_STAND, [...HAND_DOWN_GONE, ...RAISED_ARM, [4, 12, 'S'], [4, 13, 'S'], [3, 12, 'S'], [5, 14, 'k']]), // hand on top
]

const CANDY_CANE = [
    '..kkk..',
    '.kRWRk.',
    'kWk.kWk',
    'kRk.kRk',
    '.k..kWk',
    '....kRk',
    '....kWk',
    '....kRk',
    '....kWk',
    '....kRk',
    '....kWk',
    '....kRk',
    '....kWk',
    '....kRk',
    '....kWk',
    '....kkk',
]
const CANDY_COLORS = { k: '#5a1010', R: '#e02b2b', W: '#f4f4f4' }

const PRESENT_PALETTES = [
    { box: '#d42a2a', shade: '#8e1b1b', ribbon: '#ffd23f', ribbonShade: '#c9a01e', outline: '#3a0c0c' },
    { box: '#2fa043', shade: '#1d6b2b', ribbon: '#f4f4f4', ribbonShade: '#b8c4cc', outline: '#0e2e14' },
    { box: '#3b7bd4', shade: '#24508f', ribbon: '#ff6fa8', ribbonShade: '#c24a7c', outline: '#0e1f3a' },
]

// =====================================================================
//  PHYSICS
// =====================================================================
//   jump height   = JUMP_STRENGTH² / (2 × gravity)        ≈ 90
//   time in air   = 2 × JUMP_STRENGTH / gravity            ≈ 44 frames
//   jump distance = time in air × MOVE_SPEED               ≈ 120
// So a jump is about 3 units forward for every 2 up. From the ground you can reach the
// first row of platforms (up to 80 high) but not the second; to get there you climb.
const gravity = 0.365
const JUMP_STRENGTH = 8.1
const MOVE_SPEED = 2.7

// =====================================================================
//  LEVEL LAYOUT (world units; heights measured up from the ground)
// =====================================================================
// The terrain sits on a grid of 16×16-unit blocks (8×8 pixels), like Terraria's tiles,
// so every position and width below is a multiple of 16.
const TILE_UNITS = 16
const TILE = TILE_UNITS / PIXEL            // 8 pixels
const GROUND_TOP = 560
const GROUND_PX = P(GROUND_TOP)

// =====================================================================
//  THE LEVEL: built fresh at random
//  The level is put together from SECTIONS. Each section is a pit (with any stepping
//  stones and presents in it) followed by a piece of ground (with its platforms,
//  presents and candy canes), all measured from the section's own start. Every section
//  follows the rules that keep each jump possible: pits at most 96 wide (wider ones
//  have stepping stones), platforms reachable from the ground at most 80 high, and each
//  climb from one platform to the next at most 64. Because every section is fine on its
//  own, they can be shuffled into any order and the level still works.
//
//  generateLevel() runs when the page loads and on "Play again": the first section
//  (where you land on the snowman) and the last one (the cabin) stay put, the ones in
//  between are shuffled, plain pits get a random width, snowmen are placed at random,
//  and 1–2 "chop" sections are slipped in. Falling into a pit restarts the SAME map.
// =====================================================================
const START_SECTION =
{ pit: 0, ground: 896, platforms: [{ x: 400, height: 64, width: 160 }, { x: 624, height: 128, width: 160 }], presents: [{ x: 250, height: 40 }, { x: 470, height: 130 }, { x: 690, height: 200 }], canes: [860] }

const MIDDLE_SECTIONS = [
    { pit: 96, ground: 704, pitPresents: [{ x: 34, height: 70 }], platforms: [{ x: 112, height: 64, width: 128 }, { x: 272, height: 128, width: 128 }, { x: 432, height: 192, width: 144 }], presents: [{ x: 488, height: 240 }], canes: [658] },
    { pit: 208, ground: 496, stones: [{ x: 80, height: 32, width: 64 }], pitPresents: [{ x: 94, height: 90 }], platforms: [{ x: 128, height: 80, width: 80 }, { x: 272, height: 144, width: 64 }], presents: [{ x: 286, height: 215 }] },
    { pit: 96, ground: 704, pitPresents: [{ x: 35, height: 70 }], platforms: [{ x: 192, height: 80, width: 144 }, { x: 384, height: 64, width: 96 }, { x: 544, height: 128, width: 96 }], presents: [{ x: 244, height: 170 }, { x: 424, height: 100 }, { x: 574, height: 200 }], canes: [654] },
    { pit: 96, ground: 608, pitPresents: [{ x: 36, height: 70 }], platforms: [{ x: 128, height: 80, width: 128 }, { x: 320, height: 144, width: 112 }, { x: 480, height: 80, width: 96 }], presents: [{ x: 354, height: 220 }], canes: [564] },
    { pit: 208, ground: 512, stones: [{ x: 80, height: 32, width: 64 }], pitPresents: [{ x: 96, height: 90 }], platforms: [{ x: 112, height: 64, width: 80 }, { x: 256, height: 128, width: 80 }, { x: 400, height: 192, width: 96 }], presents: [{ x: 428, height: 250 }], canes: [308] },
    { pit: 96, ground: 416, pitPresents: [{ x: 36, height: 70 }], platforms: [{ x: 96, height: 80, width: 160 }] },
    { pit: 304, ground: 640, stones: [{ x: 80, height: 48, width: 64 }, { x: 208, height: 32, width: 48 }], pitPresents: [{ x: 94, height: 100 }], platforms: [{ x: 128, height: 64, width: 128 }, { x: 320, height: 128, width: 96 }, { x: 480, height: 64, width: 64 }], presents: [{ x: 350, height: 180 }], canes: [60] },
    { pit: 96, ground: 592, pitPresents: [{ x: 36, height: 70 }], platforms: [{ x: 96, height: 80, width: 96 }, { x: 256, height: 144, width: 80 }, { x: 400, height: 80, width: 112 }], presents: [{ x: 274, height: 220 }], canes: [524] },
    { pit: 80, ground: 640, pitPresents: [{ x: 28, height: 70 }], platforms: [{ x: 112, height: 80, width: 128 }, { x: 320, height: 64, width: 96 }, { x: 480, height: 128, width: 96 }], presents: [{ x: 502, height: 200 }], canes: [602] },
    { pit: 96, ground: 512, platforms: [{ x: 96, height: 64, width: 96 }, { x: 256, height: 128, width: 80 }, { x: 400, height: 64, width: 64 }], presents: [{ x: 116, height: 100 }, { x: 286, height: 180 }] },
    { pit: 96, ground: 384, pitPresents: [{ x: 36, height: 70 }], canes: [258] },
    { pit: 336, ground: 576, stones: [{ x: 80, height: 48, width: 48 }, { x: 192, height: 64, width: 48 }], pitPresents: [{ x: 28, height: 70 }, { x: 144, height: 80 }], platforms: [{ x: 96, height: 64, width: 80 }, { x: 224, height: 128, width: 80 }, { x: 352, height: 192, width: 80 }, { x: 480, height: 128, width: 64 }], presents: [{ x: 368, height: 260 }] },
    { pit: 80, ground: 640, pitPresents: [{ x: 32, height: 70 }], platforms: [{ x: 192, height: 80, width: 128 }, { x: 400, height: 64, width: 96 }], presents: [{ x: 222, height: 150 }, { x: 532, height: 40 }] },
    { pit: 96, ground: 448, platforms: [{ x: 96, height: 64, width: 64 }, { x: 224, height: 128, width: 64 }, { x: 352, height: 64, width: 64 }], presents: [{ x: 236, height: 200 }], canes: [46] },
    { pit: 208, ground: 640, stones: [{ x: 80, height: 32, width: 64 }], pitPresents: [{ x: 128, height: 90 }], platforms: [{ x: 96, height: 80, width: 160 }, { x: 320, height: 144, width: 96 }, { x: 480, height: 80, width: 96 }], presents: [{ x: 140, height: 140 }, { x: 340, height: 220 }] },
    { pit: 96, ground: 496, pitPresents: [{ x: 40, height: 70 }], platforms: [{ x: 96, height: 64, width: 96 }, { x: 256, height: 128, width: 80 }], presents: [{ x: 284, height: 200 }], canes: [404] },
]

const HOME_SECTION =
{ pit: 96, ground: 1040, pitPresents: [{ x: 28, height: 70 }], platforms: [{ x: 128, height: 80, width: 144 }, { x: 352, height: 64, width: 96 }], presents: [{ x: 176, height: 150 }, { x: 416, height: 40 }] }
const HOME_SIGN_X = 628      // where the FINISH sign and the cabin sit on the home ground
const HOME_CABIN_X = 672

// Chop sections: ground with an axe to pick up and a tree at the far end, then a long pit
// too wide to jump. Cut the tree down and it falls across as a bridge; small "helper"
// platforms past its tip take you the rest of the way, then there's ground to land on.
const CHOP_TREE_HEIGHT = 76                              // pixels; lying down it spans ~144 world units
const BRIDGE_LENGTH = (CHOP_TREE_HEIGHT - 4) * PIXEL
const CHOP_SECTIONS = [
    { ground: 512, platforms: [{ x: 96, height: 64, width: 96 }], 
      chopPit: 320, helpers: [{ x: 200, height: 32, width: 64 }], landing: 384 },
    { ground: 480, platforms: [{ x: 64, height: 80, width: 128 }], 
      chopPit: 400, helpers: [{ x: 200, height: 32, width: 48 }, { x: 312, height: 48, width: 48 }], landing: 416 },
]
const PLAIN_PIT_WIDTHS = [64, 80, 96]
const PRESENT_COUNT = 40

// These are filled in by generateLevel()
let GROUND = [], PLATFORMS = [], PRESENTS = [], DECORATIONS = [], SNOWMEN = []
let CHOP_SITES = [], AXES = [], PITS = [], LEVEL_END = 0

const pick = list => list[Math.floor(Math.random() * list.length)]
function shuffle(list) {                                 // Fisher–Yates shuffle
    for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[list[i], list[j]] = [list[j], list[i]]
    }
    return list
}
const PRESENT_SIZE = 24 // the box part, in world units (12 pixels)
const PRESENT_HOVER = 4 // pixels of air under a present, so its bob never dips into the surface

// Finds the highest surface (ground = 0, or a platform) directly under a present.
// No surface under it means it's over a pit, so it keeps its original height.
function restingHeight(p) {
    const center = p.x + PRESENT_SIZE / 2
    const surfaces = [...GROUND.map(g => ({ ...g, height: 0 })), ...PLATFORMS]
        .filter(s => center >= s.x && center <= s.x + s.width && s.height <= p.height)
    if (surfaces.length === 0) return p.height
    return Math.max(...surfaces.map(s => s.height))
}

// Snowmen are placed by generateLevel(). The first one stands right under the spot where
// the elf drops in, so he lands on it and smashes it. Land on any of them from above to smash it.
const SNOWMAN_HEIGHT = 80      // world units from the ground to the top of the head
const SNOWMAN_HALF_WIDTH = 18

// The finish: an alpine-style chalet. You finish by walking in through its door
// until you're hidden behind the wall. Cabin measurements are in pixels, relative to its left wall.
const CABIN = { x: 0,       wallWidth: 110, wallHeight: 56, roofHeight: 56, overhang: 18, doorX: 20, doorWidth: 22, doorHeight: 34 }
const DOOR = {                                   // the doorway in world units (x is set by generateLevel)
    x: 0,
    width: CABIN.doorWidth * PIXEL
}


function generateLevel() {
    GROUND = []; PLATFORMS = []; PRESENTS = []; DECORATIONS = []; CHOP_SITES = []; AXES = []
    SNOWMEN = [{ x: 115 }]                             // the one you land on at the start always stays
    let x = 0

    // Lays one section down at the current x and moves x past it
    function addSection(s, pitWidth) {
        const pitStart = x
        ;(s.stones || []).forEach(p => PLATFORMS.push({ x: pitStart + p.x, height: p.height, width: p.width }))
        ;(s.pitPresents || []).forEach(p => PRESENTS.push({
            x: s.stones ? pitStart + p.x : pitStart + Math.round(pitWidth / 2) - 12,   // plain pits: centred
            height: p.height
        }))
        x += pitWidth
        const g = { x, width: s.ground }
        GROUND.push(g)
        ;(s.platforms || []).forEach(p => PLATFORMS.push({ x: g.x + p.x, height: p.height, width: p.width }))
        ;(s.presents || []).forEach(p => PRESENTS.push({ x: g.x + p.x, height: p.height }))
        ;(s.canes || []).forEach(c => DECORATIONS.push({ type: 'cane', x: g.x + c }))
        x += s.ground
        return g
    }
    const pitFor = s => s.stones ? s.pit : pick(PLAIN_PIT_WIDTHS)

    function addChopSection(c) {
        const g = addSection({ ground: c.ground, platforms: c.platforms }, pick(PLAIN_PIT_WIDTHS))
        // The axe sits on the section's platform, floating a little above it, so you find
        // it (and have to jump up for it) before you reach the tree at the far end.
        const shelf = c.platforms[0]
        AXES.push({ x: g.x + shelf.x + shelf.width / 2 - 14, height: shelf.height })   // 14 = half the axe's width
        const pitStart = x
        CHOP_SITES.push({ pivot: g.x + g.width - 14, pitStart, pitWidth: c.chopPit })
        c.helpers.forEach(h => PLATFORMS.push({ x: pitStart + h.x, height: h.height, width: h.width }))
        x += c.chopPit
        GROUND.push({ x, width: c.landing, landing: true })
        x += c.landing
    }

    addSection(START_SECTION, 0)

    // Shuffle the middle, then slip 1 or 2 chop sections in (never first, never side by side)
    const order = shuffle(MIDDLE_SECTIONS.slice())
    const chops = shuffle(CHOP_SECTIONS.slice()).slice(0, Math.random() < 0.5 ? 1 : 2)
    const slots = []
    while (slots.length < chops.length) {
        const slot = 2 + Math.floor(Math.random() * (order.length - 3))
        if (slots.every(s => Math.abs(s - slot) > 2)) slots.push(slot)
    }
    slots.sort((a, b) => b - a).forEach((slot, i) => order.splice(slot, 0, { chop: chops[i] }))
    order.forEach(s => s.chop ? addChopSection(s.chop) : addSection(s, pitFor(s)))

    const home = addSection(HOME_SECTION, pick(PLAIN_PIT_WIDTHS))
    DECORATIONS.push({ type: 'sign', x: home.x + HOME_SIGN_X })
    CABIN.x = home.x + HOME_CABIN_X
    DOOR.x = CABIN.x + CABIN.doorX * PIXEL

    // Exactly PRESENT_COUNT presents: extra ones are dropped at random, missing ones added on the ground
    while (PRESENTS.length > PRESENT_COUNT) PRESENTS.splice(Math.floor(Math.random() * PRESENTS.length), 1)
    while (PRESENTS.length < PRESENT_COUNT) {
        const g = pick(GROUND.slice(1, -1))
        PRESENTS.push({ x: g.x + 40 + Math.floor(Math.random() * (g.width - 100)), height: 40 })
    }
    PRESENTS.sort((a, b) => a.x - b.x)

    // Snowmen at random: about half the pieces of ground get one, somewhere with headroom
    // (no low platform above it) and not on top of a cane, the axe, a chop tree or the cabin
    const clear = sx =>
        PLATFORMS.every(p => p.height >= 112 || sx + 22 < p.x || sx - 22 > p.x + p.width) &&
        DECORATIONS.every(d => Math.abs(d.x - sx) > 40) &&
        AXES.every(a => Math.abs(a.x - sx) > 50) &&
        CHOP_SITES.every(c => Math.abs(c.pivot - sx) > 70) &&
        (sx < CABIN.x - 120 || sx > CABIN.x + 260)
    GROUND.slice(1).forEach(g => {
        if (Math.random() > 0.5) return
        for (let tries = 0; tries < 8; tries++) {
            const sx = g.x + 50 + Math.floor(Math.random() * (g.width - 100))
            if (clear(sx)) { SNOWMEN.push({ x: sx }); break }
        }
    })

    LEVEL_END = GROUND[GROUND.length - 1].x + GROUND[GROUND.length - 1].width
    PITS = GROUND.slice(1).map((g, i) => {
        const before = GROUND[i]
        return { x: before.x + before.width, width: g.x - (before.x + before.width) }
    })
}

generateLevel()

// =====================================================================
//  BACKGROUND (sky, moon, stars, hills, trees, snow)
// =====================================================================
const SKY_BANDS = ['#081226', '#0a1630', '#0d1c3b', '#102244', '#13284e', '#172f59', '#1c3665', '#223e72', '#294780', '#31528e']

const STARS = Array.from({ length: 90 }, (_, i) => ({
    x: Math.floor(hash(i * 3 + 1) * 1200),
    y: Math.floor(hash(i * 7 + 2) * 170),
    big: hash(i * 5 + 4) < 0.12,
    phase: Math.floor(hash(i * 11 + 3) * 120)
}))

// Decorated trees (half-speed parallax), on the layer closest behind the level.
const TREES = Array.from({ length: 110 }, (_, i) => ({
    x: i * 160 + Math.floor(hash(i + 50) * 60),   // world units
    height: 52 + Math.floor(hash(i + 90) * 30),   // pixels
    star: hash(i + 130) < 0.35
}))

// Falling snow in three sizes. Bigger flakes are "closer": they fall faster, sway more
// and shift more when the camera moves (parallax), which gives the snow depth.
const FLAKE_SHAPES = {
    big: [['..w..', 'w.w.w', '.wcw.', 'w.w.w', '..w..'], ['w...w', '.w.w.', '..c..', '.w.w.', 'w...w']],
    med: [['.w.', 'wcw', '.w.'], ['w.w', '.c.', 'w.w']],
}
const FLAKE_COLORS = { w: '#ffffff', c: '#cfe3ff' }
const SNOWFLAKES = Array.from({ length: 150 }, (_, i) => {
    const r = hash(i + 400)
    const kind = r < 0.18 ? 'big' : r < 0.5 ? 'med' : 'dot'
    const depth = { big: 1, med: 0.6, dot: 0.3 }[kind]
    return {
        kind, depth,
        x: hash(i + 200) * 1200,
        y: hash(i + 300) * 300,
        speed: (0.25 + hash(i + 500) * 0.2) * (0.6 + depth),
        drift: hash(i + 600) * Math.PI * 2,
        spin: Math.floor(hash(i + 700) * 80)
    }
})

// The sky's colour bands only change from top to bottom, and the dither repeats every 2
// pixels, so it's drawn once into a 2-pixel-wide strip and then repeated across the whole
// width with a pattern: one fillRect per frame instead of thousands of tiny ones.
let skyTile = null
function drawSky() {
    const w = buffer.width
    if (!skyTile) {
        skyTile = document.createElement('canvas')
        skyTile.width = 2
        skyTile.height = buffer.height
        renderTo(skyTile, () => {
            const bandH = Math.ceil(GROUND_PX / SKY_BANDS.length)
            SKY_BANDS.forEach((color, i) => {
                rect(0, i * bandH, 2, bandH, color)
                if (i < SKY_BANDS.length - 1) {          // dither: checkerboard rows blending into the next band
                    const y = (i + 1) * bandH
                    rect(0, y - 2, 1, 1, SKY_BANDS[i + 1])
                    rect(1, y - 1, 1, 1, SKY_BANDS[i + 1])
                }
            })
            rect(0, SKY_BANDS.length * bandH, 2, buffer.height, SKY_BANDS[SKY_BANDS.length - 1])
        })
    }
    ctx.fillStyle = ctx.createPattern(skyTile, 'repeat-x')
    ctx.fillRect(0, 0, w, buffer.height)

    // Stars in three brightnesses, so the sky has depth
    STARS.forEach(s => {
        const x = s.x % w
        const on = (frame + s.phase) % 120 < 100
        if (!on) return
        rect(x, s.y, 1, 1, s.big ? '#ffffff' : s.phase % 3 === 0 ? '#8ea4c8' : '#c9d6ec')
        if (s.big) {                                  // a little cross-shaped twinkle
            rect(x - 1, s.y, 1, 1, '#9fb6d8')
            rect(x + 1, s.y, 1, 1, '#9fb6d8')
            rect(x, s.y - 1, 1, 1, '#9fb6d8')
            rect(x, s.y + 1, 1, 1, '#9fb6d8')
        }
    })

    drawMoon(w - 46, 40)
    drawClouds()
}

// A realistic full moon: a wide, layered halo, then a shaded disc with darker "seas"
// (maria) and a few craters. Drawn once into a cache because it never changes.
let moonImage = null
function drawMoon(mx, my) {
    if (!moonImage) {
        moonImage = document.createElement('canvas')
        moonImage.width = moonImage.height = 120
        renderTo(moonImage, () => {
            const c0 = 60
            ;[[58, 0.025], [48, 0.035], [39, 0.05], [31, 0.07], [24, 0.09], [19, 0.12]].forEach(([r, a]) => {
                disc(c0, c0, r, `rgba(220, 230, 255, ${a})`)        // halo rings, brighter towards the moon
            })
            disc(c0, c0, 15, '#f6f3e2', '#e3ddc4')
            ;[[-5, -4, 5], [3, -6, 3], [4, 3, 4], [-3, 6, 3], [-8, 2, 2]].forEach(([dx, dy, r]) => {
                disc(c0 + dx, c0 + dy, r, 'rgba(170, 165, 140, 0.35)')   // maria
            })
            ;[[6, -2], [-2, -9], [-9, -3], [2, 9], [9, 6]].forEach(([dx, dy]) => {
                rect(c0 + dx, c0 + dy, 2, 2, 'rgba(150, 145, 120, 0.45)') // craters with a lit rim
                rect(c0 + dx, c0 + dy, 1, 1, 'rgba(255, 255, 240, 0.6)')
            })
            for (let dy = -15; dy <= 15; dy++) {                     // soft darkening at the edge
                const dx = Math.floor(Math.sqrt(225 - dy * dy))
                rect(c0 + dx, c0 + dy, 1, 1, 'rgba(120, 115, 95, 0.35)')
                rect(c0 - dx, c0 + dy, 1, 1, 'rgba(120, 115, 95, 0.2)')
            }
        })
    }
    ctx.drawImage(moonImage, mx - 60, my - 60)
}

// Soft pixel clouds that drift slowly. Each cloud is built once from overlapping circles
// (lit top, shaded bottom, see-through) and cached, then moved every frame.
const CLOUDS = Array.from({ length: 6 }, (_, i) => ({
    x: Math.floor(hash(i + 1000) * 900),
    y: 30 + Math.floor(hash(i + 1100) * 70),
    size: 0.7 + hash(i + 1200) * 0.6,
    speed: 0.02 + hash(i + 1300) * 0.03,
    image: null
}))

// A pixel ellipse (a squashed circle), drawn one row at a time.
function ellipse(cx, cy, rx, ry, color) {
    for (let dy = -ry; dy <= ry; dy++) {
        const dx = Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)))
        rect(cx - dx, cy + dy, dx * 2 + 1, 1, color)
    }
}

function cloudImage(cloud, index) {
    if (!cloud.image) {
        const img = document.createElement('canvas')
        img.width = 110
        img.height = 30
        // Flat, wide puffs drawn in SOLID colours, so overlapping puffs merge into one shape.
        // The whole cloud is made see-through later, when it's drawn (globalAlpha).
        const puffs = Array.from({ length: 9 }, (_, i) => ({
            x: 18 + i * 9 + Math.floor(hash(index * 17 + i) * 6),
            y: 18 - Math.round(Math.sin((i / 8) * Math.PI) * 6 * cloud.size),
            rx: Math.round((8 + hash(index * 31 + i) * 8) * cloud.size),
            ry: Math.round((3 + hash(index * 43 + i) * 3) * cloud.size)
        }))
        renderTo(img, () => {
            puffs.forEach(p => ellipse(p.x, p.y + 2, p.rx, p.ry, '#2b3f66'))          // shaded underside
            puffs.forEach(p => ellipse(p.x, p.y, p.rx, p.ry, '#4a6190'))              // body
            puffs.forEach(p => ellipse(p.x - 2, p.y - 2, Math.max(2, p.rx - 5), Math.max(1, p.ry - 2), '#6f87b3')) // moonlit top
        })
        cloud.image = img
    }
    return cloud.image
}

function drawClouds() {
    const w = buffer.width
    CLOUDS.forEach((cloud, i) => {
        const span = w + 120
        const x = mod(Math.round(cloud.x + frame * cloud.speed - P(scrollOffset) * 0.05), span) - 110
        ctx.globalAlpha = 0.6
        ctx.drawImage(cloudImage(cloud, i), x, cloud.y)
        ctx.globalAlpha = 1
    })
}

// Santa flies across the sky now and then. `sleigh.next` is the frame he next appears;
// while he's flying, `sleigh.x` moves right each frame and he leaves a trail of sparkles.
const sleigh = { active: false, x: 0, y: 0, next: 360 }
let sleighTrail = []

// Draws a 1-pixel line between two points (used for the reins).
function pixelLine(x0, y0, x1, y1, color) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
    for (let i = 0; i <= steps; i++) {
        const t = steps ? i / steps : 0
        rect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), 1, 1, color)
    }
}

function drawSleigh() {
    if (!sleigh.active && frame >= sleigh.next) {
        sleigh.active = true
        sleigh.x = -30 - REINDEER_COUNT * 17
        sleigh.startX = sleigh.x
        sleigh.hoPlayed = 0                  // how many times the "ho ho ho" has played this flight
        sleigh.y = 26 + Math.floor(Math.random() * 40)
    }
    if (sleigh.active) {
        sleigh.x += 0.4                                            // slow, stately flight
        const sx = Math.round(sleigh.x)
        const bob = k => Math.round(Math.sin(frame * 0.06 + k) * 1.5)
        const sy = sleigh.y + bob(0)

        // A line of reindeer in front of the sleigh; the last (front) one is Rudolph.
        // Each one bobs a little later than the one behind, like a wave along the team.
        const deer = Array.from({ length: REINDEER_COUNT }, (_, i) => ({
            x: sx + 30 + i * 17,
            y: sleigh.y - 1 - i + bob(1 + i * 0.9),
            frame: (Math.floor(frame / 9) + i) % 2
        }))
        pixelLine(sx + 15, sy + 8, deer[0].x + 7, deer[0].y + 7, '#5a361c')          // reins
        for (let i = 1; i < deer.length; i++) {
            pixelLine(deer[i - 1].x + 11, deer[i - 1].y + 6, deer[i].x + 1, deer[i].y + 6, '#5a361c') // harness
        }
        drawSprite(SLEIGH, SLEIGH_COLORS, sx, sy)
        deer.forEach((d, i) => {
            const lead = i === deer.length - 1
            drawSprite(REINDEER[d.frame], lead ? RUDOLPH_COLORS : REINDEER_COLORS, d.x, d.y)
            if (lead) disc(d.x + 13, d.y + 3, 2, 'rgba(255, 80, 80, 0.3)')   // glowing nose
        })

        if (frame % 3 === 0) sleighTrail.push({ x: sx + 1, y: sy + 17, life: 60 })
        if (sleigh.x > buffer.width + 10) {
            sleigh.active = false
            sleigh.next = frame + 1500 + Math.floor(Math.random() * 1800)  // again in 25–55 seconds
        }
    }
    sleighTrail.forEach(p => {
        p.life--
        p.y += 0.04
        if (p.life % 6 < 4) rect(Math.round(p.x - (60 - p.life) * 0.08), Math.round(p.y), 1, 1, p.life > 30 ? '#ffe9a0' : 'rgba(255, 233, 160, 0.5)')
    })
    sleighTrail = sleighTrail.filter(p => p.life > 0)
}

// A "triangle wave" (0 → 1 → 0). Adding several of them at different sizes
// gives jagged, fractal ridgelines like real mountains instead of smooth waves.
const tri = v => 1 - 2 * Math.abs(v - Math.floor(v) - 0.5)
function ridge(wx, octaves) {
    return octaves.reduce((h, [freq, amp, phase]) => h + tri(wx * freq + phase) * amp, 0)
}

// Background layers: each layer further away is hazier (closer to the sky colour) and
// moves slower. Far peaks → nearer mountains → hills with pine silhouettes → mist.
// Slopes that face the moon (on the right) are lit; the others are in shadow.
function paintMountains(start, width, baseH, octaves, colors, snowLine) {
    const height = wx => Math.round(baseH + ridge(wx, octaves))
    for (let x = 0; x < width; x++) {
        const wx = x + start
        const h = height(wx)
        const top = GROUND_PX - h
        // Which way the slope faces, measured over a few pixels so it doesn't flicker column to column
        const slope = height(wx + 3) - height(wx - 3)
        const face = slope < -1 ? 'lit' : slope > 1 ? 'shade' : 'mid'
        rect(x, top, 1, h, colors[face])
        if (h > snowLine) {                                // snow caps, deeper on higher peaks
            const depth = Math.round((h - snowLine) * 0.55)
            rect(x, top, 1, depth, face === 'lit' ? colors.snowLit : face === 'shade' ? colors.snowShade : colors.snowMid)
            if (hash(wx * 7) < 0.08) {                      // a few dark rock streaks running down
                rect(x, top + Math.floor(depth * 0.4), 1, Math.ceil(depth * 0.6), colors[face])
            }
        }
        rect(x, top, 1, 1, face === 'shade' ? colors.snowShade : colors.edge) // crisp ridgeline
    }
}

// ---- Background layers, cached in tiles ----
// The mountains and hills are drawn one pixel column at a time, which is thousands of tiny
// fillRects per layer: fine once, far too slow 60 times a second on a phone. So each layer
// is painted in 256-pixel-wide tiles, each tile ONCE, into its own small canvas. Every
// frame we only copy the 2–4 tiles on screen (drawImage is very fast). Tiles are built as
// they scroll into view and thrown away once they're well off screen, so memory stays small.
// Each layer's paint(start, width) draws the layer from its own column `start` onwards.
const LAYER_TILE = 256
function makeLayer(speed, paint) { return { speed, paint, tiles: new Map() } }

// Drawn straight onto the real (full-size) canvas, not the pixel buffer: each tile is scaled
// up by k (screen pixels per art pixel) and placed at the layer's EXACT scroll position,
// rounded only to a screen pixel. So the layer glides smoothly instead of hopping a whole
// art pixel at a time, while its pixels stay crisp squares (smoothing is off).
function drawLayer(layer, scroll, k) {
    const exact = scroll * layer.speed / PIXEL               // in art pixels, with the fraction kept
    const off = Math.floor(exact)
    const first = Math.floor(off / LAYER_TILE), last = Math.floor((off + buffer.width + 1) / LAYER_TILE)
    for (let i = first; i <= last; i++) {
        let tile = layer.tiles.get(i)
        if (!tile) {
            tile = document.createElement('canvas')
            tile.width = LAYER_TILE
            tile.height = buffer.height
            renderTo(tile, () => layer.paint(i * LAYER_TILE, LAYER_TILE))
            layer.tiles.set(i, tile)
        }
        c.drawImage(tile, Math.round((i * LAYER_TILE - exact) * k), 0, LAYER_TILE * k, tile.height * k)
    }
    for (const i of layer.tiles.keys()) if (i < first - 2 || i > last + 2) layer.tiles.delete(i)
}

// Background, back to front: distant hazy peaks → snowy mountains → forested hills →
// nearer hills with pine silhouettes. Further layers are hazier and move slower.
const FAR_PEAKS = makeLayer(0.03, (start, w) => paintMountains(start, w, 92,
    [[1 / 260, 48, 0.1], [1 / 95, 12, 0.5], [1 / 33, 3, 0.2]],
    { lit: '#3a5580', mid: '#344d76', shade: '#2e456b', snowLit: '#a9bedb', snowMid: '#93aacc', snowShade: '#7b93b8', edge: '#c6d4e8' }, 122))
const MOUNTAINS = makeLayer(0.06, (start, w) => paintMountains(start, w, 66,
    [[1 / 190, 62, 0.3], [1 / 70, 15, 0.7], [1 / 26, 4, 0.1]],
    { lit: '#2f4a72', mid: '#29426a', shade: '#22385c', snowLit: '#98b0d2', snowMid: '#7f98bd', snowShade: '#5f7aa0', edge: '#bccde4' }, 104))

// Rolling hills covered in forest, with a few snowy clearings
const FOREST_HILLS = makeLayer(0.14, (start, w) => {
    const hillTop = wx => GROUND_PX - 46 - Math.round(Math.sin(wx * 0.012) * 12 + Math.sin(wx * 0.037 + 2) * 5)
    for (let x = 0; x < w; x++) {
        const top = hillTop(x + start)
        rect(x, top, 1, GROUND_PX - top, '#1d3556')
        rect(x, top, 1, 1, '#456490')
    }
    const first = Math.floor(start / 3) * 3 - 9
    for (let tx = first; tx < start + w + 9; tx += 3) {
        if (hash(tx * 3 + 7) < 0.22) continue                       // clearing
        const h = 6 + Math.floor(hash(tx) * 9)
        const sx = tx - start + Math.floor(hash(tx * 5) * 2)
        const base = hillTop(tx) + 4
        for (let r = 0; r < h; r++) {
            const hw = Math.floor(r * 0.4)
            rect(sx - hw, base - h + r, hw * 2 + 1, 1, '#14294a')
            if (r % 3 === 2) rect(sx - hw, base - h + r, 1, 1, '#4d6d98') // snow on the branch tips
        }
    }
})

// A darker ridge in front of the forest
const DARK_RIDGE = makeLayer(0.2, (start, w) => {
    for (let x = 0; x < w; x++) {
        const wx = x + start
        const h = 30 + Math.round(Math.sin(wx * 0.03) * 8 + Math.sin(wx * 0.11) * 3)
        rect(x, GROUND_PX - h, 1, h, '#1a3050')
        rect(x, GROUND_PX - h, 1, 1, '#2d4a70')
    }
})

function drawFarHills(scroll, k) {
    const mist = (a, y, h) => { c.fillStyle = `rgba(150, 175, 215, ${a})`; c.fillRect(0, y * k, canvas.width, h * k) }
    drawLayer(FAR_PEAKS, scroll, k)
    drawLayer(MOUNTAINS, scroll, k)
    mist(0.05, GROUND_PX - 64, 34); mist(0.08, GROUND_PX - 52, 22)
    drawLayer(FOREST_HILLS, scroll, k)
    mist(0.06, GROUND_PX - 38, 18)
    drawLayer(DARK_RIDGE, scroll, k)
    drawLayer(MID_FOREST, scroll, k)
}

// Between the mountains and the decorated trees: a pine forest on its own layer. Each
// pine leans a little (its top is shifted sideways), so the forest looks natural rather
// than perfectly upright. Each tree is drawn once into a small canvas and cached.
const MID_PINES = Array.from({ length: 240 }, (_, i) => ({
    x: i * 24 + Math.floor(hash(i + 3000) * 16),        // pixels, in this layer's own coordinates
    height: 22 + Math.floor(hash(i + 3100) * 20),
    lean: (hash(i + 3200) - 0.5) * 0.35,
    image: null
}))

function midPineImage(p) {
    if (!p.image) {
        const img = document.createElement('canvas')
        img.width = 40
        img.height = p.height + 4
        renderTo(img, () => {
            const h = p.height
            for (let r = 0; r < h; r++) {
                const x = 20 + Math.round(p.lean * (h - r))          // the top leans the most
                const hw = Math.max(0, Math.floor(r * 0.36) - (r % 5 === 4 ? 1 : 0))
                rect(x - hw, r, hw, 1, '#22504a')                     // lit side
                rect(x, r, hw + 1, 1, '#183c39')                      // shaded side
                if (r % 5 === 0 && r > 3) {                           // snow on the branch tips
                    rect(x - hw, r, 2, 1, '#a3bfd6')
                    rect(x + hw - 1, r, 2, 1, '#6f8fae')
                }
            }
            rect(19, h, 2, 4, '#2a2420')                              // trunk
        })
        p.image = img
    }
    return p.image
}

const MID_FOREST = makeLayer(0.3, (start, w) => {
    const ground = wx => GROUND_PX - 20 + Math.round(Math.sin(wx * 0.02) * 3)
    for (let x = 0; x < w; x++) {
        const top = ground(x + start)
        rect(x, top, 1, GROUND_PX - top, '#2a4466')
        rect(x, top, 1, 1, '#6787ae')
    }
    MID_PINES.forEach(p => {                  // pines that reach into this tile (edges get clipped)
        const sx = p.x - start
        if (sx < -30 || sx > w + 30) return
        ctx.drawImage(midPineImage(p), sx - 20, ground(p.x) + 2 - p.height)
    })
})

// The snowy ground the trees stand on (half-speed parallax). It runs all the way
// down, so looking into a pit shows the bottom of the trees and their snow.
const NEAR_HILLS = makeLayer(0.5, (start, w) => {
    for (let x = 0; x < w; x++) {
        const wx = x + start
        const top = GROUND_PX - 10 + Math.round(Math.sin(wx * 0.03) * 3 + Math.sin(wx * 0.09))
        rect(x, top, 1, buffer.height - top, '#b9cde0')
        rect(x, top, 1, 3, '#eef5fb')
        rect(x, top + 3, 1, 2, '#d3e2ef')
        if (hash(wx * 13) < 0.06) rect(x, top + 6 + Math.floor(hash(wx) * 10), 1, 1, '#9fb6cc')
        if (hash(wx * 23) < 0.02) rect(x, top + 1, 1, 1, '#ffffff')
    }
})

// Trees are detailed (every needle pixel is drawn), so each tree is drawn ONCE into its own
// small canvas and cached. Every frame we just copy that picture (drawImage), then draw the
// blinking ornaments and star on top. This is sprite caching: slow drawing done once.
const treeCache = []
const TREE_CANVAS_W = 64

function treeImage(index, height) {
    if (!treeCache[index]) {
        const img = document.createElement('canvas')
        img.width = TREE_CANVAS_W
        img.height = height + 16
        renderTo(img, () => {
            drawTreeBody(TREE_CANVAS_W / 2, height + 8, height, index)
            drawTreeSnow(TREE_CANVAS_W / 2, height + 8, height, index)
        })
        treeCache[index] = img
    }
    return treeCache[index]
}

// Pine needle colours: lit (left) side and shaded (right) side. Index 0 is the dark gap
// between rows of needles, 1 is the bright tips, 2 and 3 are the needles themselves.
const NEEDLES_LIT = ['#17482d', '#3a9158', '#2f7d4b', '#266f43']
const NEEDLES_SHADE = ['#0e3320', '#22613b', '#1a5034', '#154530']

function drawTreeBody(cx, base, height, index) {
    // Four tiers of branches. Each tier's edge follows a curve (a square root), so it bulges
    // outward like real branches, and its tips droop down.
    const tiers = 4
    const tierH = Math.floor(height / tiers)
    const top = base - height
    for (let t = 0; t < tiers; t++) {
        const rows = tierH + 4
        const maxHW = 4 + t * 3 + Math.floor(tierH * 0.5)
        for (let r = 0; r < rows; r++) {
            const y = top + t * tierH + r
            const hw = Math.max(1, Math.round(maxHW * Math.sqrt(r / (rows - 1))))
            for (let i = -hw; i <= hw; i++) {
                // Diagonal strokes that slope down and outward look like rows of needles on a branch
                // Rows of needles that droop outward: the row number shifts down as you move
                // away from the trunk, which draws sloping bands like layered pine branches.
                const stroke = (r + Math.floor(Math.abs(i) / 2) + t) % 4
                let color = (i < 0 ? NEEDLES_LIT : NEEDLES_SHADE)[stroke]
                if (hash(index * 1000 + y * 61 + i) < 0.03) color = i < 0 ? '#4aa86a' : '#2c7048' // stray bright needles
                rect(cx + i, y, 1, 1, color)
            }
            rect(cx - hw - 1, y, 1, 1, '#0b2417')              // dark outline, Terraria-style
            rect(cx + hw + 1, y, 1, 1, '#0b2417')
            if (r === rows - 1) {
                // Drooping branch tips, and rounded clumps of snow resting on them
                rect(cx - hw - 1, y + 1, 2, 1, NEEDLES_LIT[2])
                rect(cx + hw, y + 1, 2, 1, NEEDLES_SHADE[2])
                rect(cx - hw - 2, y + 1, 1, 1, '#0b2417')
                rect(cx + hw + 2, y + 1, 1, 1, '#0b2417')
                for (let i = -hw; i <= hw; i += 3) {
                    if (hash(index * 31 + t * 7 + i) < (i < 0 ? 0.45 : 0.25)) {   // more on the lit side
                        const sy = y - 1 + Math.round((Math.abs(i) / hw) * 2)   // snow follows the droop
                        rect(cx + i, sy, 2, 1, i < 0 ? '#eef5fb' : '#c9dbea')
                        rect(cx + i, sy - 1, 1, 1, i < 0 ? '#ffffff' : '#dfeaf5')
                    }
                }
            }
        }
    }
    rect(cx - 2, base, 4, 5, '#5a3a22') // trunk
    rect(cx + 1, base, 1, 5, '#3e2614')
}

// Snow resting on a tree in clumps, not stripes: a few small mounds sit on the upper
// edges of each tier, about twice as often on the moonlit left side, each a different
// size, plus a small cap on the very top. Called once per tree, into its cached picture.
function drawTreeSnow(cx, base, height, index) {
    const tiers = 4
    const tierH = Math.floor(height / tiers)
    const top = base - height
    rect(cx - 1, top, 2, 1, '#ffffff')                              // a little cap on the very top
    rect(cx - 2, top + 1, 3, 1, '#eef5fb')
    for (let t = 0; t < tiers; t++) {
        const rows = tierH + 4
        const maxHW = 4 + t * 3 + Math.floor(tierH * 0.5)
        const clumps = 2 + t
        for (let k = 0; k < clumps; k++) {
            const seed = index * 131 + t * 17 + k * 7
            if (hash(seed) < 0.25) continue                          // some spots get no snow
            const r = 2 + Math.floor(hash(seed + 1) * (rows - 5))    // how far down the tier
            const hw = Math.max(1, Math.round(maxHW * Math.sqrt(r / (rows - 1))))
            const left = hash(seed + 2) < 0.67                       // the lit side gets more
            const w = 2 + Math.floor(hash(seed + 3) * 3)             // 2–4 pixels wide
            const y = top + t * tierH + r
            const x = left ? cx - hw - 1 + Math.floor(hash(seed + 4) * 2) : cx + hw + 2 - w - Math.floor(hash(seed + 4) * 2)
            const body = left ? '#eef5fb' : '#c9dbea', shine = left ? '#ffffff' : '#dfeaf5'
            rect(x, y, w, 1, body)                                   // the clump...
            if (w > 2) rect(x + 1, y - 1, w - 2, 1, shine)           // ...rounded on top
            if (hash(seed + 5) < 0.4) rect(x + (left ? w : -1), y + 1, 1, 1, body)   // a bit sliding down the slope
        }
    }
}

// The parts of a tree that blink, drawn live every frame on top of the cached picture.
function drawTreeLights(cx, base, height, index, star) {
    const top = base - height
    for (let i = 0; i < 7; i++) {
        const oy = top + 8 + Math.floor(hash(index * 17 + i) * (height - 12))
        const spread = Math.max(1, Math.floor((oy - top) * 0.45))
        const ox = cx - spread + Math.floor(hash(index * 29 + i) * spread * 2)
        rect(ox, oy, 2, 2, lightColor(i, 30))
        rect(ox, oy, 1, 1, '#ffffff')
    }
    if (star) {
        const glow = Math.floor(frame / 20) % 2 === 0
        const color = glow ? '#ffd23f' : '#fff3a0'
        rect(cx - 2, top - 3, 5, 1, color)
        rect(cx, top - 5, 1, 5, color)
        rect(cx - 1, top - 4, 3, 3, color)
    }
}

// More life in the decorated-tree layer: bushes, little pines, snowy rocks, stumps,
// fences, glowing lamp posts and presents under some of the trees. They share the
// trees' half-speed parallax, so they sit on the same snowy ground.
const PROP_TYPES = ['bush', 'bush', 'smallpine', 'rock', 'stump', 'fence', 'lamp', 'bush', 'smallpine']
const PROPS = Array.from({ length: 220 }, (_, i) => ({
    x: i * 80 + Math.floor(hash(i + 1500) * 50),
    type: PROP_TYPES[Math.floor(hash(i + 1600) * PROP_TYPES.length)],
    seed: i
}))

function drawProp(p, cx, base) {
    const s = p.seed
    switch (p.type) {
        case 'bush':
            disc(cx - 4, base - 3, 4, '#1f5a3a', '#154630')
            disc(cx + 3, base - 4, 5, '#236340', '#174a32')
            disc(cx + 9, base - 2, 3, '#1f5a3a', '#154630')
            ellipse(cx + 1, base - 8, 6, 1, '#eef5fb')          // snow on top
            ellipse(cx - 4, base - 6, 3, 1, '#eef5fb')
            if (hash(s * 3) < 0.6) { rect(cx - 2, base - 4, 1, 1, '#e02b2b'); rect(cx + 5, base - 3, 1, 1, '#e02b2b') } // berries
            break
        case 'smallpine': {
            const h = 14 + Math.floor(hash(s * 7) * 8)
            for (let r = 0; r < h; r++) {
                const hw = Math.floor(r * 0.45) - (r % 4 === 3 ? 1 : 0)
                rect(cx - hw, base - h + r, hw, 1, '#2a6e44')
                rect(cx, base - h + r, hw + 1, 1, '#1a5034')
                if (r % 4 === 2) { rect(cx - hw, base - h + r, 2, 1, '#eef5fb'); rect(cx + hw - 1, base - h + r, 2, 1, '#c9dbea') }
            }
            rect(cx - 1, base, 2, 2, '#5a3a22')
            break
        }
        case 'rock':
            disc(cx, base - 3, 5, '#6e6e78', '#55555e')
            disc(cx + 6, base - 1, 3, '#7d7d86', '#5f5f68')
            ellipse(cx - 1, base - 7, 4, 1, '#f4f8fc')
            break
        case 'stump':
            rect(cx - 4, base - 6, 8, 6, '#6a3f22')
            rect(cx + 1, base - 6, 3, 6, '#4a2c16')
            ellipse(cx, base - 7, 4, 1, '#f4f8fc')
            rect(cx - 6, base - 1, 3, 1, '#5a361c')              // a root
            break
        case 'fence':
            for (let i = 0; i < 4; i++) {
                rect(cx - 9 + i * 6, base - 10, 2, 10, '#7a4a28')
                rect(cx - 9 + i * 6, base - 11, 2, 1, '#f4f8fc')
            }
            rect(cx - 10, base - 8, 22, 1, '#8a5a32')
            rect(cx - 10, base - 4, 22, 1, '#8a5a32')
            rect(cx - 10, base - 9, 22, 1, '#eef5fb')           // snow on the top rail
            break
        case 'lamp': {
            const flicker = Math.floor((frame + s * 13) / 7) % 3
            disc(cx, base - 24, 8, 'rgba(255, 210, 120, 0.12)')  // glow
            rect(cx, base - 22, 1, 22, '#1b1b1b')                 // post
            rect(cx - 1, base - 2, 3, 2, '#1b1b1b')
            rect(cx - 2, base - 27, 5, 5, '#1b1b1b')              // lantern
            rect(cx - 1, base - 26, 3, 3, ['#ffd23f', '#ffe27a', '#ffc21f'][flicker])
            rect(cx - 3, base - 28, 7, 1, '#f4f8fc')              // snow on its roof
            rect(cx + 1, base - 20, 4, 1, '#c62828')              // a little ribbon
            rect(cx + 3, base - 19, 1, 2, '#a31f1f')
            break
        }
    }
}

// Presents piled under some of the trees
function drawGiftsUnder(cx, base, index) {
    const pals = PRESENT_PALETTES
    for (let i = 0; i < 3; i++) {
        if (hash(index * 11 + i) < 0.35) continue
        const w = 5 + Math.floor(hash(index * 5 + i) * 3), h = 4 + Math.floor(hash(index * 9 + i) * 2)
        const gx = cx - 10 + i * 7, pal = pals[(index + i) % pals.length]
        rect(gx - 1, base - h - 1, w + 2, h + 1, pal.outline)
        rect(gx, base - h, w, h, pal.box)
        rect(gx + Math.floor(w / 2), base - h, 1, h, pal.ribbon)
        rect(gx, base - h + 1, w, 1, pal.ribbon)
    }
}

function drawProps() {
    PROPS.forEach(p => {
        const cx = P(p.x - scrollOffset * 0.5)
        if (cx < -30 || cx > buffer.width + 30) return
        if (p.type === 'lamp') return drawProp(p, cx, GROUND_PX - 7)     // flickers: drawn live
        if (!p.image) {                                                  // the rest never change: cache
            p.image = document.createElement('canvas')
            p.image.width = 48
            p.image.height = 40
            renderTo(p.image, () => drawProp(p, 24, 36))
        }
        ctx.drawImage(p.image, cx - 24, GROUND_PX - 7 - 36)
    })
}

function drawTrees() {
    TREES.forEach((tree, i) => {
        const cx = P(tree.x - scrollOffset * 0.5)
        if (cx < -40 || cx > buffer.width + 40) return
        const base = GROUND_PX - 8
        ctx.drawImage(treeImage(i, tree.height), cx - TREE_CANVAS_W / 2, base - tree.height - 8)
        drawTreeLights(cx, base, tree.height, i, tree.star)
        if (hash(i + 2000) < 0.4) drawGiftsUnder(cx, base + 4, i)
    })
}

function drawSnow() {
    const w = buffer.width
    SNOWFLAKES.forEach(flake => {
        flake.y += flake.speed
        flake.drift += 0.015
        if (flake.y > buffer.height) flake.y = -6
        const sway = Math.sin(flake.drift) * 6 * flake.depth
        const x = Math.round((((flake.x - P(scrollOffset) * flake.depth + sway) % w) + w) % w)
        const y = Math.round(flake.y)
        if (flake.kind === 'dot') {
            rect(x, y, 1, 1, '#dfeaf5')
        } else {
            // Flakes slowly "turn" by swapping between a + shape and an × shape
            const shapes = FLAKE_SHAPES[flake.kind]
            drawSprite(shapes[Math.floor((frame + flake.spin) / 40) % 2], FLAKE_COLORS, x, y)
        }
    })
}

// The pits are full of candy-cane spikes in two overlapping rows: a darker back row and
// a brighter front row. Each stick leans at its own angle. Most are snapped off with
// jagged ends, some end in sharp points, a few still have their hook. Positions come
// from the pit's world position, so they stay put as the camera moves.
const CANDY_DROP = 6   // pixels the canes are pushed down, so the pit looks like a hole
const CANDY_BACK = { red: '#8e1b1b', redLight: '#a52525', redShade: '#6e1414', white: '#a9a9b8', whiteShade: '#8a8a9a' }
const CANDY_FRONT = { red: '#e02b2b', redLight: '#ff6a6a', redShade: '#9c1c1c', white: '#f4f4f4', whiteShade: '#c3c3cf' }

function drawCandyStick(x0, bottom, length, lean, kind, seed, pal) {
    let endX = x0, endY = bottom
    for (let t = 0; t < length; t++) {
        const cx = x0 + Math.round(lean * t)                       // lean moves it sideways as it rises
        const y = bottom - t
        const tip = t > length - 4                                  // the last 3 pixels of the stick
        const w = (kind === 'point' || kind === 'slant') && tip ? Math.max(1, length - t) : 3
        // a point narrows evenly; a slant is cut off on a diagonal, so it narrows from one side only
        const x = kind === 'slant' && tip ? (lean >= 0 ? cx - 1 : cx + 2 - w) : cx - Math.floor(w / 2)
        for (let c = 0; c < w; c++) {
            const stripe = mod(t + c * (lean >= 0 ? 1 : -1) + seed, 5) < 2           // spiral stripes
            let color = stripe ? pal.red : pal.white
            if (w === 3 && c === 0) color = stripe ? pal.redLight : pal.white          // lit edge
            if (w === 3 && c === 2) color = stripe ? pal.redShade : pal.whiteShade    // shaded edge
            rect(x + c, y, 1, 1, color)
        }
        endX = cx
        endY = y
    }
    if (kind === 'slant') {                                        // pale cut face along the diagonal
        const side = lean >= 0 ? 1 : -1
        rect(endX + side, endY + 1, 1, 1, '#ffd6d6')
        rect(endX + side * 2, endY + 2, 1, 1, '#ffd6d6')
    } else if (kind === 'broken') {                                // jagged snapped-off end
        rect(endX - 1, endY - 1, 1, 1, pal.white)
        rect(endX + 1, endY - 2, 1, 2, pal.red)
        rect(endX, endY, 1, 1, '#ffd6d6')                           // the pale inside showing
    } else if (kind === 'hook') {                                  // the cane's curl
        const dir = lean >= 0 ? -1 : 1
        rect(endX - 1, endY - 2, 3, 2, pal.red)
        rect(endX + dir * 2, endY - 2, 1, 1, pal.white)
        rect(endX + dir * 3, endY - 1, 1, 2, pal.red)
        rect(endX + dir * 3, endY + 1, 1, 1, pal.white)
    }
}

// Each pit's picture never changes, so it's drawn once into its own canvas (with room at
// the sides for canes that lean out) and then just copied every frame.
const PIT_MARGIN = 10
function drawPits() {
    PITS.forEach(pit => {
        const x0 = P(pit.x - scrollOffset), w = P(pit.width)
        if (x0 + w + PIT_MARGIN < 0 || x0 - PIT_MARGIN > buffer.width) return
        const top = GROUND_PX - 30
        if (!pit.image || pit.image.height !== buffer.height - top) {
            pit.image = document.createElement('canvas')
            pit.image.width = w + PIT_MARGIN * 2
            pit.image.height = buffer.height - top
            renderTo(pit.image, () => {
                ctx.setTransform(1, 0, 0, 1, 0, -top)      // draw in the pit's own coordinates
                drawPitPicture(pit, PIT_MARGIN, w)
                ctx.setTransform(1, 0, 0, 1, 0, 0)
            })
        }
        ctx.drawImage(pit.image, x0 - PIT_MARGIN, top)
    })
}

function drawPitPicture(pit, x0, w) {
    {
        const seed = P(pit.x)
        // Darkness inside the pit, getting deeper further down, so it reads as a hole
        rect(x0, GROUND_PX + 2, w, buffer.height - GROUND_PX - 2, 'rgba(30, 12, 24, 0.22)')
        rect(x0, GROUND_PX + 8, w, buffer.height - GROUND_PX - 8, 'rgba(30, 12, 24, 0.28)')
        const kindOf = r => r < 0.35 ? 'broken' : r < 0.65 ? 'slant' : r < 0.87 ? 'point' : 'hook'
        const bottom = buffer.height + CANDY_DROP       // canes start below the screen edge, so they sit lower
        for (let i = 0; i < w; i += 3) {                           // back row: shorter, darker, many
            const h = hash(seed + i * 19)
            drawCandyStick(x0 + i, bottom, 8 + Math.floor(h * 7), (hash(seed + i * 23) - 0.5) * 0.9,
                kindOf(hash(seed + i * 29)), seed + i, CANDY_BACK)
        }
        for (let i = 2; i < w - 1; i += 5) {                       // front row: taller, brighter, overlapping
            const h = hash(seed + i * 7)
            drawCandyStick(x0 + i, bottom, 11 + Math.floor(h * 9), (hash(seed + i * 11) - 0.5) * 0.8,
                kindOf(hash(seed + i * 13)), seed + i * 3, CANDY_FRONT)
        }
    }
}

// =====================================================================
//  LEVEL OBJECTS
// =====================================================================
class Block {
    constructor({ x, y, width, height, kind }) {
        this.position = { x, y }
        this.width = width
        this.height = height
        this.kind = kind // 'ground' or 'platform'
    }

    // Ground and platforms are drawn once into their own canvas (this.image) and copied every
    // frame after that. Only the blinking bulbs under platforms are drawn live on top.
    draw() {
        const x = P(this.position.x - scrollOffset)
        const w = P(this.width)
        if (x + w + 4 < 0 || x - 4 > buffer.width) return // off screen
        if (this.kind === 'bridge') return                 // fallen trees: drawChopSites() draws those
        const y = P(this.position.y), above = 10
        const height = this.kind === 'ground' ? buffer.height - y + above : above + 20
        if (!this.image || this.image.height !== height) {
            this.image = document.createElement('canvas')
            this.image.width = w + 8
            this.image.height = height
            renderTo(this.image, () => {
                ctx.setTransform(1, 0, 0, 1, 0, above - y)     // draw in the block's own coordinates
                if (this.kind === 'ground') this.drawGround(4, w)
                else this.drawPlatform(4, w)
                ctx.setTransform(1, 0, 0, 1, 0, 0)
            })
        }
        ctx.drawImage(this.image, x - 4, y - above)
        if (this.kind === 'platform') this.drawBulbs(x, w)
    }

    drawBulbs(x, w) {
        const y = P(this.position.y)
        for (let i = 0; i < w; i++) {
            const seg = (i + 12) % 16
            if (seg % 4 === 0 && seg !== 0) {
                const sag = Math.round(Math.sin(Math.PI * seg / 16) * 2)
                rect(x + i, y + 7 + sag, 2, 2, lightColor(Math.floor(i / 4)))
                rect(x + i, y + 7 + sag, 1, 1, 'rgba(255, 255, 255, 0.6)')
            }
        }
    }

    // Terraria-style terrain: the ground is a grid of 8×8-pixel blocks. Each block gets a
    // speckled texture from its own seed, and a dark outline on sides that face open air.
    drawGround(x, w) {
        const y = P(this.position.y)
        const cols = Math.round(w / TILE)
        const rows = Math.ceil((buffer.height - y) / TILE)
        const firstTile = Math.round(this.position.x / TILE_UNITS)
        for (let ty = 0; ty < rows; ty++) {
            for (let tx = 0; tx < cols; tx++) {
                const px = x + tx * TILE, py = y + ty * TILE
                const seed = (firstTile + tx) * 31 + ty * 977
                const pal = ty === 0 ? SNOW_TILE : DIRT_TILE
                drawTile(px, py, pal, seed, { top: ty === 0, left: tx === 0, right: tx === cols - 1 })
                if (ty === 1) {                                  // snow melting into the dirt below
                    for (let i = 0; i < TILE; i++) {
                        const d = Math.floor(hash(seed + i * 17) * 3)
                        if (d) rect(px + i, py, 1, d, SNOW_TILE.dark)
                    }
                }
                if (ty > 1 && hash(seed * 3) < 0.25) {          // a pebble of stone
                    const sx = px + 1 + Math.floor(hash(seed * 5) * 4), sy = py + 2 + Math.floor(hash(seed * 7) * 3)
                    rect(sx, sy, 3, 2, '#7d7d86')
                    rect(sx, sy, 3, 1, '#a3a3ad')
                }
            }
        }
        // Soft rolling snow drifts on top, so the surface curves instead of being a straight line.
        // They shrink near the ends so pit edges stay rounded. (Only visual: you still walk on y.)
        for (let i = 0; i < w; i++) {
            const wx = P(this.position.x) + i
            const edge = Math.min(i, w - 1 - i)
            const drift = Math.min(Math.floor(edge / 2), Math.max(0, Math.round(1.3 + Math.sin(wx * 0.09) * 1.3 + Math.sin(wx * 0.031 + 1) * 1.1)))
            if (drift > 0) {
                rect(x + i, y - drift, 1, drift + 1, SNOW_TILE.base)
                rect(x + i, y - drift - 1, 1, 1, SNOW_TILE.outline)
                rect(x + i, y - drift, 1, 1, SNOW_TILE.light)
            }
            if (hash(firstTile * 97 + i * 29) < 0.03) rect(x + i, y + 2, 1, 1, '#ffffff') // sparkles
        }
    }

    // Terraria-style wooden platform: a thin plank per tile with rounded ends and little curved
    // brackets underneath, a lumpy pillow of snow on top, and lights with icicles below.
    drawPlatform(x, w) {
        const y = P(this.position.y)
        const cols = Math.round(w / TILE)
        const seed = P(this.position.x)
        for (let tx = 0; tx < cols; tx++) {
            const px = x + tx * TILE
            rect(px, y + 2, TILE, 4, '#a0744b')
            rect(px, y + 2, TILE, 1, '#c49361')
            rect(px, y + 5, TILE, 1, '#5e3d23')
            rect(px + TILE - 1, y + 3, 1, 2, '#7a5536')             // seam between planks
            if (hash(seed + tx) < 0.6) rect(px + 1 + Math.floor(hash(seed + tx * 3) * 4), y + 3, 2, 1, '#8a6240') // grain
            if (tx % 2 === 0) {                                      // curved bracket
                rect(px + 2, y + 6, 4, 1, '#7a5536')
                rect(px + 3, y + 7, 2, 1, '#5e3d23')
            }
        }
        // Rounded plank ends
        ;[[x - 1, 1], [x + w, -1]].forEach(([ex, dir]) => {
            rect(ex, y + 3, 1, 2, '#4a2e18')
            rect(ex - dir, y + 2, 1, 1, '#4a2e18')
            rect(ex - dir, y + 5, 1, 1, '#4a2e18')
        })
        // Snow cap: thickest in the middle, thinner at the ends, with little lumps
        for (let i = 0; i < w; i++) {
            const edge = Math.min(i, w - 1 - i)
            const lump = Math.round(Math.sin((seed + i) * 0.5) * 0.8 + 0.8)
            const h = Math.min(2 + Math.floor(edge / 3), 2 + lump)
            rect(x + i, y + 2 - h, 1, h, '#f4f9ff')
            rect(x + i, y + 1 - h, 1, 1, SNOW_TILE.outline)
            rect(x + i, y + 2 - h, 1, 1, '#ffffff')
        }

        // Underneath: a wire that droops between the brackets with bulbs hanging from it,
        // and icicles growing straight from the plank, so nothing floats below it.
        for (let i = 0; i < w; i++) {
            const seg = (i + 12) % 16                                  // 0 at each bracket
            const sag = Math.round(Math.sin(Math.PI * seg / 16) * 2)
            rect(x + i, y + 6 + sag, 1, 1, '#2a1a12')
            if (seg % 4 === 0 && seg !== 0) {                         // a bulb every 4 pixels: drawn live by drawBulbs()
            } else if (seg > 1 && seg < 15 && seg % 4 === 2 && hash(seed + i) < 0.6) {
                // Icicles hanging from the plank: 2 pixels wide at the top, tapering to a tip
                const len = 3 + Math.floor(hash(seed + i * 5) * 4)
                rect(x + i, y + 6, 2, Math.ceil(len / 2), '#cfe6fa')
                rect(x + i, y + 6, 1, len, '#cfe6fa')
                rect(x + i, y + 6, 2, 1, '#ffffff')
                rect(x + i, y + 5 + len, 1, 1, '#a9c8e6')          // darker tip
            }
        }
    }
}

// Colour ramps for the two kinds of terrain block (base, light, dark, outline).
const SNOW_TILE = { base: '#dfeeff', light: '#ffffff', dark: '#b3cbe6', outline: '#6f8fb5' }
const DIRT_TILE = { base: '#976b4b', light: '#b3845e', dark: '#6f4a31', outline: '#4d3322' }

// One 8×8 terrain block: base colour, a few light/dark speckles, and an outline
// on each side listed in `open` (the sides that touch air). Where two open sides meet,
// the corner is rounded off, like Terraria's block corners.
const CORNER_CUT = [3, 1, 1]   // how many pixels each of the top rows is pulled in at a rounded corner

function drawTile(px, py, pal, seed, open) {
    const roundL = open.top && open.left, roundR = open.top && open.right
    for (let r = 0; r < TILE; r++) {
        const cl = roundL ? (CORNER_CUT[r] || 0) : 0
        const cr = roundR ? (CORNER_CUT[r] || 0) : 0
        rect(px + cl, py + r, TILE - cl - cr, 1, pal.base)
        if (open.left) rect(px + cl, py + r, 1, 1, pal.outline)
        if (open.right) rect(px + TILE - 1 - cr, py + r, 1, 1, pal.outline)
    }
    for (let i = 0; i < 6; i++) {
        const tx = 1 + Math.floor(hash(seed * 7 + i * 3) * 5)
        const ty = 2 + Math.floor(hash(seed * 5 + i * 11) * 5)
        const h = hash(seed * 13 + i)
        rect(px + tx, py + ty, h < 0.5 ? 2 : 1, 1, h < 0.55 ? pal.light : pal.dark)
    }
    if (open.top) {
        const cl = roundL ? CORNER_CUT[0] : 0, cr = roundR ? CORNER_CUT[0] : 0
        rect(px + cl, py, TILE - cl - cr, 1, pal.outline)
        rect(px + cl, py + 1, TILE - cl - cr, 1, pal.light)
        if (roundL) rect(px + 1, py + 1, 2, 1, pal.outline)   // the curve of the corner
        if (roundR) rect(px + TILE - 3, py + 1, 2, 1, pal.outline)
    }
}

function buildLevel() {
    const ground = GROUND.map(g => new Block({
        x: g.x, y: GROUND_TOP, width: g.width, height: WORLD_HEIGHT - GROUND_TOP, kind: 'ground'
    }))
    const platforms = PLATFORMS.map(p => new Block({
        x: p.x, y: GROUND_TOP - p.height, width: p.width, height: TILE_UNITS, kind: 'platform'
    }))
    return [...ground, ...platforms]
}

// Snowman built from shaded pixel circles
function drawSnowman(cx, base) {
    const snow = '#f4f8fc', shade = '#c9d9e8'
    disc(cx, base - 9, 9, snow, shade)
    disc(cx, base - 23, 7, snow, shade)
    disc(cx, base - 34, 6, snow, shade)
    const headY = base - 34
    rect(cx - 6, headY - 6, 13, 2, '#1b1b1b')          // hat brim
    rect(cx - 4, headY - 13, 9, 7, '#1b1b1b')          // hat
    rect(cx - 4, headY - 8, 9, 1, '#d42a2a')           // hat band
    rect(cx - 3, headY - 1, 1, 1, '#1b1b1b')           // eyes
    rect(cx + 2, headY - 1, 1, 1, '#1b1b1b')
    rect(cx + 1, headY + 1, 5, 1, '#ff8c1a')           // carrot nose
    rect(cx + 1, headY + 2, 3, 1, '#d96a12')
    rect(cx - 6, base - 29, 13, 2, '#d42a2a')          // scarf
    rect(cx + 3, base - 27, 2, 5, '#b01e1e')
    for (let i = 0; i < 3; i++) rect(cx, base - 26 + i * 3, 1, 1, '#1b1b1b') // buttons
    for (let i = 0; i < 6; i++) {                      // stick arms
        rect(cx - 7 - i, base - 24 - i, 1, 1, '#5a3a1e')
        rect(cx + 7 + i, base - 24 - i, 1, 1, '#5a3a1e')
    }
}

// What's left after the elf lands on a snowman: a lumpy pile of snow with the hat
// knocked sideways, the carrot, the stick arms, a lump of coal and the scarf lying around.
function drawSmashedSnowman(cx, base) {
    const snow = '#f4f8fc', shade = '#c9d9e8'
    disc(cx - 5, base - 3, 5, snow, shade)
    disc(cx + 4, base - 4, 6, snow, shade)
    disc(cx, base - 6, 5, snow, shade)
    disc(cx + 11, base - 2, 3, snow, shade)
    disc(cx - 11, base - 1, 2, snow, shade)
    rect(cx - 14, base, 30, 1, '#c9d9e8')              // scattered snow at the bottom
    // hat lying tipped over on the left
    rect(cx - 13, base - 9, 2, 9, '#1b1b1b')           // brim standing on its edge
    rect(cx - 11, base - 7, 6, 6, '#1b1b1b')
    rect(cx - 11, base - 4, 6, 1, '#d42a2a')
    // carrot poking out of the pile
    rect(cx + 2, base - 11, 1, 4, '#ff8c1a')
    rect(cx + 3, base - 10, 1, 2, '#d96a12')
    // stick arms thrown to the sides
    for (let i = 0; i < 6; i++) rect(cx + 9 + i, base - 1 - Math.floor(i / 2), 1, 1, '#5a3a1e')
    for (let i = 0; i < 5; i++) rect(cx - 4 - i, base - 10 + Math.floor(i / 3), 1, 1, '#5a3a1e')
    // coal and the scarf
    rect(cx - 2, base - 1, 2, 1, '#1b1b1b')
    rect(cx + 7, base - 7, 1, 1, '#1b1b1b')
    rect(cx + 14, base - 1, 4, 1, '#d42a2a')
    rect(cx + 17, base - 2, 2, 1, '#b01e1e')
}

// A 4 × 6 pixel font for the sign. '#' = a pixel. Letters can have different widths.
const SIGN_FONT = {
    F: ['####', '#...', '###.', '#...', '#...', '#...'],
    I: ['###', '.#.', '.#.', '.#.', '.#.', '###'],
    N: ['#..#', '##.#', '##.#', '#.##', '#.##', '#..#'],
    S: ['.###', '#...', '.##.', '...#', '...#', '###.'],
    H: ['#..#', '#..#', '####', '#..#', '#..#', '#..#'],
}
function textWidth(text, font) {
    return [...text].reduce((w, ch) => w + font[ch][0].length + 1, -1)
}
function drawPixelText(text, x, y, color, font) {
    for (const ch of text) {
        const glyph = font[ch]
        glyph.forEach((row, r) => {
            for (let c = 0; c < row.length; c++) if (row[c] === '#') rect(x + c, y + r, 1, 1, color)
        })
        x += glyph[0].length + 1
    }
}

// The FINISH signpost in front of the cabin: a red painted board with a gold frame and
// cream letters (with a dark shadow so they're easy to read), on a candy-striped post,
// with snow, a sprig of holly and a string of little lights along the bottom.
function drawFinishSign(cx, base) {
    const tw = textWidth('FINISH', SIGN_FONT)
    const w = tw + 8, h = 12, top = base - 27, left = cx - Math.floor(w / 2)
    for (let y = top + h; y < base; y++) {                           // candy-striped post
        rect(cx - 1, y, 3, 1, mod(y, 4) < 2 ? '#e02b2b' : '#f4f4f4')
        rect(cx + 1, y, 1, 1, mod(y, 4) < 2 ? '#9c1c1c' : '#c3c3cf')
    }
    rect(left - 1, top - 1, w + 2, h + 2, '#3a1a0a')                 // outline
    rect(left, top, w, h, '#c9a01e')                                  // gold frame
    rect(left + 1, top + 1, w - 2, h - 2, '#9c1c1c')                  // red painted board
    rect(left + 1, top + 1, w - 2, 1, '#b82424')
    drawPixelText('FINISH', left + 4 + 1, top + 3 + 1, '#3a0c0c', SIGN_FONT)   // shadow
    drawPixelText('FINISH', left + 4, top + 3, '#fff4d6', SIGN_FONT)
    rect(left - 1, top - 2, w + 2, 2, '#f4f8fc')                      // snow on top
    rect(left + 3, top - 3, 6, 1, '#f4f8fc')
    rect(left + w - 10, top - 3, 7, 1, '#f4f8fc')
    disc(left + 2, top - 1, 2, '#2f7a3f', '#1f5a2c')                  // holly leaves and berries
    disc(left + 5, top - 2, 2, '#2f7a3f', '#1f5a2c')
    rect(left + 3, top - 3, 1, 1, '#e02b2b')
    rect(left + 4, top - 1, 1, 1, '#e02b2b')
    for (let i = 2; i < w - 1; i += 4) {                              // little lights along the bottom
        rect(left + i, top + h + 1, 1, 2, lightColor(i / 4, 24))
    }
}

function drawDecorations() {
    DECORATIONS.forEach(d => {
        const x = P(d.x - scrollOffset)
        if (x < -30 || x > buffer.width + 30) return
        if (d.type === 'sign') drawFinishSign(x, GROUND_PX + 1)
        else drawSprite(CANDY_CANE, CANDY_COLORS, x, GROUND_PX - CANDY_CANE.length + 2)
    })
    snowmen.forEach(s => {
        const x = P(s.x - scrollOffset)
        if (x < -30 || x > buffer.width + 30) return
        if (s.smashed) drawSmashedSnowman(x, GROUND_PX + 1)
        else drawSnowman(x, GROUND_PX + 1)
    })
}

// A puff of snow chunks that fly out and fall (they have gravity, unlike the sparkles).
function snowBurst(x, y) {
    for (let i = 0; i < 24; i++) {
        const angle = Math.PI + (i / 23) * Math.PI             // upward half-circle
        const speed = 0.6 + hash(i * 13 + frame) * 1.4
        effects.push({
            x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
            life: 40, gravity: 0.08, size: hash(i * 7 + frame) < 0.4 ? 2 : 1, color: i % 5 ? '#f4f8fc' : '#c9d9e8'
        })
    }
}

// A present drawn as a real spinning box: at angle a, the front face is 12·cos(a)
// pixels wide and the side face is 12·sin(a) wide. After a quarter turn the side
// becomes the front again, so 6 steps of 15° loop forever.
function drawPresent(x, y, step, pal) {
    const angle = (step % 6) * Math.PI / 12
    const front = Math.round(12 * Math.cos(angle))
    const side = Math.round(12 * Math.sin(angle))
    const total = front + side
    const left = x + 6 - Math.floor(total / 2)
    const top = y + 3                                    // 3 rows for the bow

    rect(left - 1, top - 1, total + 2, 14, pal.outline)
    rect(left, top, front, 12, pal.box)
    rect(left + front, top, side, 12, pal.shade)
    if (front >= 3) rect(left + Math.floor(front / 2) - 1, top, 2, 12, pal.ribbon)
    if (side >= 3) rect(left + front + Math.floor(side / 2) - 1, top, 2, 12, pal.ribbonShade)
    rect(left, top + 5, front, 2, pal.ribbon)
    rect(left + front, top + 5, side, 2, pal.ribbonShade)
    if (front > 1) rect(left, top, 1, 12, 'rgba(255, 255, 255, 0.35)')  // shine on the edge

    const bx = left + Math.floor(total / 2)              // bow on top
    rect(bx - 4, top - 3, 3, 2, pal.ribbon)
    rect(bx + 1, top - 3, 3, 2, pal.ribbon)
    rect(bx - 1, top - 2, 2, 2, pal.ribbonShade)
}

// Presents bob up and down slowly and spin.
function drawPresents() {
    presents.forEach((p, i) => {
        if (p.collected) return
        const x = P(p.x - scrollOffset)
        if (x < -20 || x > buffer.width + 20) return
        const bob = Math.round((Math.sin(frame * 0.03 + i) + 1) * 1.5) // 0–3 pixels, only upward
        const step = Math.floor(frame / 16) + i                          // slow spin
        drawPresent(x, P(p.top) - 3 - PRESENT_HOVER - bob, step, PRESENT_PALETTES[i % PRESENT_PALETTES.length])
    })
}

// =====================================================================
//  THE CABIN (finish): an alpine-style chalet
// =====================================================================
// The cabin is drawn in three layers so the elf can walk *into* it:
//   drawCabinBack()  – the lit room behind the doorway, chimney smoke, light on the snow
//   drawCabinShell() – walls, roof, windows, decorations, with the doorway left open
//   drawCabinLeaf()  – the open door, which swings out in front of everything
// Normally the shell is drawn before the elf. Once he steps into the doorway,
// the shell is drawn after him instead, so he disappears behind the wall.

// One icicle: widest at the top, tapering to a 1-pixel tip, with a shine on its left side.
function drawIcicle(x, y, len, topW) {
    for (let r = 0; r < len; r++) {
        const w = Math.max(1, Math.round(topW * (1 - r / len) + 0.4))
        const color = r < len * 0.3 ? '#e6f4ff' : r < len - 1 ? '#cfe6fa' : '#a9c8e6'
        rect(x + Math.floor((topW - w) / 2), y + r, w, 1, color)
        if (w > 1 && r < len * 0.6) rect(x + Math.floor((topW - w) / 2), y + r, 1, 1, '#ffffff')
    }
}

function cabinGeometry() {
    const x = P(CABIN.x - scrollOffset)
    const base = GROUND_PX + 1
    const wallTop = base - CABIN.wallHeight
    return {
        x, base, wallTop,
        dx: x + CABIN.doorX,                          // door's left edge
        archR: Math.floor(CABIN.doorWidth / 2),       // the door has a round (arched) top
        apexX: x + Math.floor(CABIN.wallWidth / 2),
        half: Math.floor(CABIN.wallWidth / 2) + CABIN.overhang,
        visible: x < buffer.width + 60 && x + CABIN.wallWidth > -60
    }
}

// Left/right edge of the arched doorway on pixel row y (null above or below it).
function doorSpan(g, y) {
    const DW = CABIN.doorWidth, DH = CABIN.doorHeight
    const archBaseY = g.base - DH + g.archR
    if (y >= g.base || y < g.base - DH) return null
    if (y >= archBaseY) return [g.dx, g.dx + DW]
    const dy = archBaseY - y
    const half = Math.floor(Math.sqrt(Math.max(0, g.archR * g.archR - dy * dy)))
    return [g.dx + g.archR - half, g.dx + g.archR + half]
}

// Underside of the roof at column px. (1 - t)^1.4 makes the roof steep near the top and
// flatten out towards the long overhanging eaves: the "swoop" of alpine chalet roofs.
function roofY(g, px) {
    const t = Math.min(1, Math.abs(px - g.apexX) / g.half)
    return Math.round(g.wallTop - 4 - (CABIN.roofHeight - 4) * Math.pow(1 - t, 1.4))
}

// Santa in the chimney, as a little scene that plays once when the elf gets close:
//   1. his head pops up (frames 0–20)
//   2. he spots the elf and a "!" pops up over him (20–80)
//   3. he ducks down (80–95)
//   4. he dives in head first: his legs stick out upside down and kick while he
//      wriggles down the chimney (100–230)
// Anything below the chimney's top is clipped away, so he really goes inside it.
const SANTA_LEGS = [                      // upside down: boots at the top, his big round bottom below
    ['...KKKK........KKKK', '..KKKKKK......KKKKKK', '..KKKKKK......KKKKKK', '...KKKK........KKKK', '...WWWWW......WWWWW',
     '...RRRRr......RRRRr', '...RRRRr......RRRRr', '....RRRRr....RRRRr', '....RRRRRr..RRRRRr', '...RRRRRRRRRRRRRRRr',
     '..RRRRRRRRRRRRRRRRRr', '.RRRRRRRRRRRRRRRRRRRr', 'RRRRRRRRRRRRRRRRRRRRRr', 'KKKKKKKKKYYYYKKKKKKKKK',
     'RRRRRRRRRRRRRRRRRRRRRr', 'RRRRRRRRRRRRRRRRRRRRRr'],
    ['..KKKK..........KKKK', '.KKKKKK........KKKKKK', '.KKKKKK........KKKKKK', '..KKKK..........KKKK', '..WWWWW........WWWWW',
     '...RRRRr......RRRRr', '...RRRRr......RRRRr', '....RRRRr....RRRRr', '....RRRRRr..RRRRRr', '...RRRRRRRRRRRRRRRr',
     '..RRRRRRRRRRRRRRRRRr', '.RRRRRRRRRRRRRRRRRRRr', 'RRRRRRRRRRRRRRRRRRRRRr', 'KKKKKKKKKYYYYKKKKKKKKK',
     'RRRRRRRRRRRRRRRRRRRRRr', 'RRRRRRRRRRRRRRRRRRRRRr'],
].map(f => f.map(row => row.padEnd(22, '.')))
const SANTA_LEGS_COLORS = { K: '#1b1b1b', W: '#f4f4f4', R: '#d42a2a', r: '#9c1c1c', Y: '#ffd23f' }

const santaScene = { t: -1, peekT: -1, nextPeek: 0 }   // t = -1: waiting for the elf; reset by startGame()
const SANTA_TRIGGER = 380               // world units: how close the elf must get to the cabin
const DIVE_END = 480                    // frame of the scene when he's all the way down

// Draws only above the chimney's opening (everything below is clipped away)
function clipAboveChimney(chTop, draw) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, buffer.width, chTop + 1)
    ctx.clip()
    draw()
    ctx.restore()
}

function drawChimneySanta(cx, chTop) {
    if (santaScene.t < 0) {
        const elfX = player.position.x + scrollOffset
        if (gameState === 'playing' && elfX > CABIN.x - SANTA_TRIGGER) santaScene.t = 0
        else return
    }
    const t = santaScene.t++

    if (t < DIVE_END) {
        // The scene (about 8 seconds):
        //   0–40 head rises · 40–170 the "!" while he flings his arms about · 170–200 ducks
        //   · 210–480 dives back in, legs kicking
        clipAboveChimney(chTop, () => {
            if (t < 200) {
                const shown = t < 40 ? Math.round(t / 40 * 13) : t < 170 ? 13 : Math.round((200 - t) / 30 * 13)
                // The moment he spots the elf (frame 40): his head jerks up and settles back,
                // and his hat pops up off his head and lands again a little later.
                const jerk = t >= 40 && t < 58 ? [3, 3, 3, 2, 2, 2, 1, 1, 1][Math.floor((t - 40) / 2)] : 0
                // The hat pops up high and bounces once more before it lands: |sin| makes two
                // humps, and (1 - p) makes each one smaller than the last.
                const p = (t - 40) / 44
                const hatLift = t >= 40 && t < 84 ? Math.round(10 * Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p)) : 0
                const headY = chTop - shown - jerk
                drawSprite(SANTA_FACE, SANTA_COLORS, cx - 8, headY + SANTA_HAT.length, true)   // looking towards the elf
                drawSprite(SANTA_HAT, SANTA_COLORS, cx - 8, headY - hatLift, true)
                if (t >= 44 && t < 170) {
                    // Arms flung up, waving side to side: every 7 frames the left and right
                    // arms swap between "high and out" and "lower", with mittens and fur cuffs.
                    // Short, chunky arms: each sleeve is three pixels thick, ending in a white
                    // fur cuff and a big black mitten.
                    const wave = Math.floor(t / 7) % 2
                    ;[-1, 1].forEach(side => {
                        const high = (wave === 0) === (side < 0)
                        const sx = cx + side * 8, sy = chTop
                        const hx = cx + side * (high ? 13 : 12), hy = chTop - (high ? 12 : 8)
                        for (let k = -1; k <= 1; k++) pixelLine(sx + k, sy, hx + k, hy, k === side ? '#9c1c1c' : '#d42a2a')
                        rect(hx - 2, hy, 5, 2, '#f4f4f4')           // fur cuff
                        rect(hx - 2, hy - 4, 5, 4, '#1b1b1b')       // mitten
                        rect(hx - 1, hy - 4, 2, 1, '#3a3a3a')       // a little shine on it
                        rect(hx + side * 3, hy - 3, 1, 2, '#1b1b1b') // thumb
                    })
                }
            } else if (t >= 210) {
                const shown = t < 235 ? Math.round((t - 210) / 25 * 16) : Math.round(16 * (1 - (t - 235) / (DIVE_END - 235)))
                drawSprite(SANTA_LEGS[Math.floor(t / 10) % 2], SANTA_LEGS_COLORS, cx - 11, chTop - shown)
            }
        })
        if (t >= 40 && t < 170) {                 // a black "!" with a white outline, popping up with a bounce
            const pop = t < 48 ? 48 - t : 0
            // It floats up and down and sways from side to side, quickly, so it really wobbles
            const hover = Math.round((Math.sin(frame * 0.16) + 1) * 3)
            const sway = Math.round(Math.sin(frame * 0.3) * 1.4)
            const ey = chTop - 13 - 19 + pop - hover
            const ex = cx + sway
            rect(ex - 2, ey - 1, 5, 10, '#ffffff')    // outline around the bar
            rect(ex - 2, ey + 10, 5, 5, '#ffffff')    // outline around the dot
            rect(ex - 1, ey, 3, 8, '#1b1b1b')         // bar
            rect(ex - 1, ey + 11, 3, 3, '#1b1b1b')    // dot
        }
        if (t >= 235 && t % 14 === 0) {           // puffs of soot and snow as he wriggles in
            effects.push({ x: P(CABIN.x) + (cx - P(CABIN.x - scrollOffset)) + (Math.random() * 10 - 5), y: chTop - 2,
                vx: Math.random() - 0.5, vy: -0.6, life: 30, gravity: 0.02, size: 2, color: Math.random() < 0.5 ? '#55515a' : '#f4f8fc' })
        }
        if (t === DIVE_END - 1) santaScene.nextPeek = frame + 150
        return
    }

    // Afterwards, he peeks out again every few seconds: rises, looks both ways, sinks.
    if (santaScene.peekT < 0) {
        if (frame < santaScene.nextPeek) return
        santaScene.peekT = 0
    }
    const p = santaScene.peekT++
    if (p > 220) {
        santaScene.peekT = -1
        santaScene.nextPeek = frame + 240 + Math.floor(Math.random() * 300)   // again in 4–9 seconds
        return
    }
    const rise = Math.min(1, p / 30, (220 - p) / 30)
    clipAboveChimney(chTop, () => {
        drawSprite(SANTA_HEAD, SANTA_COLORS, cx - 8, chTop - Math.round(rise * 13), Math.floor(p / 60) % 2 === 0)
    })
}

function drawCabinBack() {
    const g = cabinGeometry()
    if (!g.visible) return
    const { base, dx } = g
    const DW = CABIN.doorWidth, DH = CABIN.doorHeight
    const flicker = Math.floor(frame / 6) % 3

    // The lit room seen through the door (the shell covers everything outside the arch)
    rect(dx, base - DH, DW, DH, '#ffe7a8')
    rect(dx, base - DH, DW, 8, '#f6d18a')
    rect(dx + DW - 8, base - 12, 8, 12, ['#ff9a3c', '#ffb050', '#ff8a2c'][flicker]) // fireplace
    disc(dx + DW - 4, base - 4, 3, '#ffe08a')
    rect(dx + 3, base - 13, 7, 1, '#c9955a')                                          // table
    rect(dx + 4, base - 12, 1, 12, '#a87848')
    rect(dx + 8, base - 12, 1, 12, '#a87848')
    rect(dx + 2, base - 2, DW - 4, 2, '#c84a3a')                                      // rug

    // Chimney: a bigger stack of rounded stones with an open top. Now and then Santa's
    // head pops up out of it, looks around, and ducks back down.
    const CH_W = 18
    const chX = g.apexX + 18
    const chTop = g.wallTop - CABIN.roofHeight - 2
    const chBottom = roofY(g, chX) + 2
    rect(chX, chTop, CH_W, chBottom - chTop, '#6e6a72')
    for (let y = chTop + 3; y < chBottom; y += 4) {
        for (let i = ((y - chTop) / 4) % 2 ? 0 : 3; i < CH_W; i += 6) {
            rect(chX + i, y, 5, 3, '#86828c')
            rect(chX + i, y, 5, 1, '#a09ca6')
            rect(chX + i + 4, y, 1, 3, '#55515a')
        }
    }
    rect(chX + CH_W - 3, chTop, 3, chBottom - chTop, 'rgba(30, 30, 40, 0.35)') // shaded side

    drawChimneySanta(chX + Math.floor(CH_W / 2), chTop)

    rect(chX - 2, chTop, CH_W + 4, 3, '#55515a')               // stone lip around the opening
    rect(chX - 2, chTop, CH_W + 4, 1, '#a09ca6')
    disc(chX, chTop - 1, 3, '#f4f8fc', '#d6e6f4')               // snow heaped on the corners
    disc(chX + CH_W - 1, chTop - 1, 3, '#f4f8fc', '#d6e6f4')
    for (let i = 0; i < CH_W + 3; i += 3) {                          // icicles
        drawIcicle(chX - 2 + i, chTop + 3, 3 + Math.floor(hash(i * 5) * 4), 2)
    }

    for (let i = 0; i < 5; i++) {
        const t = (frame * 0.3 + i * 20) % 100
        const a = 0.35 * (1 - t / 100)
        disc(chX + 9 + Math.round(Math.sin((t + i * 30) * 0.08) * 4), chTop - 8 - Math.round(t * 0.5),
            2 + Math.floor(t / 30), `rgba(210, 220, 230, ${a})`)
    }

    // Light spilling out of the door onto the snow, widening as it fades
    ;[[4, 0.5], [12, 0.32], [22, 0.18], [34, 0.08]].forEach(([spread, a], i) => {
        rect(dx - spread, base - 1 + i, DW + spread * 2, 2, `rgba(255, 215, 130, ${a})`)
    })
}

function drawCabinShell() {
    const g = cabinGeometry()
    if (!g.visible) return
    const { x, base, wallTop, dx, apexX, half } = g
    const W = CABIN.wallWidth, DW = CABIN.doorWidth, DH = CABIN.doorHeight
    const flicker = Math.floor(frame / 6) % 3

    // Gable: vertical boards filling the triangle under the roof
    for (let px = x; px < x + W; px++) {
        const yb = roofY(g, px)
        if (yb >= wallTop) continue
        rect(px, yb, 1, wallTop - yb, (px - x) % 6 === 0 ? '#5a361c' : '#8a5a32')
    }
    // Round attic window in the gable
    const awY = wallTop - 18
    disc(apexX, awY, 7, '#3a2210')
    disc(apexX, awY, 5, ['#ffd98a', '#ffe3a0', '#ffcf78'][flicker])
    rect(apexX - 5, awY, 11, 1, '#5a3418')
    rect(apexX, awY - 5, 1, 11, '#5a3418')

    // Log walls: 5 big logs, each 10 pixels tall with a rounded shading profile (lit on top,
    // dark underneath). Drawn one pixel row at a time so the arched doorway can be left open.
    const LOG = 10
    const LOG_SHADES = ['#c08450', '#a86f3e', '#98633a', '#8f5a30', '#8a5630', '#835230', '#7a4a28', '#6a3f22', '#55321a', '#3a2210']
    for (let y = wallTop; y < base - 6; y++) {
        const r = (y - wallTop) % LOG
        const color = LOG_SHADES[r]
        const span = doorSpan(g, y)
        if (span) {
            rect(x, y, span[0] - x, 1, color)
            rect(span[1], y, x + W - span[1], 1, color)
        } else {
            rect(x, y, W, 1, color)
        }
        if (r >= 3 && r <= 6) {                                         // wood grain streaks
            for (let i = 0; i < W; i++) {
                if (hash(y * 131 + i) < 0.025 && !(span && x + i >= span[0] - 8 && x + i < span[1] + 3)) {
                    rect(x + i, y, 4 + Math.floor(hash(i + y) * 6), 1, '#74472a')
                }
            }
        }
    }
    for (let y = wallTop; y < base - 6; y += LOG) {
        for (let i = 6; i < W - 6; i += 23) {                            // knots in the wood
            const kx = x + i + Math.floor(hash(y + i) * 10)
            const span = doorSpan(g, y + 5)
            if (hash(y * 7 + i) < 0.5 && !(span && kx >= span[0] - 4 && kx < span[1] + 4)) {
                rect(kx, y + 4, 3, 2, '#5a361c')
                rect(kx + 1, y + 4, 1, 1, '#3a2210')
            }
        }
        ;[x - 3, x + W + 2].forEach(ex => {                              // big round log ends with rings
            disc(ex, y + 5, 5, '#c08a55', '#a06c3c')
            disc(ex, y + 5, 3, '#b07a44')
            rect(ex - 1, y + 4, 2, 2, '#8a5a32')
            rect(ex, y + 5, 1, 1, '#5a361c')
        })
    }

    // Stone foundation: rounded stones with lit tops
    for (let i = 0, n = 0; i < W + 4; n++) {
        const sw = 5 + Math.floor(hash(n + 900) * 4)
        const sx = x - 2 + i
        const span = doorSpan(g, base - 3)
        if (!(span && sx + sw > span[0] && sx < span[1])) {
            rect(sx + 1, base - 6, sw - 2, 1, '#a9a9b3')
            rect(sx, base - 5, sw, 4, '#8a8a94')
            rect(sx + 1, base - 1, sw - 2, 1, '#55555e')
            rect(sx, base - 5, 1, 4, '#6e6e78')
        }
        i += sw
    }

    // Arched door frame, following the curve of the doorway
    for (let y = base - DH - 2; y < base; y++) {
        const span = doorSpan(g, y) || doorSpan(g, y + 1) || doorSpan(g, y + 2)
        if (!span) continue
        rect(span[0] - 2, y, 2, 1, '#3a2210')
        rect(span[1], y, 2, 1, '#3a2210')
        if (!doorSpan(g, y)) rect(span[0], y, span[1] - span[0], 1, '#3a2210')
    }

    // Windows with arched tops, green shutters with heart cut-outs, and flower boxes with pine boughs
    ;[52, 84].forEach(wx => {
        const winX = x + wx, winY = wallTop + 12, ww = 14, wh = 16
        for (let y = 0; y < wh; y++) {
            const dy = Math.max(0, 7 - y)
            const inset = 7 - Math.floor(Math.sqrt(Math.max(0, 49 - dy * dy)))
            rect(winX - 1 + inset, winY + y - 1, ww + 2 - inset * 2, 1, '#3a2210')
            rect(winX + inset, winY + y, ww - inset * 2, 1, ['#ffd98a', '#ffe3a0', '#ffcf78'][flicker])
        }
        rect(winX, winY + 12, ww, 4, '#ffb85c')
        rect(winX + 6, winY, 2, wh, '#5a3418')
        rect(winX, winY + 8, ww, 2, '#5a3418')
        ;[winX - 6, winX + ww + 1].forEach(sx => {              // shutters
            rect(sx, winY, 5, wh, '#2f6b3f')
            rect(sx, winY, 5, 1, '#3f8a52')
            rect(sx + (sx < winX ? 0 : 4), winY, 1, wh, '#1f4a2b')
            rect(sx + 1, winY + 6, 1, 1, '#1b2e1f')             // heart cut-out
            rect(sx + 3, winY + 6, 1, 1, '#1b2e1f')
            rect(sx + 1, winY + 7, 3, 1, '#1b2e1f')
            rect(sx + 2, winY + 8, 1, 1, '#1b2e1f')
        })
        rect(winX - 2, winY + wh, ww + 4, 4, '#6a3f22')          // flower box
        rect(winX - 2, winY + wh, ww + 4, 1, '#8a5a32')
        for (let i = 0; i < 5; i++) disc(winX + 1 + i * 3, winY + wh - 1, 2, '#2f7a3f', '#1f5a2c') // pine boughs
        rect(winX + 3, winY + wh - 2, 1, 1, '#e02b2b')           // berries
        rect(winX + 9, winY + wh - 3, 1, 1, '#e02b2b')
        rect(winX - 3, winY + wh - 4, ww + 6, 1, 'rgba(244, 248, 252, 0.9)') // snow on the boughs
        for (let i = 0; i < ww + 3; i += 3) {                     // icicles under the flower box
            drawIcicle(winX - 2 + i, winY + wh + 4, 3 + Math.floor(hash(wx + i * 7) * 4), 2)
        }
    })

    // A golden cross above the round window, wrapped in a spiral of pine with a few red
    // berries, and a glint that catches the light now and then
    const crX = apexX, crBottom = awY - 9, crTop = crBottom - 17, armY = crTop + 5
    rect(crX - 2, crTop - 1, 5, crBottom - crTop + 2, '#5a3c0a')          // dark outline
    rect(crX - 6, armY - 1, 13, 5, '#5a3c0a')
    rect(crX - 1, crTop, 3, crBottom - crTop, '#e0b22a')                  // upright
    rect(crX - 5, armY, 11, 3, '#e0b22a')                                 // crossbar
    rect(crX - 1, crTop, 1, crBottom - crTop, '#fff0a0')                  // lit edges
    rect(crX - 5, armY, 11, 1, '#fff0a0')
    rect(crX + 1, crTop, 1, crBottom - crTop, '#a87c14')                  // shaded edges
    rect(crX - 5, armY + 2, 11, 1, '#a87c14')
    for (let y = crTop + 1; y < crBottom; y += 3) {                       // pine winding down the upright
        const side = ((y - crTop) / 3) % 2 ? -2 : 2
        rect(crX + side, y, 2, 2, '#2f7a3f')
        rect(crX - side, y + 1, 1, 1, '#1f5a2c')
        rect(crX + side + (side > 0 ? 2 : -1), y + 1, 1, 1, '#3f9a52')    // needles poking out
    }
    for (let x = crX - 5; x <= crX + 5; x += 3) {                         // and along the crossbar
        rect(x, armY - 2, 2, 2, '#2f7a3f')
        rect(x + 1, armY + 3, 1, 1, '#1f5a2c')
        rect(x, armY - 3, 1, 1, '#3f9a52')
    }
    rect(crX + 3, armY - 2, 1, 1, '#e02b2b')                              // berries
    rect(crX - 4, armY + 3, 1, 1, '#e02b2b')
    rect(crX - 3, crBottom - 4, 1, 1, '#e02b2b')
    if (mod(frame, 180) < 12) {                                           // a glint
        rect(crX - 2, crTop + 2, 1, 1, '#ffffff')
        rect(crX - 3, crTop + 2, 3, 1, 'rgba(255, 255, 255, 0.7)')
        rect(crX - 2, crTop + 1, 1, 3, 'rgba(255, 255, 255, 0.7)')
    }

    // Wreath above the door, and a glowing lantern beside it
    const wrX = dx + g.archR, wrY = base - DH - 8
    for (let a = 0; a < 16; a++) {
        const ang = a * Math.PI / 8
        rect(wrX + Math.round(Math.cos(ang) * 4), wrY + Math.round(Math.sin(ang) * 4), 2, 2, a % 3 ? '#2f7a3f' : '#1f5a2c')
    }
    rect(wrX - 1, wrY + 4, 3, 2, '#d42a2a')
    const lnX = dx + DW + 5, lnY = base - 28
    disc(lnX + 2, lnY + 4, 9, 'rgba(255, 210, 120, 0.1)')
    rect(lnX + 2, lnY - 3, 1, 3, '#1b1b1b')
    rect(lnX, lnY, 5, 7, '#1b1b1b')
    rect(lnX + 1, lnY + 1, 3, 5, ['#ffd23f', '#ffe27a', '#ffc21f'][flicker])
    rect(lnX - 1, lnY, 7, 1, '#1b1b1b')

    // Roof: a carved wooden edge with scalloped trim, a thick lumpy layer of snow,
    // lights strung along the edge and icicles under the eaves. Drawn column by column
    // so every part follows the swooping curve.
    // Every pattern below uses `rel` (the column counted from the cabin's left wall), not the
    // screen column, so the snow lumps, lights and icicles stay put when the camera moves.
    let lastIcicle = -99
    for (let px = apexX - half; px <= apexX + half; px++) {
        const rel = px - x
        const yb = roofY(g, px)
        const t = Math.abs(px - apexX) / half
        rect(px, yb - 4, 1, 4, '#5a361c')                                 // wooden barge board
        rect(px, yb - 4, 1, 1, '#7a4e2a')
        const scallop = Math.round(2 * Math.sin(Math.PI * mod(rel, 6) / 6))
        if (scallop > 0) rect(px, yb, 1, scallop, '#3a2210')              // carved trim
        const snow = 5 + Math.round(1.5 + Math.sin(rel * 0.35) * 1.2 + Math.sin(rel * 0.13) * 0.8) // lumpy snow
        const top = yb - 4 - snow
        rect(px, top, 1, snow, px < apexX ? '#f4f8fc' : '#d6e6f4')
        rect(px, top - 1, 1, 1, SNOW_TILE.outline)
        rect(px, top, 1, 1, '#ffffff')
        // Icicles grow unevenly: a slow wave (`crowd`) makes some stretches of the eave crowded
        // and others sparse, and lengths are random but squared, so most are short and a few
        // are very long. Long ones are thicker at the top.
        const crowd = 0.5 + 0.5 * Math.sin(rel * 0.11 + 1.3) * Math.sin(rel * 0.045)
        if (t > 0.08 && rel - lastIcicle >= 2 && hash(rel * 7 + 1) < 0.12 + crowd * 0.65) {
            const r = hash(rel * 13 + 3)
            const len = 2 + Math.floor(r * r * (9 + t * 17))
            const topW = len > 12 ? 3 : len > 6 ? 2 : 1
            drawIcicle(px, yb + scallop, len, topW)
            lastIcicle = rel + topW
        }
        if (mod(rel, 6) === 3) rect(px, yb + 1, 2, 2, lightColor(Math.floor(rel / 6)))   // lights
    }

    // Extra strings of lights: down both corners, around the arched door, and in swags
    // under the gable
    for (let y = wallTop + 3, n = 0; y < base - 8; y += 6, n++) {
        rect(x - 3, y, 2, 2, lightColor(n))
        rect(x + W + 2, y, 2, 2, lightColor(n + 2))
    }
    for (let y = base - DH - 4, n = 0; y < base - 2; y += 4, n++) {
        const span = doorSpan(g, y + 4) || doorSpan(g, y + 6)
        if (!span) continue
        rect(span[0] - 5, y, 2, 2, lightColor(n + 1))
        rect(span[1] + 3, y, 2, 2, lightColor(n + 3))
    }
    rect(dx + g.archR - 1, base - DH - 5, 2, 2, lightColor(0))
    for (let i = 0; i < W; i++) {
        const sag = Math.round(Math.sin(Math.PI * mod(i, 22) / 22) * 3)
        rect(x + i, wallTop - 2 + sag, 1, 1, '#2a1a12')
        if (mod(i, 22) % 5 === 3) rect(x + i, wallTop - 1 + sag, 2, 2, lightColor(Math.floor(i / 5) + 1))
    }

    // Warm glow from the doorway on the wall around it
    disc(dx + g.archR, base - 14, 22, 'rgba(255, 200, 100, 0.06)')
    disc(dx + g.archR, base - 14, 15, 'rgba(255, 200, 100, 0.06)')
}

// The open door, swung out towards us: drawn after the elf, so he passes behind it.
function drawCabinLeaf() {
    const g = cabinGeometry()
    if (!g.visible) return
    const { base, dx } = g
    const DH = CABIN.doorHeight
    const lx = dx - 11, lw = 8
    for (let y = base - DH + 2; y < base; y++) {
        const dy = Math.max(0, base - DH + 6 - y)              // rounded top to match the arch
        const inset = Math.min(lw, Math.round(dy * 0.9))
        rect(lx + inset, y, lw - inset, 1, '#a0282a')
        rect(lx + inset, y, 1, 1, '#6e1a1c')
    }
    rect(lx + 4, base - DH + 8, 1, DH - 12, '#c23a3c')
    rect(lx + 2, base - 16, 2, 2, '#ffd23f')                   // door handle
    disc(lx + 4, base - DH + 12, 2, '#2f7a3f')                 // mini wreath
    rect(lx + 4, base - DH + 14, 1, 1, '#d42a2a')
}

// Little sparkles that burst out when a present is collected.
let effects = []

function burst(x, y) {
    for (let i = 0; i < 14; i++) {
        const angle = i * Math.PI / 7
        effects.push({ x, y, vx: Math.cos(angle) * 1.2, vy: Math.sin(angle) * 1.2, life: 22 })
    }
}

function drawEffects() {
    effects.forEach(e => {
        e.x += e.vx
        e.y += e.vy
        if (e.gravity) {            // snow chunks: they fall
            e.vy += e.gravity
            e.vx *= 0.98
        } else {                    // sparkles: they slow down and hang in the air
            e.vx *= 0.94
            e.vy *= 0.94
        }
        e.life--
        const color = e.color || (e.life % 4 < 2 ? '#ffd23f' : '#ffffff')
        rect(Math.round(e.x - P(scrollOffset)), Math.round(e.y), e.size || 1, e.size || 1, color)
    })
    effects = effects.filter(e => e.life > 0)
}

// Present counter in the top-left corner.
// A tiny 3 × 5 font for the progress percentage
const DIGIT_FONT = {
    0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'],
    3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'],
    6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
    9: ['###', '#.#', '###', '..#', '###'], '%': ['#.#', '..#', '.#.', '#..', '#.#'],
}

// Progress bar across the top, like Geometry Dash: how far the elf is from the start to
// the cabin door. It fills with candy-cane stripes that slowly slide along, and shows a percentage.
function drawProgressBar() {
    const progress = Math.max(0, Math.min(1, (player.position.x + scrollOffset) / DOOR.x))
    // Centred, but always clear of the present/axe counters on the left and with room
    // for the percentage on the right (this matters on narrow phone screens)
    let barW = Math.min(160, Math.floor(buffer.width * 0.45))
    const x0 = Math.max(72, Math.floor((buffer.width - barW) / 2)), y0 = 6, h = 5
    barW = Math.min(barW, buffer.width - x0 - 22)
    const filled = Math.round(barW * progress)
    rect(x0 - 2, y0 - 2, barW + 4, h + 4, '#1b1b1b')                 // outline
    rect(x0 - 1, y0 - 1, barW + 2, h + 2, '#f4f4f4')                 // white rim
    rect(x0, y0, barW, h, '#2a3550')                                 // empty part
    for (let i = 0; i < filled; i++) {
        for (let r = 0; r < h; r++) {
            const stripe = mod(i + r - Math.floor(frame / 4), 6) < 3  // diagonal stripes that scroll
            rect(x0 + i, y0 + r, 1, 1, stripe ? '#e02b2b' : '#f4f4f4')
        }
    }
    if (filled > 0) rect(x0, y0, filled, 1, 'rgba(255, 255, 255, 0.35)')   // shine along the top
    const text = `${Math.floor(progress * 100)}%`
    drawPixelText(text, x0 + barW + 6, y0, '#1b1b1b', DIGIT_FONT)    // shadow
    drawPixelText(text, x0 + barW + 5, y0 - 1, '#ffffff', DIGIT_FONT)
}

function drawHUD() {
    drawProgressBar()
    rect(3, 3, 44, 20, 'rgba(8, 18, 38, 0.55)')
    drawPresent(5, 5, 0, PRESENT_PALETTES[0])
    ctx.fillStyle = '#ffffff'
    ctx.font = '8px "Press Start 2P", monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(`${collected}/${PRESENTS.length}`, 20, 10)
    if (axeCount > 0) {                                  // carrying an axe
        rect(50, 3, 18, 24, 'rgba(8, 18, 38, 0.55)')
        drawAxeIcon(52, 5)
    }
}

// =====================================================================
//  PLAYER (the elf)
// =====================================================================
class Player {
    constructor(){
        this.position = { x: 100, y: -50 } // starts above the screen and drops in
        this.velocity = { x: 0, y: 0 }
        this.width = 30
        this.height = 30
        this.canJump = false
        this.facingLeft = false
        this.walking = false
        this.entering = false // true once he steps into the cabin doorway
        this.slipping = false // true while falling into a smashed snowman
        this.stunT = 0        // > 0 while lying in the snow / getting up (counts frames)
        this.chopping = null  // { site, t } while swinging the axe
        this.fallT = 0        // > 0 once he's dropped into a candy cane pit (counts frames)
    }

    draw() {
        const x = P(this.position.x), y = P(this.position.y)
        if (this.chopping) {                        // swinging the axe: raised behind him, then chopping forward
            drawSprite(ELF_STAND, ELF_COLORS, x, y - ELF_HAT_ROWS, false)
            // The axe sprite rotated around his hand: tipped back over his shoulder while
            // winding up, then swung forward into the trunk.
            const phase = this.chopping.t % 25
            const angle = phase < 15 ? -0.5 - phase * 0.02 : 1.35
            ctx.save()
            ctx.translate(x + 11, y + 12)
            ctx.rotate(angle)
            ctx.drawImage(getAxeImage(), -12, -19)
            ctx.restore()
            return
        }
        if (this.stunT > 0) {                       // slipped into a snow pile
            const t = this.stunT
            if (t < 55) {
                drawSprite(ELF_LYING, ELF_COLORS, x - 2, y, this.facingLeft)
                for (let i = 0; i < 9; i++) {       // clumps of snow lying on him
                    rect(x + Math.floor(hash(i * 7) * 15), y + 7 + Math.floor(hash(i * 3) * 7), 2, 1, i % 3 ? '#f4f8fc' : '#c9d9e8')
                }
            } else if (t < 80) {
                drawSprite(ELF_SIT, ELF_COLORS, x, y - 2, this.facingLeft)
                rect(x + 2, y + 2, 3, 1, '#f4f8fc')  // snow still on his hat
            } else {
                // Back on his feet, patting the snow off his hat (hand on the brim, then on top)
                drawSprite(ELF_BRUSH[Math.floor(t / 8) % 2], ELF_COLORS, x, y - ELF_HAT_ROWS, this.facingLeft)
                const left = Math.max(0, Math.floor((STUN_LENGTH - t) / 14))   // snow still on the hat
                for (let i = 0; i < left; i++) rect(x + 4 + i * 2, y - ELF_HAT_ROWS + 1 + (i % 2), 2, 1, '#f4f8fc')
            }
            return
        }
        if (this.fallT > 0) {                      // falling onto the candy canes: flailing and screaming
            drawFlailingElf(x, y - ELF_HAT_ROWS, this.fallT, this.facingLeft)
            return
        }
        // In the air → jump pose. Walking → 4-frame walk cycle. Standing still → stand pose.
        let sprite = ELF_STAND
        if (!this.canJump) sprite = ELF_JUMP
        else if (this.walking) sprite = ELF_WALK[Math.floor(frame / 6) % ELF_WALK.length]
        drawSprite(sprite, ELF_COLORS, x, y - ELF_HAT_ROWS, this.facingLeft)
    }

    update(){
        this.position.x += this.velocity.x
        this.position.y += this.velocity.y
        this.velocity.y += gravity
        this.canJump = false // set back to true below if we land on something
    }

    jump() {
        if (this.canJump && !this.entering && !this.stunT && !this.chopping) {
            playJumpSound()
            this.velocity.y = -JUMP_STRENGTH
            this.canJump = false
        }
    }
}

// Falling into a pit: only the body and head of the sprite are used (no arms or legs);
// the arms and legs are drawn as pixel lines that swing to new positions every 4 frames,
// so he flails. The whole elf also wobbles (a small rotation), his eyes squeeze shut, his
// mouth opens in a scream and tears fly off. Only the drawing changes: the physics (his
// fall) is exactly the same as any other fall.
const ELF_FLAIL_BODY = editSprite(ELF_BODY, HAND_DOWN_GONE)
const FLAIL_POSES = [                       // [back arm, front arm, back leg, front leg]: end points
    [[0, 6], [15, 7], [3, 21], [12, 20]],
    [[-1, 14], [16, 11], [6, 22], [14, 18]],
    [[1, 5], [14, 4], [2, 19], [10, 22]],
    [[-2, 10], [16, 14], [5, 20], [13, 21]],
]
// He's drawn unrotated into a small scratch canvas first, then that picture is rotated
// onto the screen with smoothing off. (Rotating the pixel rectangles directly would blur
// their edges: the browser anti-aliases shapes, and imageSmoothingEnabled only affects images.)
let flailCanvas = null
function drawFlailingElf(screenX, screenY, t, flip) {
    if (!flailCanvas) {
        flailCanvas = document.createElement('canvas')
        flailCanvas.width = 26
        flailCanvas.height = 30
    }
    renderTo(flailCanvas, () => {
        ctx.clearRect(0, 0, 26, 30)
        drawFlailParts(5, 3, t, flip)
    })
    ctx.save()
    ctx.imageSmoothingEnabled = false
    ctx.translate(screenX + 7, screenY + 12)
    ctx.rotate(Math.round(Math.sin(t * 0.7) * 2) * 0.12)       // snaps between a few tilts
    ctx.drawImage(flailCanvas, -12, -15)
    ctx.restore()
    if (t % 5 === 0) {                                          // tears flying off
        const fx = c => flip ? 14 - c : c
        effects.push({ x: screenX + fx(11), y: screenY + 7, vx: (flip ? 1 : -1) * (0.4 + Math.random() * 0.6),
            vy: -1.2 - Math.random(), life: 20, gravity: 0.05, color: '#8fd3ff' })
    }
}

function drawFlailParts(x, y, t, flip) {
    const fx = c => flip ? 14 - c : c            // mirror a column when he faces left
    const pose = FLAIL_POSES[Math.floor(t / 4) % FLAIL_POSES.length]
    const limb = (from, to, color, end) => {
        const [x0, y0] = [x + fx(from[0]), y + from[1]], [x1, y1] = [x + fx(to[0]), y + to[1]]
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) pixelLine(x0 + dx, y0 + dy, x1 + dx, y1 + dy, '#2a1a12')
        pixelLine(x0, y0, x1, y1, color)
        rect(x1 - 1, y1 - 1, 3, 3, '#2a1a12')
        rect(x1 - (flip ? 1 : 0), y1 - 1 + (end === 'boot' ? 1 : 0), 2, 2, end === 'boot' ? ELF_COLORS.B : ELF_COLORS.S)
    }
    limb([4, 12], pose[0], ELF_COLORS.G, 'hand')     // back arm, behind the body
    limb([6, 16], pose[2], ELF_COLORS.R, 'boot')     // back leg
    drawSprite(ELF_FLAIL_BODY, ELF_COLORS, x, y, flip)
    limb([9, 16], pose[3], ELF_COLORS.R, 'boot')     // front leg
    limb([10, 12], pose[1], ELF_COLORS.G, 'hand')    // front arm, in front
    rect(x + fx(11) - (flip ? 1 : 0), y + 7, 2, 1, ELF_COLORS.k)      // eye squeezed shut
    rect(x + fx(9) - (flip ? 1 : 0), y + 9, 2, 2, '#5a1010')          // mouth wide open
}

// =====================================================================
//  SOUND
//  Every sound is made in code with the Web Audio API, so there are no sound files
//  to host or load. The building blocks:
//    - oscillators: tones. Sine and triangle waves sound soft and smooth; square and
//      sawtooth sound buzzy ("chiptune"), so those are only used through a filter.
//    - noise: random samples, shaped by filters, for snow crunches, breath, wind, bells
//    - filters: a low-pass filter removes harsh high frequencies (that's what makes a
//      sound "smooth" instead of "8-bit")
//    - reverb: a ConvolverNode adds a soft echo, like playing in a room or outdoors
//    - gain nodes: volume knobs, used for fades and the master volume
//  Browsers only allow sound after the player clicks or presses a key, so the audio is
//  switched on by Start (initAudio). Press M to mute or unmute.
// =====================================================================
let audio = null, master = null, reverb = null, noiseBuffer = null
let windGain = null, musicGain = null
let muted = false

function initAudio() {
    // iPhones: treat the game's sound like media playback, so it isn't muted by the
    // ringer / silent switch (Safari 17+; older browsers just skip this line).
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch (e) {}
    if (audio) {
        // 'suspended' (not unlocked yet) or 'interrupted' (iPhone paused it: a call, the
        // app in the background...): ask to resume. Only works inside a tap or key press.
        if (audio.state !== 'running') audio.resume().catch(() => {})
        return
    }
    try {
        audio = new (window.AudioContext || window.webkitAudioContext)()
    } catch (e) {
        audio = null          // no sound available: the game works fine without it
        return
    }
    buildAudioGraph(audio)
    loadSounds()
}

// Sets up the shared parts: master volume, reverb, noise, wind and the music channel.
// (Kept separate so the same setup can also render sounds offline for testing.)
function buildAudioGraph(context) {
    master = context.createGain()
    master.gain.value = muted ? 0 : 0.8
    master.connect(context.destination)

    // Noise: two seconds of random samples, reused by every noisy sound
    noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

    // Reverb: its "impulse response" is 2.5 seconds of noise that fades away. Feeding a
    // sound through it smears it into a soft tail, like an echo in snowy woods.
    const length = context.sampleRate * 2.5
    const impulse = context.createBuffer(2, length, context.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
        const d = impulse.getChannelData(ch)
        for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3)
    }
    reverb = context.createConvolver()
    reverb.buffer = impulse
    const reverbLevel = context.createGain()
    reverbLevel.gain.value = 0.35
    reverb.connect(reverbLevel).connect(master)

    startWind(context)
    sleighGain = context.createGain()
    sleighGain.gain.value = 0
    sleighPan = context.createStereoPanner()
    const sleighEcho = context.createGain()
    sleighEcho.gain.value = 0.6        // extra echo, so the laugh rings out softly
    sleighGain.connect(sleighPan).connect(master)
    sleighPan.connect(sleighEcho).connect(reverb)
    musicGain = context.createGain()
    musicGain.gain.value = 0
    musicGain.connect(master)
    const musicReverb = context.createGain()               // the music gets extra reverb
    musicReverb.gain.value = 0.6
    musicGain.connect(musicReverb).connect(reverb)
}

function toggleMute() {
    muted = !muted
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, audio.currentTime, 0.05)
}

// One note. Options: wave type, volume, a pitch slide (freqEnd), attack and release
// times, a low-pass filter (lowpass, in Hz), how much goes to the reverb (wet 0–1), and
// where it's plugged in (dest, the master volume by default).
function tone(freq, when, dur, { type = 'sine', volume = 0.1, freqEnd = null, attack = 0.01,
    lowpass = null, wet = 0.2, dest = master, vibrato = 0 } = {}) {
    if (!audio) return
    const t = audio.currentTime + when
    const osc = audio.createOscillator(), gain = audio.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur)
    if (vibrato) {                                           // a gentle wobble in pitch
        const lfo = audio.createOscillator(), depth = audio.createGain()
        lfo.frequency.value = 5.5
        depth.gain.value = freq * vibrato
        lfo.connect(depth).connect(osc.frequency)
        lfo.start(t)
        lfo.stop(t + dur + 0.1)
    }
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    let out = osc.connect(gain)
    if (lowpass) {
        const f = audio.createBiquadFilter()
        f.type = 'lowpass'
        f.frequency.value = lowpass
        out = out.connect(f)
    }
    out.connect(dest)
    if (wet > 0) {
        const send = audio.createGain()
        send.gain.value = wet
        out.connect(send).connect(reverb)
    }
    osc.start(t)
    osc.stop(t + dur + 0.1)
}

// A short burst of filtered noise: low filter = dull crunch, band filter = breath or hiss.
function noise(when, dur, { volume = 0.1, filter = 'lowpass', freq = 1000, freqEnd = null, q = 1,
    attack = 0.003, wet = 0, dest = master } = {}) {
    if (!audio) return
    const t = audio.currentTime + when
    const src = audio.createBufferSource(), f = audio.createBiquadFilter(), gain = audio.createGain()
    src.buffer = noiseBuffer
    f.type = filter
    f.frequency.setValueAtTime(freq, t)
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur)
    f.Q.value = q
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    const out = src.connect(f).connect(gain)
    out.connect(dest)
    if (wet > 0) {
        const send = audio.createGain()
        send.gain.value = wet
        out.connect(send).connect(reverb)
    }
    src.start(t, Math.random() * 1.5)      // start somewhere random in the noise so no two sound the same
    src.stop(t + dur + 0.05)
}

// ---- The individual sound effects ----

function playStartSound() {                              // a soft, bright two-note chime
    tone(784, 0, 0.5, { type: 'triangle', volume: 0.09, wet: 0.4 })
    tone(1175, 0.1, 0.7, { type: 'triangle', volume: 0.08, wet: 0.4 })
    tone(1568, 0.1, 0.4, { type: 'sine', volume: 0.03, wet: 0.4 })
}

function playFinishSound() {                             // a warm brass fanfare
    const notes = [[523, 0, 0.18], [659, 0.18, 0.18], [784, 0.36, 0.18], [1047, 0.54, 1.2]]
    notes.forEach(([f, when, dur]) => {
        // sawtooth through a low-pass filter, with a slow attack and vibrato, sounds like a horn
        tone(f, when, dur, { type: 'sawtooth', volume: 0.07, attack: 0.04, lowpass: 1600, vibrato: 0.006, wet: 0.5 })
        tone(f * 0.75, when, dur, { type: 'sawtooth', volume: 0.04, attack: 0.05, lowpass: 1200, vibrato: 0.006, wet: 0.5 })
    })
    ;[1047, 1319, 1568].forEach(f => tone(f, 0.54, 1.6, { type: 'sine', volume: 0.03, attack: 0.1, wet: 0.6 }))  // shimmer
}

function playPresentSound() {                            // a sparkly three-note chime
    ;[1319, 1568, 2093].forEach((f, i) => {
        tone(f, i * 0.07, 0.6, { type: 'sine', volume: 0.07, wet: 0.5 })
        tone(f * 2, i * 0.07, 0.25, { type: 'sine', volume: 0.015, wet: 0.5 })
    })
}

let stepCount = 0
function playStepSound() {                               // boots pressing into snow: a soft crunch
    stepCount++
    noise(0, 0.11, { volume: 0.14, filter: 'lowpass', freq: stepCount % 2 ? 800 : 1050, attack: 0.01 })
    noise(0.02, 0.07, { volume: 0.035, filter: 'bandpass', freq: 2600, q: 1.5, attack: 0.01 })
}

let jumpCount = 0
// The elf's scream: a high "aaaaah!" that rises and then falls away. A buzzy sawtooth
// wave is the "voice"; two band-pass filters act like a mouth shape (formants), which
// turns the buzz into a vowel ("ah"). A fast vibrato makes it shaky and panicky, and a
// bit of breathy noise goes along with it.
function playScreamSound() {
    if (!audio) return
    const t = audio.currentTime, dur = 1.1
    const osc = audio.createOscillator(), voice = audio.createGain(), out = audio.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(700, t)
    osc.frequency.exponentialRampToValueAtTime(1150, t + 0.18)
    osc.frequency.setValueAtTime(1150, t + 0.45)
    osc.frequency.exponentialRampToValueAtTime(420, t + dur)
    const lfo = audio.createOscillator(), depth = audio.createGain()
    lfo.frequency.value = 11
    depth.gain.value = 45
    lfo.connect(depth).connect(osc.frequency)
    osc.connect(voice)
    ;[[1100, 5, 1], [2700, 7, 0.5]].forEach(([f, q, level]) => {     // the "ah" mouth shape
        const band = audio.createBiquadFilter(), g = audio.createGain()
        band.type = 'bandpass'
        band.frequency.value = f
        band.Q.value = q
        g.gain.value = level
        voice.connect(band).connect(g).connect(out)
    })
    out.gain.setValueAtTime(0.0001, t)
    out.gain.exponentialRampToValueAtTime(0.5, t + 0.05)
    out.gain.setValueAtTime(0.5, t + 0.5)
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    out.connect(master)
    const send = audio.createGain()
    send.gain.value = 0.35
    out.connect(send).connect(reverb)
    osc.start(t); lfo.start(t)
    osc.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1)
    noise(0, 0.6, { volume: 0.02, filter: 'bandpass', freq: 1600, q: 1.2, attack: 0.04, wet: 0.3 })
}

function playJumpSound() {                               // a little "hup!" breath, and now and then a giggle
    jumpCount++
    noise(0, 0.16, { volume: 0.045, filter: 'bandpass', freq: 800, freqEnd: 1800, q: 1.2, attack: 0.02 })
    tone(440, 0, 0.14, { type: 'triangle', volume: 0.03, freqEnd: 600, lowpass: 1500, wet: 0.1 })
    if (jumpCount % 4 === 0) {                           // "hee-hee"
        tone(820, 0.1, 0.09, { type: 'triangle', volume: 0.03, freqEnd: 980, vibrato: 0.02, wet: 0.2 })
        tone(900, 0.2, 0.1, { type: 'triangle', volume: 0.03, freqEnd: 1080, vibrato: 0.02, wet: 0.2 })
    }
}

function playFallSound() {                               // a wobbly "whoooa", then a soft crunch of snow
    tone(700, 0, 0.45, { type: 'triangle', volume: 0.07, freqEnd: 240, vibrato: 0.03, lowpass: 2000, wet: 0.2 })
    noise(0.3, 0.3, { volume: 0.12, filter: 'lowpass', freq: 1000, attack: 0.01 })
}

// "Ho ho ho": a recording (sounds/santa-ho-ho-ho.mp3), cut down to just the laugh. It's
// loaded once, decoded into an AudioBuffer, and played through its own volume knob
// (sleighGain) and a stereo panner, so it fades in and out and moves across the speakers
// with the sleigh. If the file can't load, the game simply carries on without it.
let hoHoBuffer = null, sleighGain = null, sleighPan = null
const SLEIGH_VOLUME = 0.11          // quiet: he's far away in the sky
const HO_HO_AT = [0.3, 0.68]        // play the laugh when the sleigh is 30% and 68% of the way across

function loadSounds() {
    fetch('sounds/santa-ho-ho-ho.mp3')
        .then(response => response.arrayBuffer())
        .then(data => audio.decodeAudioData(data))
        .then(buffer => { hoHoBuffer = buffer })
        .catch(() => {})
}

function playHoHoHo() {
    if (!audio || !hoHoBuffer) return
    const src = audio.createBufferSource()
    src.buffer = hoHoBuffer
    src.connect(sleighGain)
    src.start()
}

function playAxePickupSound() {                          // a bright metallic "shing"
    tone(1760, 0, 0.6, { type: 'sine', volume: 0.05, wet: 0.5 })
    tone(2637, 0.01, 0.4, { type: 'sine', volume: 0.03, wet: 0.5 })
    tone(3951, 0.02, 0.25, { type: 'sine', volume: 0.015, wet: 0.5 })
}

function playChopSound() {                               // the axe biting into wood: a click and a hollow thunk
    noise(0, 0.045, { volume: 0.16, filter: 'bandpass', freq: 2400, q: 1.2, attack: 0.001 })
    tone(210, 0, 0.14, { type: 'sine', volume: 0.16, freqEnd: 105, attack: 0.002, wet: 0.2 })
    tone(420, 0, 0.07, { type: 'triangle', volume: 0.05, freqEnd: 260, attack: 0.002 })
    noise(0.005, 0.16, { volume: 0.09, filter: 'lowpass', freq: 800, attack: 0.002, wet: 0.2 })
}

// The tree going over: a deep creak, lots of small cracks and snaps of splitting wood,
// and the whoosh of the branches swinging through the air.
function playTreeFallSound() {
    if (!audio) return
    const t = audio.currentTime
    const creak = audio.createOscillator(), f = audio.createBiquadFilter(), env = audio.createGain()
    creak.type = 'sawtooth'
    creak.frequency.setValueAtTime(70, t)
    creak.frequency.linearRampToValueAtTime(140, t + 0.7)
    creak.frequency.linearRampToValueAtTime(90, t + 1.2)
    f.type = 'bandpass'
    f.frequency.value = 520
    f.Q.value = 5
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(0.24, t + 0.4)
    env.gain.exponentialRampToValueAtTime(0.0001, t + 1.2)
    creak.connect(f).connect(env).connect(master)
    const send = audio.createGain()
    send.gain.value = 0.3
    env.connect(send).connect(reverb)
    creak.start(t)
    creak.stop(t + 1.3)
    for (let i = 0; i < 28; i++) {                       // crackles: tiny snaps at random moments, faster towards the end
        const when = Math.pow(Math.random(), 0.7) * 1.2
        noise(when, 0.015 + Math.random() * 0.03, { volume: 0.07 + Math.random() * 0.14,
            filter: 'bandpass', freq: 1500 + Math.random() * 3500, q: 2, attack: 0.001 })
    }
    noise(0.55, 0.65, { volume: 0.12, filter: 'bandpass', freq: 300, freqEnd: 1300, q: 0.8, attack: 0.3, wet: 0.3 })  // whoosh
}

// It lands: a heavy thud, a puff of snow, and all its ornaments and bells jingling
function playTreeLandSound() {
    tone(75, 0, 0.55, { type: 'sine', volume: 0.26, freqEnd: 38, attack: 0.003, wet: 0.3 })
    noise(0, 0.4, { volume: 0.2, filter: 'lowpass', freq: 450, attack: 0.002, wet: 0.3 })
    noise(0.02, 0.6, { volume: 0.05, filter: 'highpass', freq: 4000, attack: 0.02, wet: 0.3 })
    const bells = [2093, 2349, 2637, 3136, 3520, 4186]
    for (let i = 0; i < 16; i++) {
        tone(pick(bells), 0.03 + Math.random() * 0.8, 0.45, { type: 'sine', volume: 0.015 + Math.random() * 0.02, wet: 0.5 })
    }
}

// ---- Wind: a whistling winter wind, always on, quiet, a bit stronger up high ----
// Whistling comes from noise through VERY narrow band filters: so little is let through
// that what's left is almost a pure tone, a breathy whistle. Two whistles at different
// pitches slowly slide up and down on their own (oscillators at unrelated speeds), so it
// sounds like wind gusting past trees instead of a steady beep. A faint low rumble sits
// underneath. (There's no high hiss any more.)
function startWind(context) {
    const src = context.createBufferSource()
    src.buffer = noiseBuffer
    src.loop = true
    windGain = context.createGain()
    windGain.gain.value = 0
    windGain.connect(master)

    const wobble = (param, speed, depth) => {       // a slow oscillator that moves a setting up and down
        const lfo = context.createOscillator(), amount = context.createGain()
        lfo.frequency.value = speed
        amount.gain.value = depth
        lfo.connect(amount).connect(param)
        lfo.start()
    }
    const layer = (type, freq, q, level) => {
        const f = context.createBiquadFilter(), g = context.createGain()
        f.type = type
        f.frequency.value = freq
        f.Q.value = q
        g.gain.value = level
        src.connect(f).connect(g).connect(windGain)
        return { filter: f, gain: g }
    }
    const whistle1 = layer('bandpass', 760, 28, 5.5)
    wobble(whistle1.filter.frequency, 0.11, 240)
    wobble(whistle1.filter.frequency, 0.043, 120)
    wobble(whistle1.gain.gain, 0.07, 3)
    const whistle2 = layer('bandpass', 1240, 34, 3.5)
    wobble(whistle2.filter.frequency, 0.17, 300)
    wobble(whistle2.gain.gain, 0.053, 2.2)
    layer('lowpass', 150, 0.7, 0.3)                  // faint rumble
    src.start()
}

// ---- Jingle Bells near the cabin (the 1857 tune is public domain) ----
// Arranged in four parts: a music-box melody, soft chords, a bass line and sleigh bells.
// Melody notes are [frequency, length in beats]; each bar of the song has one chord.
const N = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99 }
const MELODY = [
    [N.E, 1], [N.E, 1], [N.E, 2], [N.E, 1], [N.E, 1], [N.E, 2],
    [N.E, 1], [N.G, 1], [N.C, 1.5], [N.D, 0.5], [N.E, 4],
    [N.F, 1], [N.F, 1], [N.F, 1.5], [N.F, 0.5], [N.F, 1], [N.E, 1], [N.E, 1], [N.E, 0.5], [N.E, 0.5],
    [N.E, 1], [N.D, 1], [N.D, 1], [N.E, 1], [N.D, 2], [N.G, 2],
    [N.E, 1], [N.E, 1], [N.E, 2], [N.E, 1], [N.E, 1], [N.E, 2],
    [N.E, 1], [N.G, 1], [N.C, 1.5], [N.D, 0.5], [N.E, 4],
    [N.F, 1], [N.F, 1], [N.F, 1.5], [N.F, 0.5], [N.F, 1], [N.E, 1], [N.E, 1], [N.E, 0.5], [N.E, 0.5],
    [N.G, 1], [N.G, 1], [N.F, 1], [N.D, 1], [N.C, 4], [0, 4],
]
const CHORDS = {                                           // the notes of each chord, and its bass note
    C: { notes: [261.63, 329.63, 392.0], bass: 130.81 },
    F: { notes: [261.63, 349.23, 440.0], bass: 174.61 },
    G: { notes: [246.94, 293.66, 392.0, 349.23], bass: 98.0 },   // G7
}
const BARS = ['C', 'C', 'C', 'C', 'F', 'C', 'G', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C', 'C']
const BEAT = 0.34                                          // seconds per beat
const SONG_BEATS = BARS.length * 4

// The whole song as a list of timed events (in beats), sorted, so one scheduler plays every part.
const SONG = (() => {
    const events = []
    let beat = 0
    MELODY.forEach(([freq, beats]) => {
        if (freq) events.push({ at: beat, part: 'melody', freq, beats })
        beat += beats
    })
    BARS.forEach((name, bar) => {
        const chord = CHORDS[name], start = bar * 4
        if (bar === BARS.length - 1) return                 // the last bar is a rest before the song loops
        events.push({ at: start, part: 'chord', chord, beats: 4 })
        events.push({ at: start, part: 'bass', freq: chord.bass, beats: 2 })
        events.push({ at: start + 2, part: 'bass', freq: chord.bass * 1.5, beats: 2 })   // the fifth
        for (let b = 0; b < 4; b++) {
            events.push({ at: start + b, part: 'bells', accent: true })
            events.push({ at: start + b + 0.5, part: 'bells', accent: false })
        }
    })
    return events.sort((a, b) => a.at - b.at)
})()

// The four instruments, all smooth: sines and triangles, gentle attacks, filtered, into reverb
function playSongEvent(e, when) {
    const d = e.beats * BEAT
    const opts = { dest: musicGain, wet: 0 }                // the music channel has its own reverb
    if (e.part === 'melody') {                               // music box / celesta: a sine, plus a quiet bright overtone
        tone(e.freq, when, d * 1.6 + 0.3, { ...opts, type: 'sine', volume: 0.32, attack: 0.008 })
        tone(e.freq * 2, when, d * 0.8 + 0.1, { ...opts, type: 'sine', volume: 0.08, attack: 0.005 })
        tone(e.freq * 3, when, 0.25, { ...opts, type: 'sine', volume: 0.025, attack: 0.003 })
    } else if (e.part === 'chord') {                         // warm pad: two slightly detuned triangles per note
        e.chord.notes.forEach(f => {
            tone(f, when, d, { ...opts, type: 'triangle', volume: 0.035, attack: 0.25, lowpass: 900 })
            tone(f * 1.004, when, d, { ...opts, type: 'triangle', volume: 0.035, attack: 0.3, lowpass: 900 })
        })
    } else if (e.part === 'bass') {                          // soft plucked bass
        tone(e.freq, when, d * 0.9, { ...opts, type: 'triangle', volume: 0.16, attack: 0.01, lowpass: 600 })
    } else if (e.part === 'bells') {                         // sleigh bells: a bright shake of high noise
        noise(when, e.accent ? 0.12 : 0.07, { dest: musicGain, volume: e.accent ? 0.06 : 0.03,
            filter: 'highpass', freq: 7000, attack: 0.004 })
    }
}

const music = { index: 0, songStart: -1, silentSince: -1 }
const MENU_MUSIC_VOLUME = 0.14
const MUSIC_RANGE = 1800                                   // world units: how far away you start to hear it

// Called every frame. Notes are scheduled a little ahead of time (a "lookahead"), because
// the browser plays audio on its own precise clock, while frames can be late.
function updateSound() {
    if (!audio || !windGain) return
    const now = audio.currentTime
    const playing = gameState === 'playing'

    // Wind: very quiet on the ground, a bit stronger ~200 units up
    const height = Math.max(0, Math.min(1, (GROUND_TOP - (player.position.y + player.height)) / 200))
    windGain.gain.setTargetAtTime(playing ? 0.007 + height * 0.025 : 0, now, 0.6)

    // Santa's laugh: its volume follows the sleigh, fading in as it flies into view and
    // out as it leaves, and it pans from the left speaker to the right as it crosses.
    let sleighVolume = 0
    if (sleigh.active && playing) {
        const travel = (sleigh.x - sleigh.startX) / (buffer.width + 10 - sleigh.startX)   // 0 → 1 across the screen
        sleighVolume = Math.max(0, Math.min(1, travel / 0.2, (1 - travel) / 0.2)) * SLEIGH_VOLUME
        sleighPan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, travel * 2 - 1)), now, 0.3)
        if (sleigh.hoPlayed < HO_HO_AT.length && travel >= HO_HO_AT[sleigh.hoPlayed]) {
            sleigh.hoPlayed++
            playHoHoHo()
        }
    }
    sleighGain.gain.setTargetAtTime(sleighVolume, now, 0.4)

    // Music (Jingle Bells), on one timeline the whole time:
    //  - menu: plays quietly; when you press Start it fades out quickly, along with the
    //    touch buttons sliding up (you start far from the cabin, so its volume is 0).
    //  - playing: silent far away, fading in as the elf gets closer to the cabin.
    //  - finished: the same song just keeps going (same volume rule, elf at the door), so
    //    the finish screen continues the cabin music instead of restarting it.
    const distance = CABIN.x - (player.position.x + scrollOffset)
    const closeness = Math.max(0, Math.min(1, 1 - distance / MUSIC_RANGE))
    const volume = gameState === 'menu' ? MENU_MUSIC_VOLUME : Math.pow(closeness, 1.6) * 0.17
    musicGain.gain.setTargetAtTime(volume, now, volume < 0.001 ? 0.25 : 0.8)
    if (volume >= 0.001) music.silentSince = -1
    else if (music.silentSince < 0) music.silentSince = now
    if (volume < 0.001 && now - music.silentSince > 1.5) {  // only once the fade-out has finished
        music.songStart = -1                               // start from the top next time
        return
    }
    if (music.songStart < 0) {
        music.songStart = now + 0.1
        music.index = 0
    }
    while (true) {
        const e = SONG[music.index]
        const at = music.songStart + e.at * BEAT
        if (at > now + 0.5) break
        if (at > now - 0.05) playSongEvent(e, at - now)
        music.index++
        if (music.index >= SONG.length) {                  // loop the song
            music.index = 0
            music.songStart += SONG_BEATS * BEAT
        }
    }
}

// =====================================================================
//  CHOPPING TREES
//  Each chop site has a tree at the edge of a long pit. With an axe, press E near it:
//  the elf swings three times, then the tree falls across the pit. Its fall is a tiny
//  physics simulation: an angle that speeds up as it tips (like gravity pulling it over),
//  a small bounce when it hits, then it rests flat and becomes a walkable bridge.
// =====================================================================
let chopSites = [], axes = [], axeCount = 0
let actionShown = false

function resetChopState() {
    chopSites = CHOP_SITES.map((c, i) => ({ ...c, index: 900 + i, state: 'standing', angle: 0, omega: 0, bounced: false, shake: 0 }))
    axes = AXES.map(a => ({ ...a, top: GROUND_TOP - (a.height || 0) - AXE_H - 10, collected: false }))
    axeCount = 0
}

// The axe, drawn as a sprite (14 × 20): a small steel head whose blade sweeps out to sharp
// points above and below, with a bright sharpened edge and light, mid and dark steel, a wooden handle with a highlight and grain running
// through the head, and a red leather grip wrapped near the end.
const AXE = [
    '..k',
    '.kWk',
    '.kWLkkkkk',
    'kWLLMMMDDkkgHk',
    'kWLLMMMDDkkgHk',
    '.kWLkkkkk.kgHk',
    '.kWk......kgHk',
    '..k.......kgHk',
    '..........kgHk',
    '..........kghk',
    '..........kgHk',
    '..........kgHk',
    '..........kghk',
    '..........kgHk',
    '..........kRRk',
    '..........kRrk',
    '..........kRRk',
    '..........kRrk',
    '..........kHHk',
    '...........kk',
].map(row => row.padEnd(14, '.'))
const AXE_COLORS = {
    k: '#1b1b1b', W: '#f4f8fc', L: '#d6dbe2', M: '#a7aeb8', D: '#6e7580',
    g: '#c49361', H: '#8a5a32', h: '#5a361c', R: '#a52525', r: '#6e1414'
}
const AXE_W = 28, AXE_H = 40      // pickup box, in world units
let axeImage = null               // the sprite drawn once into its own canvas, so it can be rotated when swung
function getAxeImage() {
    if (!axeImage) {
        axeImage = document.createElement('canvas')
        axeImage.width = 14
        axeImage.height = 20
        renderTo(axeImage, () => drawSprite(AXE, AXE_COLORS, 0, 0))
    }
    return axeImage
}

function drawAxeIcon(x, y) {
    drawSprite(AXE, AXE_COLORS, x, y)
}

function drawAxes() {
    axes.forEach((a, i) => {
        if (a.collected) return
        const x = P(a.x - scrollOffset)
        if (x < -30 || x > buffer.width + 30) return
        const bob = Math.round((Math.sin(frame * 0.05 + i) + 1) * 1.5)
        const y = P(a.top) - bob
        // A soft golden halo behind it, gently pulsing, so it stands out from the scenery
        const pulse = Math.sin(frame * 0.08) * 1.5
        disc(x + 7, y + 10, Math.round(17 + pulse), 'rgba(255, 205, 40, 0.14)')
        disc(x + 7, y + 10, Math.round(12 + pulse), 'rgba(255, 215, 60, 0.2)')
        disc(x + 7, y + 10, Math.round(8 + pulse), 'rgba(255, 235, 120, 0.28)')
        drawAxeIcon(x, y)
        for (let k = 0; k < 3; k++) {                        // sparkles circling it
            const ang = frame * 0.04 + k * 2.1
            if (mod(frame + k * 9, 30) < 20) rect(x + 7 + Math.round(Math.cos(ang) * 13), y + 10 + Math.round(Math.sin(ang) * 13), 1, 1, '#fff4c0')
        }
    })
}

function nearbyChopSite() {
    const elfRight = player.position.x + scrollOffset + player.width
    return chopSites.find(c => c.state === 'standing' && elfRight > c.pivot - 90 && elfRight < c.pivot + 24)
}

function tryChop() {
    const site = nearbyChopSite()
    if (!site || axeCount <= 0 || !player.canJump || player.chopping || player.stunT || player.entering) return
    axeCount--
    player.chopping = { site, t: 0 }
    player.facingLeft = false
}

// Called every frame while playing: the chop animation's strikes, then the fall.
function updateChopping() {
    const c = player.chopping
    if (c) {
        c.t++
        if (c.t === 20 || c.t === 45 || c.t === 70) {           // the axe hits the trunk
            playChopSound()
            c.site.shake = 6
            for (let i = 0; i < 8; i++) {                         // wood chips and a puff of snow
                effects.push({ x: P(c.site.pivot) - 1, y: GROUND_PX - 10 - Math.floor(Math.random() * 6),
                    vx: -0.4 - Math.random() * 1.2, vy: -0.6 - Math.random() * 1.2, life: 30, gravity: 0.1,
                    size: 1, color: i % 3 ? '#c49361' : '#f4f8fc' })
            }
        }
        if (c.t >= 84) {
            c.site.state = 'falling'
            playTreeFallSound()
            player.chopping = null
        }
    }
    chopSites.forEach(site => {
        if (site.shake > 0) site.shake--
        if (site.state !== 'falling') return
        site.omega += 0.0012 + Math.sin(site.angle) * 0.0045  // tips over faster and faster
        site.angle += site.omega
        if (site.angle >= Math.PI / 2) {
            site.angle = Math.PI / 2
            if (!site.bounced) {                                   // first hit: bounce a little, become a bridge
                site.bounced = true
                site.omega = -site.omega * 0.22
                playTreeLandSound()
                blocks.push(new Block({ x: site.pivot, y: GROUND_TOP, width: BRIDGE_LENGTH, height: TILE_UNITS, kind: 'bridge' }))
                snowBurst(P(site.pivot) + Math.floor(CHOP_TREE_HEIGHT * 0.6), GROUND_PX - 4)
            } else {
                site.state = 'fallen'
                site.omega = 0
            }
        }
    })
}

// The chop trees, in the level itself. The tree rotates around the bottom of its trunk;
// at exactly 90° the rotated picture is pixel-perfect, so the fallen bridge stays crisp.
function drawChopSites() {
    chopSites.forEach(site => {
        const px = P(site.pivot - scrollOffset)
        // Skip it only when no part of it can be on screen: standing, its branches reach
        // ~35 px either side of the trunk; lying down, it reaches CHOP_TREE_HEIGHT to the right.
        if (px + CHOP_TREE_HEIGHT + 40 < 0 || px - 40 > buffer.width) return
        const py = GROUND_PX - 5
        const img = treeImage(site.index, CHOP_TREE_HEIGHT)
        const shake = site.shake > 0 ? (site.shake % 2 ? 1 : -1) : 0
        ctx.save()
        ctx.translate(px + shake, py)
        ctx.rotate(site.angle)
        ctx.drawImage(img, -TREE_CANVAS_W / 2, -(CHOP_TREE_HEIGHT + 8))
        drawTreeLights(0, 0, CHOP_TREE_HEIGHT, site.index, true)
        ctx.restore()
        if (site.state !== 'standing') {                           // the stump left behind
            rect(px - 2, py, 4, 5, '#5a3a22')
            rect(px - 2, py, 4, 1, '#d9b07a')
        }
    })
}

// A see-through prompt above the elf when he's next to a tree that can be cut
function drawChopPrompt() {
    const site = nearbyChopSite()
    const canCut = !!site && axeCount > 0 && !player.chopping
    if (canCut !== actionShown) {                                  // phones: show or hide the CUT button
        actionShown = canCut
        actionButton.classList.toggle('show', canCut)
    }
    if (!site || player.chopping) return
    const text = axeCount > 0 ? 'E TO CUT' : 'FIND THE AXE'
    const w = text.length * 8 + 8, h = 13
    const x = P(player.position.x) + 7 - Math.floor(w / 2), y = P(player.position.y) - 30
    const pulse = 0.5 + Math.sin(frame * 0.1) * 0.1
    rect(x, y, w, h, `rgba(8, 16, 34, ${pulse})`)
    rect(x, y, w, 1, 'rgba(255, 255, 255, 0.3)')
    rect(x, y + h - 1, w, 1, 'rgba(255, 255, 255, 0.3)')
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
    ctx.font = '8px "Press Start 2P", monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(text, x + 4, y + 3)
}

// =====================================================================
//  GAME STATE
// =====================================================================
// 'menu' → 'playing' → 'finished' → (Play again) → 'playing'
let gameState = 'menu'
let frame = 0
let player = new Player()
let blocks = buildLevel()
let presents = []
let collected = 0
let snowmen = SNOWMEN.map(s => ({ ...s, smashed: false }))
let scrollOffset = 0
let startTime = 0

const keys = {
    right: { pressed: false },
    left: { pressed: false }
}

const menuScreen = document.getElementById('menu')
const finishScreen = document.getElementById('finish')
const finishTime = document.getElementById('finish-time')
const finishPresents = document.getElementById('finish-presents')

function resetPresents() {
    presents = PRESENTS.map(p => ({ ...p, top: GROUND_TOP - restingHeight(p) - PRESENT_SIZE, collected: false }))
    collected = 0
}
resetPresents()
resetChopState()

function startGame() {
    initAudio()
    playStartSound()
    player = new Player()
    blocks = buildLevel()
    resetPresents()
    snowmen = SNOWMEN.map(s => ({ ...s, smashed: false }))
    resetChopState()
    santaScene.t = -1
    santaScene.peekT = -1
    effects = []
    scrollOffset = 0
    keys.left.pressed = false
    keys.right.pressed = false
    startTime = performance.now()
    gameState = 'playing'
    controlsTarget = 1                 // slide the touch buttons up
    menuScreen.classList.add('hidden')
    finishScreen.classList.add('hidden')
}

function finishGame() {
    gameState = 'finished'
    controlsTarget = 0                 // tuck the touch buttons away again
    playFinishSound()
    const seconds = ((performance.now() - startTime) / 1000).toFixed(1)
    finishTime.textContent = `Time: ${seconds}s`
    finishPresents.textContent = collected === PRESENTS.length
        ? `Presents: ${collected} / ${PRESENTS.length} - you found them all!`
        : `Presents: ${collected} / ${PRESENTS.length}`
    finishScreen.classList.remove('hidden')
}

document.getElementById('start-button').addEventListener('click', startGame)
// Browsers don't allow a page to make sound until the player touches or presses something.
// So the menu music starts on the very first tap, click or key press anywhere.
;['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(type => addEventListener(type, () => initAudio()))
// Also try right away when the page loads. Desktop Chrome and Edge allow this once you've
// played the game before on this site; Safari and iPhones never do, and then the music
// starts on the first touch instead (the listeners above).
initAudio()
// Leaving the page (locking the phone, switching apps or tabs): pause all sound. Phones show
// any page that's still making sound as a "now playing" media player on the lock screen, so
// pausing the audio clock stops that (and saves battery). Coming back resumes it, exactly
// where it left off, since every scheduled note waits on that clock.
document.addEventListener('visibilitychange', () => {
    if (!audio) return
    if (document.hidden) audio.suspend().catch(() => {})
    else audio.resume().catch(() => {})
})
addEventListener('pagehide', () => { if (audio) audio.suspend().catch(() => {}) })
document.getElementById('again-button').addEventListener('click', playAgain)

// Play again: a brand new random map, then start. (Falling into a pit calls startGame()
// directly, which restarts the same map.)
function playAgain() {
    generateLevel()
    startGame()
}
const actionButton = document.getElementById('action')
actionButton.addEventListener('pointerdown', event => {
    event.preventDefault()
    if (gameState === 'playing') tryChop()
})

// =====================================================================
//  MENU DECORATIONS
//  The menu screens are HTML, but their little pixel pictures reuse the game's own
//  drawing code: renderTo() points the helpers at a small <canvas> in the menu.
//  The titles and the hanging lights are pixel canvases too, so the whole menu stays pixel art.
// =====================================================================
const menuArt = document.getElementById('menu-art')
const menuTitle = document.getElementById('menu-title')
const menuLights = document.getElementById('menu-lights')
const finishTitle = document.getElementById('finish-title')
const finishLights = document.getElementById('finish-lights')
const finishArt = document.getElementById('finish-art')
finishArt.height = Math.ceil(PRESENTS.length / 12) * 18 + 2   // enough rows for every present

function drawMenuArt() {
    const step = Math.floor(frame / 16)
    renderTo(menuArt, () => {
        ctx.clearRect(0, 0, menuArt.width, menuArt.height)
        drawSprite(CANDY_CANE, CANDY_COLORS, 2, 9)
        drawPresent(12, 8, step, PRESENT_PALETTES[0])
        drawPresent(29, 8, step + 2, PRESENT_PALETTES[1])
        drawSprite(ELF_WALK[Math.floor(frame / 8) % ELF_WALK.length], ELF_COLORS, 48, 5)
        drawPresent(68, 8, step + 4, PRESENT_PALETTES[2])
        drawPresent(85, 8, step + 1, PRESENT_PALETTES[0])
        drawSprite(CANDY_CANE, CANDY_COLORS, 103, 9, true)
    })
}

// Finish screen: one present per present in the level, bright if you found it, faded if not,
// laid out in rows of FINISH_ART_COLS.
const FINISH_ART_COLS = 12
function drawFinishArt() {
    const step = Math.floor(frame / 16)
    renderTo(finishArt, () => {
        ctx.clearRect(0, 0, finishArt.width, finishArt.height)
        presents.forEach((p, i) => {
            ctx.globalAlpha = p.collected ? 1 : 0.22
            const col = i % FINISH_ART_COLS, row = Math.floor(i / FINISH_ART_COLS)
            drawPresent(3 + col * 18, 2 + row * 18, p.collected ? step + i : 0, PRESENT_PALETTES[i % PRESENT_PALETTES.length])
        })
        ctx.globalAlpha = 1
    })
}

// One pixel light bulb hanging below a wire point: a grey cap, a coloured bulb, a shine,
// and a soft glow when it's lit. `i` picks the colour and the blink timing.
function drawBulb(x, y, i) {
    const on = mod(i + Math.floor(frame / 25), 3) !== 0          // each bulb is off 1/3 of the time
    const color = LIGHT_COLORS[mod(i, LIGHT_COLORS.length)]
    if (on) rect(x - 1, y + 1, 4, 5, `${color}33`)                 // soft glow (the colour at 20% opacity)
    rect(x, y + 1, 2, 1, '#8a8f98')
    rect(x, y + 2, 2, 3, on ? color : '#3a3f4a')
    if (on) rect(x, y + 2, 1, 1, '#ffffff')
}

// A string of lights hanging across the top of a menu screen in drooping swags.
function drawHangingLights(canvas) {
    renderTo(canvas, () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        const swag = 48
        for (let x = 0; x < canvas.width; x++) {
            const y = 2 + Math.round(Math.sin(Math.PI * mod(x, swag) / swag) * 9)  // droops between pins
            rect(x, y, 1, 1, '#2a1a12')
            if (mod(x, swag) === 0) {                                              // a red bow at each pin
                rect(x - 2, 0, 2, 2, '#c62828')
                rect(x + 1, 0, 2, 2, '#c62828')
                rect(x, 1, 1, 2, '#e53935')
            } else if (mod(x, 6) === 3) {
                drawBulb(x, y, Math.floor(x / 6))
            }
        }
    })
}

// A pixel title with a string of lights wrapped around it. The wire runs around the
// text in a loop and sags between "pins", and bulbs hang from it.
function drawLitTitle(canvas, lines) {
    renderTo(canvas, () => {
        const W = canvas.width, H = canvas.height
        ctx.clearRect(0, 0, W, H)
        ctx.font = '16px "Press Start 2P", monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        const lineH = 20
        const textTop = Math.round((H - lines.length * lineH) / 2) + 2
        lines.forEach((line, n) => {
            const ty = textTop + n * lineH
            ctx.fillStyle = '#1b5e20'; ctx.fillText(line, W / 2 + 2, ty + 2)   // stacked shadows
            ctx.fillStyle = '#c62828'; ctx.fillText(line, W / 2 + 1, ty + 1)
            ctx.fillStyle = '#f4f4f4'; ctx.fillText(line, W / 2, ty)
        })

        // Walk around a rectangle just outside the text; the top and bottom edges sag.
        const left = 3, right = W - 4, top = 3, bottom = H - 8
        const points = []
        for (let x = left; x <= right; x++) points.push([x, top + Math.round(Math.sin(Math.PI * mod(x - left, 24) / 24) * 3)])
        for (let y = top; y <= bottom; y++) points.push([right, y])
        for (let x = right; x >= left; x--) points.push([x, bottom + Math.round(Math.sin(Math.PI * mod(x - left, 24) / 24) * 3)])
        for (let y = bottom; y >= top; y--) points.push([left, y])
        points.forEach(([x, y]) => rect(x, y, 1, 1, '#2a1a12'))
        points.forEach(([x, y], i) => { if (i % 7 === 3) drawBulb(x, y, Math.floor(i / 7)) })
    })
}

// =====================================================================
//  GAME LOOP
// =====================================================================
// The game runs at a fixed 60 steps per second, whatever the screen's refresh rate.
// requestAnimationFrame fires once per screen refresh: 60 times a second on most screens,
// but 90, 120 or 144 on newer phones and gaming monitors, and less on a slow device. If the
// game moved one step per refresh, it would run twice as fast on a 120 Hz screen.
// So each refresh we add the real time that passed to a "time bank" (accumulator) and run
// one game step for every 1/60 s in the bank: on a 120 Hz screen that's a step every other
// refresh, on a 30 fps device two steps per refresh. Either way, 60 steps per real second.
// ---- Smooth scrolling: the scene is drawn in separate passes ("layers") ----
// Art is drawn in whole art pixels, so on its own, everything would hop a full art pixel
// (2–3 screen pixels on a phone) at a time as the camera moves. To make scrolling smooth,
// everything that moves together is drawn into its own transparent canvas with the camera
// rounded DOWN to a whole art pixel, and that canvas is then placed on the screen shifted
// by the leftover fraction. Each group moves at its own parallax speed, so each gets its
// own canvas and its own fraction:
//   sky (moon, stars, clouds, sleigh) · far layers (tiles, see drawLayer) ·
//   near group (snowy hills, trees, props: half speed) · foreground (ground, pits,
//   platforms, cabin, presents...) · the elf · cabin walls in front of him · snow & HUD.
// The elf and the HUD stay on the screen's own grid: they don't move with the camera.
// Draws into a pass with the camera snapped to whole art pixels for this parallax speed,
// and remembers the fraction that was rounded off. (speed 0 = not moving with the camera.)
function drawPass(pass, speed, draw) {
    ctx = pass.ctx
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, pass.canvas.width, pass.canvas.height)
    const real = scrollOffset
    pass.frac = 0
    if (speed > 0) {
        const exact = real * speed / PIXEL
        const whole = Math.floor(exact)
        scrollOffset = whole * PIXEL / speed          // P(scrollOffset * speed) is now exactly `whole`
        pass.frac = exact - whole
    }
    draw()
    scrollOffset = real
    ctx = PASS.sky.ctx
}

function blitPass(pass, k) {
    c.drawImage(pass.canvas, -Math.round(pass.frac * k), 0, pass.canvas.width * k, pass.canvas.height * k)
}

const STEP_MS = 1000 / 60
const MAX_STEPS = 4              // a very slow device slows down a bit instead of freezing up
let lastTime = -1, timeBank = 0

function animate(now) {
    requestAnimationFrame(animate)
    if (lastTime < 0) lastTime = now
    let dt = Math.min(250, now - lastTime)      // a long pause (tab in the background) doesn't pile up
    lastTime = now
    // Screens refresh at a steady rate, but the times the browser reports wobble by a
    // millisecond or so (16.2 ms, 17.1 ms...). Added up as-is, that wobble sometimes gives a
    // refresh with no game step (the picture freezes for a frame) followed by one with two
    // (it jumps): a visible hitch. So a time that's within a hair of a normal refresh
    // interval counts as exactly that interval ("vsync snapping").
    for (const hz of [60, 120, 90, 144, 30]) {
        if (Math.abs(dt - 1000 / hz) < 1.5) { dt = 1000 / hz; break }
    }
    timeBank += dt
    let steps = 0
    while (timeBank >= STEP_MS - 0.01 && steps < MAX_STEPS) {
        gameStep()
        timeBank -= STEP_MS
        steps++
    }
    if (steps === MAX_STEPS) timeBank = 0           // too far behind: drop the rest instead of catching up forever
    if (steps === 0) return                          // nothing changed since the last picture: keep it

    // Put the passes on the real canvas, back to front, each scaled up without smoothing
    // (crisp pixels) and shifted by its own sub-pixel fraction.
    const k = PIXEL * scale                          // screen pixels per art pixel
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.imageSmoothingEnabled = false
    c.drawImage(buffer, 0, 0, buffer.width * k, canvas.height)    // sky
    drawFarHills(drawnScroll, k)                                  // mountains, forests (tiles)
    drawLayer(NEAR_HILLS, drawnScroll, k)
    blitPass(PASS.near, k)
    blitPass(PASS.fg, k)
    blitPass(PASS.elf, k)
    if (PASS.fgOver.used) {
        blitPass(PASS.fgOver, k)
        blitPass(PASS.top, k)
    }
}

// One game step: move everything by 1/60 of a second and draw the scene into the pixel buffer.
function gameStep() {
    frame++
    updateControlsSlide()
    ctx.imageSmoothingEnabled = false      // rotated pictures (axe, falling tree) stay crisp pixels

    // 1. Draw the scene into its passes, back to front (see drawPass / animate)
    drawSky()                          // into the sky pass (the main pixel buffer)
    drawSleigh()
    drawnScroll = scrollOffset
    drawPass(PASS.near, 0.5, () => {
        drawTrees()
        drawProps()
    })
    const elfInside = gameState === 'playing' && player.entering
    drawPass(PASS.fg, 1, () => {
        drawPits()
        blocks.forEach(block => block.draw())
        drawChopSites()
        drawCabinBack()
        if (!elfInside) {              // normally the whole cabin, door included, is behind the elf...
            drawCabinShell()
            drawCabinLeaf()
        }
        drawDecorations()
        drawPresents()
        drawAxes()
    })

    // Movement runs OUTSIDE drawPass: drawPass puts the camera back the way it found it
    // after drawing, which would undo the scrolling that updatePlayer() does.
    if (gameState === 'playing') updatePlayer()
    drawPass(PASS.elf, 0, () => {
        if (gameState === 'playing') {
            player.draw()
            drawChopPrompt()
        }
    })
    // Once he's inside the doorway the cabin walls cover him: they get their own pass, so
    // they slide with the rest of the world. Otherwise that pass is skipped entirely and the
    // snow and HUD go straight on top of the elf in his pass (one canvas fewer to copy).
    PASS.fgOver.used = gameState === 'playing' && player.entering
    if (PASS.fgOver.used) {
        drawPass(PASS.fgOver, 1, () => {
            scrollOffset = Math.floor(drawnScroll / PIXEL) * PIXEL
            drawCabinShell()
            drawCabinLeaf()
        })
        PASS.fgOver.frac = PASS.fg.frac
    }
    const topLayer = () => {
        if (gameState === 'playing') drawHUD()
        drawEffects()
        drawSnow()                     // last, so snow falls in front of everything
    }
    if (PASS.fgOver.used) drawPass(PASS.top, 0, topLayer)
    else {                             // draw on top of the elf, in the same canvas
        ctx = PASS.elf.ctx
        topLayer()
        ctx = PASS.sky.ctx
    }

    updateSound()

    if (gameState === 'menu') {
        drawHangingLights(menuLights)
        drawLitTitle(menuTitle, ['ELF RUN'])
        drawMenuArt()
    }
    if (gameState === 'finished') {
        drawHangingLights(finishLights)
        drawLitTitle(finishTitle, ['MERRY', 'CHRISTMAS!'])
        drawFinishArt()
    }
}

// Movement, physics and collisions for one frame.
function updatePlayer() {
    const viewWidth = buffer.width * PIXEL
    const rightEdge = Math.min(400, viewWidth * 0.5)
    const leftEdge = Math.min(300, viewWidth * 0.3)     // walking left, the screen starts following here
    const maxScroll = Math.max(0, LEVEL_END - viewWidth)

    player.velocity.x = 0
    player.walking = false
    updateChopping()
    if (player.chopping) {
        // swinging the axe: stand still
    }
    else if (player.stunT > 0) {
        // Lying in the snow, sitting up, brushing off: no control until he's back on his feet
        player.stunT++
        if (player.stunT >= 80 && player.stunT % 4 === 0) {          // snow falling off his hat
            effects.push({
                x: P(player.position.x + scrollOffset) + 3 + Math.floor(Math.random() * 10),
                y: P(player.position.y) - ELF_HAT_ROWS + Math.floor(Math.random() * 4),
                vx: (Math.random() - 0.5), vy: -0.4, life: 24, gravity: 0.08, color: '#f4f8fc'
            })
        }
        if (player.stunT > STUN_LENGTH) player.stunT = 0
    }
    else if (player.entering) {
        // Walking into the cabin: controls are off and he keeps walking right, behind the wall
        player.velocity.x = MOVE_SPEED
        player.walking = true
        player.facingLeft = false
    }
    else if (keys.right.pressed && !keys.left.pressed) {
        player.facingLeft = false
        player.walking = true
        if (player.position.x < rightEdge || scrollOffset >= maxScroll) {
            player.velocity.x = MOVE_SPEED
        } else {
            scrollOffset = Math.min(maxScroll, scrollOffset + MOVE_SPEED)
        }
    }
    else if (keys.left.pressed && !keys.right.pressed) {
        player.facingLeft = true
        player.walking = true
        if (player.position.x > leftEdge || scrollOffset <= 0) {
            player.velocity.x = -MOVE_SPEED
        } else {
            scrollOffset = Math.max(0, scrollOffset - MOVE_SPEED)
        }
    }

    player.update()

    // Keep the player inside the map
    const minX = -scrollOffset
    const maxX = LEVEL_END - player.width - scrollOffset
    player.position.x = Math.min(maxX, Math.max(minX, player.position.x))

    // Landing on blocks
    const playerWorldX = player.position.x + scrollOffset
    blocks.forEach(block => {
        const bottom = player.position.y + player.height
        if (bottom <= block.position.y
            && bottom + player.velocity.y >= block.position.y
            && playerWorldX + player.width >= block.position.x
            && playerWorldX <= block.position.x + block.width) {

            player.velocity.y = 0
            player.position.y = block.position.y - player.height
            player.canJump = true
        }
    })

    // Stomping a snowman: if the elf's feet cross the top of a snowman's head this frame
    // while falling, the snowman is smashed and the elf keeps falling into the snow pile.
    snowmen.forEach(s => {
        if (s.smashed) return
        const top = GROUND_TOP - SNOWMAN_HEIGHT
        const feet = player.position.y + player.height
        const feetBefore = feet - player.velocity.y
        if (player.velocity.y > 0 && feet >= top && feetBefore <= top + 6
            && playerWorldX + player.width > s.x - SNOWMAN_HALF_WIDTH && playerWorldX < s.x + SNOWMAN_HALF_WIDTH) {
            s.smashed = true
            player.slipping = true
            playFallSound()
            snowBurst(P(s.x), P(top) + 8)
        }
    })
    // Once he hits the ground inside the pile, the lie-down / get-up animation starts
    if (player.slipping && player.canJump) {
        player.slipping = false
        player.stunT = 1
    }

    // Picking up an axe: same box test as the presents
    axes.forEach(a => {
        if (!a.collected
            && playerWorldX < a.x + AXE_W && playerWorldX + player.width > a.x
            && player.position.y < a.top + AXE_H && player.position.y + player.height > a.top) {
            a.collected = true
            axeCount++
            playAxePickupSound()
            burst(P(a.x) + 7, P(a.top) + 8)
        }
    })

    // Collecting presents: box-overlap test between the elf and each present
    presents.forEach(p => {
        if (!p.collected
            && playerWorldX < p.x + PRESENT_SIZE && playerWorldX + player.width > p.x
            && player.position.y < p.top + PRESENT_SIZE && player.position.y + player.height > p.top) {
            p.collected = true
            collected++
            playPresentSound()
            burst(P(p.x) + 6, P(p.top) + 6)
        }
    })

    if (keys.left.pressed && keys.right.pressed && !player.entering) player.jump()

    // Footsteps: a crunch in the snow every 15 frames while walking on something
    if (player.walking && player.canJump && frame % 15 === 0) playStepSound()

    // Dropped into a pit (his feet are below the ground line): he flails and screams on
    // the way down. Nothing about the fall itself changes.
    if (!player.fallT && player.position.y + player.height > GROUND_TOP + 2) {
        player.fallT = 1
        playScreamSound()
    } else if (player.fallT) player.fallT++

    // Fell all the way down: start again. (Waits a moment so the scream and the
    // animation get to play; by then he's already below the screen.)
    if (player.position.y > WORLD_HEIGHT + 100 && player.fallT > 45) {
        startGame()
        return
    }

    // Entering the cabin: once the whole elf is inside the doorway he walks in on his own.
    // The level ends when he's fully past the doorway, i.e. hidden behind the wall.
    const onGround = player.position.y + player.height >= GROUND_TOP - 1
    if (!player.entering && onGround && playerWorldX >= DOOR.x && playerWorldX + player.width <= DOOR.x + DOOR.width) {
        player.entering = true
    }
    if (player.entering && playerWorldX >= DOOR.x + DOOR.width + 6) {
        finishGame()
    }
}

requestAnimationFrame(animate)


// =====================================================================
//  KEYBOARD CONTROLS
// =====================================================================
addEventListener('keydown', ({ keyCode }) => {
    if (keyCode === 77) {          // M: mute / unmute
        toggleMute()
        return
    }

    // Enter or Space starts the game from the menu, or plays a new map from the finish screen.
    if (gameState !== 'playing') {
        if (keyCode === 13 || keyCode === 32) gameState === 'finished' ? playAgain() : startGame()
        return
    }

    switch (keyCode) {
        case 65:
            keys.left.pressed = true
            break

        case 68:
            keys.right.pressed = true
            break

        case 87:
            player.jump()
            break

        case 69:                   // E: cut down a tree (if you're next to one and have an axe)
            tryChop()
            break
    }
})

addEventListener('keyup', ({ keyCode }) => {
    switch (keyCode) {
        case 65:
            keys.left.pressed = false
            break

        case 68:
            keys.right.pressed = false
            break
    }
})

// ---------- Touch controls ----------
const leftButton = document.getElementById('left')
const upButton = document.getElementById('up')
const rightButton = document.getElementById('right')

const buttons = [leftButton, upButton, rightButton]

// Each touch button is a little pixel-art gingerbread cookie: a white icing face with a
// piped edge, candy dots in the corners and an arrow made of striped red candy. It's drawn
// with the game's own helpers (renderTo, rect, hash) into a 26 × 26 canvas that CSS scales
// up with crisp pixels. Pressing it redraws it with the icing pushed down onto the cookie.
const ARROW_RIGHT = [
    'kkkk.....',
    'kWWkk....',
    'kkWWkk...',
    '.kkWWkk..',
    '..kkWWk..',
    '.kkWWkk..',
    'kkWWkk...',
    'kWWkk....',
    'kkkk.....',
]
const ARROWS = { left: ARROW_RIGHT.map(r => [...r].reverse().join('')), right: ARROW_RIGHT, up: rotateLeft(ARROW_RIGHT) }
const GINGER = { light: '#c47a3e', mid: '#a0522d', dark: '#7a3b1c', edge: '#3e1d0c' }

function candyDot(x, y, color, shine) {               // a 2 × 2 candy with a glint
    rect(x, y, 2, 2, color)
    rect(x, y, 1, 1, shine)
}

function drawControlButton(canvas, dir, pressed) {
    renderTo(canvas, () => {
        ctx.clearRect(0, 0, 26, 26)
        const down = pressed ? 2 : 0
        // the cookie underneath: its baked edge shows below the icing (the button's depth)
        rect(2, 3, 22, 22, GINGER.edge); rect(1, 4, 24, 20, GINGER.edge)
        rect(2, 4, 22, 20, GINGER.mid)
        rect(2, 20, 22, 3, GINGER.dark)
        for (let i = 0; i < 20; i++) if (hash(i * 17 + 3) > 0.6) rect(3 + (i % 10) * 2, 20 + (i > 9 ? 1 : 0), 1, 1, GINGER.light)
        // the icing face, with rounded corners, a highlight and a soft shadow at the bottom
        const top = 2 + down, h = 18
        rect(2, top, 22, h, '#5c4a3a'); rect(1, top + 1, 24, h - 2, '#5c4a3a')
        rect(3, top + 1, 20, h - 2, '#f7f3ee'); rect(2, top + 2, 22, h - 4, '#f7f3ee')
        rect(3, top + 1, 20, 1, '#ffffff')
        rect(3, top + h - 3, 20, 2, pressed ? '#d3c8bb' : '#ddd4c9')
        // piped icing edge: little bumps just inside the rim
        for (let x = 4; x < 22; x += 2) { rect(x, top + 2, 1, 1, '#e4dbd0'); rect(x + 1, top + h - 4, 1, 1, '#d3c8bb') }
        for (let y = top + 4; y < top + h - 4; y += 2) { rect(3, y, 1, 1, '#e4dbd0'); rect(22, y + 1, 1, 1, '#e4dbd0') }
        // candies in the corners
        candyDot(4, top + 3, '#d62828', '#ff8a80')
        candyDot(20, top + 3, '#2e9e44', '#8fe39f')
        candyDot(4, top + h - 6, '#2e9e44', '#8fe39f')
        candyDot(20, top + h - 6, '#e0b020', '#fff0a0')
        // the arrow: red candy with white stripes running diagonally, and a dark outline
        const arrow = ARROWS[dir], ax = 9 + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0), ay = top + 4
        arrow.forEach((row, r) => [...row].forEach((ch, i) => {
            if (ch === '.') return
            const stripe = (i + r) % 4 === 0
            rect(ax + i, ay + r, 1, 1, ch === 'k' ? '#5a0f0f' : stripe ? '#ffffff' : '#d62828')
        }))
    })
}

// The bar behind the buttons: a slab of gingerbread (speckled brown, lighter on top),
// with a dark line and a wavy strip of white icing with candy dots along its top edge,
// which makes the border between the game and the buttons. One canvas pixel = 1vw, the
// same pixel size as the buttons, so the whole bar lines up as one pixel-art picture.
function drawButtonBar() {
    const bar = document.getElementById('bar-art')
    renderTo(bar, () => {
        const W = bar.width, H = bar.height
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const n = hash(x * 92821 + y * 68917)
                let c = y < 8 ? GINGER.light : y > H - 6 ? GINGER.dark : GINGER.mid
                if (n < 0.07) c = GINGER.dark
                else if (n > 0.93) c = GINGER.light
                rect(x, y, 1, 1, c)
            }
        }
        rect(0, 0, W, 1, '#1b1b1b')                             // the border line
        for (let x = 0; x < W; x++) {                           // wavy icing under it
            const wave = 2 + Math.round((Math.sin(x * 0.55) + 1) * 0.6)
            rect(x, 1, 1, wave, '#f7f3ee')
            rect(x, 1 + wave, 1, 1, '#d3c8bb')
            if (mod(x, 7) === 3) candyDot(x, 1, ['#d62828', '#2e9e44', '#e0b020'][Math.floor(x / 7) % 3], '#ffffff')
        }
        for (let x = 2; x < W - 1; x += 3) rect(x, H - 3, 1, 1, '#f7f3ee')   // a dotted icing line at the bottom
    })
}
drawButtonBar()

;[[leftButton, 'left'], [upButton, 'up'], [rightButton, 'right']].forEach(([button, dir]) => {
    button.textContent = ''
    const art = document.createElement('canvas')
    art.width = 26
    art.height = 26
    button.appendChild(art)
    button.setAttribute('aria-label', dir === 'up' ? 'Jump' : 'Move ' + dir)
    drawControlButton(art, dir, false)
    const press = on => () => drawControlButton(art, dir, on)
    button.addEventListener('pointerdown', press(true))
    button.addEventListener('pointerup', press(false))
    button.addEventListener('pointercancel', press(false))
    button.addEventListener('pointerleave', press(false))
})

leftButton.addEventListener('pointerdown', (event) => {
    event.preventDefault()
    keys.left.pressed = true
})

leftButton.addEventListener('pointerup', (event) => {
    event.preventDefault()
    keys.left.pressed = false
})

leftButton.addEventListener('pointercancel', () => {
    keys.left.pressed = false
})

leftButton.addEventListener('pointerleave', (event) => {
    if (event.buttons === 0) {
        keys.left.pressed = false
    }
})

rightButton.addEventListener('pointerdown', (event) => {
    event.preventDefault()
    keys.right.pressed = true
})

rightButton.addEventListener('pointerup', (event) => {
    event.preventDefault()
    keys.right.pressed = false
})

rightButton.addEventListener('pointercancel', () => {
    keys.right.pressed = false
})

rightButton.addEventListener('pointerleave', (event) => {
    if (event.buttons === 0) {
        keys.right.pressed = false
    }
})

upButton.addEventListener('pointerdown', (event) => {
    event.preventDefault()
    if (gameState === 'playing') player.jump()
})

upButton.addEventListener('pointerup', (event) => {
    event.preventDefault()
})

// iPhones: holding a finger on a button normally shows the text magnifier, selects things
// or pops up a menu. Cancelling the touch's default action (touchstart) stops all of that;
// our own pointer events still fire, so the buttons keep working. passive: false is needed,
// because by default browsers ignore preventDefault() in touch listeners (for fast scrolling).
;[document.getElementById('buttons'), actionButton].forEach(el => {
    el.addEventListener('touchstart', event => event.preventDefault(), { passive: false })
    el.addEventListener('contextmenu', event => event.preventDefault())
})
