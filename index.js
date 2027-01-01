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
const ctx = buffer.getContext('2d')        // the small pixel canvas we draw on

const WORLD_HEIGHT = 600
const PIXEL = 3                            // world units per pixel (600 / 3 = 200 pixels tall)
let scale = 1

function resize() {
    const buttonsHeight = document.getElementById("buttons").getBoundingClientRect().height
    canvas.width = innerWidth
    canvas.height = innerHeight - buttonsHeight
    scale = canvas.height / WORLD_HEIGHT
    buffer.width = Math.ceil(canvas.width / scale / PIXEL)
    buffer.height = WORLD_HEIGHT / PIXEL
}

resize()
addEventListener('resize', resize)

// Converts world units to buffer pixels.
const P = v => Math.round(v / PIXEL)

function rect(x, y, w, h, color) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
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

// =====================================================================
//  SPRITES
// =====================================================================
// The elf: 10 pixels wide (30 world units, same as the old cube).
// The top 4 rows are the hat, which pokes out above the 10×10 hitbox.
const ELF_COLORS = {
    G: '#2fa043', Y: '#ffd23f', S: '#f5cba7', K: '#1b1b1b', P: '#e8747c',
    L: '#3a2a1a', R: '#d42a2a', W: '#f4f4f4', B: '#6b3e1f'
}
const ELF_TOP = [
    '........Y.',
    '.......GG.',
    '.....GGGG.',
    '...GGGGGG.',
    '.GGGGGGGG.',
    'SSSSSSSSSS',
    '.SKSSSSKS.',
    '.SSSPPSSS.',
    '..GGGGGG..',
    'SLLLYYLLLS',
    '.GGGGGGGG.',
]
const ELF_FRAMES = [
    [...ELF_TOP, '..RR..RR..', '..WW..WW..', '.BBB..BBB.'],   // standing
    [...ELF_TOP, '.RR....RR.', '.WW....WW.', 'BBB....BBB'],   // mid-step / jumping
]

// A present seen from 4 angles. Cycling through them makes it look like it spins.
const PRESENT_FRAMES = [
    ['...YY...', '..Y..Y..', 'RRRYYRRR', 'RRRYYRRR', 'RRRYYRRR', 'YYYYYYYY', 'RRRYYRRR', 'RRRYYRRR', 'RRRYYRRR', 'RRRYYRRR'], // front
    ['...YY...', '...YY...', '.RRRYrr.', '.RRRYrr.', '.RRRYrr.', '.YYYYyy.', '.RRRYrr.', '.RRRYrr.', '.RRRYrr.', '.RRRYrr.'], // turning
    ['...yy...', '..y..y..', 'rrryyrrr', 'rrryyrrr', 'rrryyrrr', 'yyyyyyyy', 'rrryyrrr', 'rrryyrrr', 'rrryyrrr', 'rrryyrrr'], // side (in shadow)
    ['...YY...', '...YY...', '.rrYRRR.', '.rrYRRR.', '.rrYRRR.', '.yyYYYY.', '.rrYRRR.', '.rrYRRR.', '.rrYRRR.', '.rrYRRR.'], // turning back
]
const PRESENT_COLORS = [
    { R: '#d42a2a', r: '#8e1b1b', Y: '#ffd23f', y: '#c9a01e' }, // red with gold ribbon
    { R: '#2fa043', r: '#1d6b2b', Y: '#f4f4f4', y: '#b8c4cc' }, // green with white ribbon
]

const SNOWMAN = [
    '...KKK...',
    '..KKKKK..',
    '..RRRRR..',
    '...WWW...',
    '..WKWKW..',
    '..WWOOW..',
    '...WWW...',
    '..RRRRRR.',
    '.WWWWWWWR',
    'WWWWKWWWW',
    '.WWWWWWW.',
    'WWWWKWWWW',
    'WWWWWWWWW',
    '.WWWWWWW.',
]
const SNOWMAN_COLORS = { K: '#1b1b1b', R: '#d42a2a', W: '#f4f8fc', O: '#ff8c1a' }

const CANDY_CANE = [
    '.WRW.',
    'R...R',
    'W...W',
    '....R',
    '....W',
    '....R',
    '....W',
    '....R',
    '....W',
]
const CANDY_COLORS = { R: '#e02b2b', W: '#f4f4f4' }

const MOON = ['..WWWW..', '.WWWWWW.', 'WWWWWWcW', 'WWcWWWWW', 'WWWWWWWW', 'WWWWcWWW', '.WWWWWW.', '..WWWW..']
const MOON_COLORS = { W: '#f4f1d8', c: '#d8d2b0' }

const LIGHT_COLORS = ['#ff3b3b', '#3bff6b', '#ffd23f', '#3bb6ff']

// =====================================================================
//  PHYSICS
// =====================================================================
//   jump height   = JUMP_STRENGTH² / (2 × gravity)        = 125
//   time in air   = 2 × JUMP_STRENGTH / gravity            = 50 frames
//   jump distance = time in air × MOVE_SPEED               = 150
const gravity = 0.4
const JUMP_STRENGTH = 10
const MOVE_SPEED = 3 // exactly 1 pixel per frame

// =====================================================================
//  LEVEL LAYOUT (world units; heights measured up from the ground)
// =====================================================================
const GROUND_TOP = WORLD_HEIGHT - 42
const GROUND_PX = P(GROUND_TOP)

const GROUND = [
    { x: 0,    width: 900 },
    { x: 990,  width: 710 },   // after a 90-wide pit
    { x: 1900, width: 500 },   // after a 200-wide pit with a stepping stone
    { x: 2495, width: 800 },   // after a 95-wide pit; extends past the finish
]

const PLATFORMS = [
    { x: 400,  height: 70,  width: 160 },
    { x: 620,  height: 130, width: 160 },
    { x: 1100, height: 60,  width: 120 },
    { x: 1260, height: 120, width: 120 },
    { x: 1420, height: 180, width: 140 },
    { x: 1770, height: 25,  width: 60 },   // stepping stone
    { x: 2030, height: 80,  width: 70 },
    { x: 2170, height: 150, width: 70 },
    { x: 2680, height: 90,  width: 140 },
]

// Presents to collect: { x, height of the present's bottom above the ground }
const PRESENTS = [
    { x: 250,  height: 40 },
    { x: 470,  height: 130 },
    { x: 690,  height: 200 },
    { x: 930,  height: 70 },    // over the first pit
    { x: 1480, height: 240 },   // above the top of the staircase
    { x: 1790, height: 90 },    // above the stepping stone
    { x: 2190, height: 215 },   // above the highest narrow platform
    { x: 2435, height: 70 },    // over the last pit
    { x: 2740, height: 170 },
]
const PRESENT_SIZE = 24 // the box part, in world units (8 pixels)

// Ground decorations: { type, x }
const DECORATIONS = [
    { type: 'snowman', x: 170 },
    { type: 'cane', x: 860 },
    { type: 'cane', x: 1650 },
    { type: 'snowman', x: 2300 },
    { type: 'cane', x: 2990 },
]

const GOAL = { x: 3100, width: 60, height: 120 }

const LEVEL_END = GROUND[GROUND.length - 1].x + GROUND[GROUND.length - 1].width

const PITS = GROUND.slice(1).map((g, i) => {
    const before = GROUND[i]
    return { x: before.x + before.width, width: g.x - (before.x + before.width) }
})

// =====================================================================
//  BACKGROUND (sky, moon, stars, hills, trees, snow)
// =====================================================================
const SKY_BANDS = ['#0a1630', '#0d1c3b', '#112348', '#162b56', '#1c3566', '#243f77', '#2e4b88']

const STARS = Array.from({ length: 50 }, (_, i) => ({
    x: Math.floor(hash(i * 3 + 1) * 1000),
    y: Math.floor(hash(i * 7 + 2) * 110),
    phase: Math.floor(hash(i * 11 + 3) * 120)
}))

// Trees stand on the near hills and scroll at half speed (parallax).
const TREES = Array.from({ length: 30 }, (_, i) => ({
    x: i * 160 + Math.floor(hash(i + 50) * 60),   // world units
    height: 34 + Math.floor(hash(i + 90) * 22),   // pixels
    star: hash(i + 130) < 0.35
}))

const SNOWFLAKES = Array.from({ length: 90 }, (_, i) => ({
    x: hash(i + 200) * 1000,
    y: hash(i + 300) * 200,
    size: hash(i + 400) < 0.25 ? 2 : 1,
    speed: 0.15 + hash(i + 500) * 0.3,
    drift: hash(i + 600) * Math.PI * 2
}))

function drawSky() {
    const w = buffer.width
    const bandH = Math.ceil(GROUND_PX / SKY_BANDS.length)
    SKY_BANDS.forEach((color, i) => {
        rect(0, i * bandH, w, bandH, color)
        // Dither: a checkerboard row that blends each band into the next one
        if (i < SKY_BANDS.length - 1) {
            ctx.fillStyle = SKY_BANDS[i + 1]
            for (let x = 0; x < w; x += 2) ctx.fillRect(x, (i + 1) * bandH - 1, 1, 1)
        }
    })
    rect(0, SKY_BANDS.length * bandH, w, buffer.height, SKY_BANDS[SKY_BANDS.length - 1])

    STARS.forEach(s => {
        if ((frame + s.phase) % 120 < 100) rect(s.x % w, s.y, 1, 1, '#ffffff') // twinkle
    })
    drawSprite(MOON, MOON_COLORS, w - 30, 14)
}

// Far-away dark hills (quarter-speed parallax)
function drawFarHills() {
    const off = P(scrollOffset * 0.25)
    for (let x = 0; x < buffer.width; x++) {
        const wx = x + off
        const h = 22 + Math.round(Math.sin(wx * 0.045) * 7 + Math.sin(wx * 0.13) * 3)
        rect(x, GROUND_PX - h, 1, h, '#1b3350')
    }
}

// The snowy ground the trees stand on (half-speed parallax). It runs all the way
// down, so looking into a pit shows the bottom of the trees and their snow.
function drawNearHills() {
    const off = P(scrollOffset * 0.5)
    for (let x = 0; x < buffer.width; x++) {
        const wx = x + off
        const top = GROUND_PX - 7 + Math.round(Math.sin(wx * 0.04) * 2)
        rect(x, top, 1, buffer.height - top, '#c3d5e6')
        rect(x, top, 1, 2, '#eef5fb')
        if (hash(wx * 13) < 0.08) rect(x, top + 4 + Math.floor(hash(wx) * 8), 1, 1, '#a9bfd4')
    }
}

function drawTree(cx, base, height, index, star) {
    const tierH = Math.floor(height / 3)
    const top = base - height
    for (let t = 0; t < 3; t++) {
        for (let r = 0; r < tierH + 3; r++) {
            const y = top + t * tierH + r
            const hw = 1 + Math.floor(r * 0.7) + t * 2
            rect(cx - hw, y, hw, 1, '#1f5a3a')       // lit left side
            rect(cx, y, hw + 1, 1, '#164a2f')        // shaded right side
            if (r === tierH + 2) {                   // snow on the tips of each tier
                rect(cx - hw, y, 2, 1, '#eef5fb')
                rect(cx + hw - 1, y, 2, 1, '#eef5fb')
            }
        }
    }
    rect(cx - 1, base, 3, 3, '#4a3020') // trunk

    // Blinking ornaments in fixed spots
    for (let i = 0; i < 6; i++) {
        const oy = top + 6 + Math.floor(hash(index * 17 + i) * (height - 8))
        const spread = Math.max(1, Math.floor((oy - top) * 0.45))
        const ox = cx - spread + Math.floor(hash(index * 29 + i) * spread * 2)
        const color = LIGHT_COLORS[(i + Math.floor(frame / 30)) % LIGHT_COLORS.length]
        rect(ox, oy, 1, 1, color)
    }

    if (star) {
        const blink = Math.floor(frame / 20) % 2 === 0
        rect(cx - 1, top - 2, 3, 1, blink ? '#ffd23f' : '#fff3a0')
        rect(cx, top - 3, 1, 3, blink ? '#ffd23f' : '#fff3a0')
    }
}

function drawTrees() {
    TREES.forEach((tree, i) => {
        const cx = P(tree.x - scrollOffset * 0.5)
        if (cx < -30 || cx > buffer.width + 30) return
        drawTree(cx, GROUND_PX - 5, tree.height, i, tree.star)
    })
}

function drawSnow() {
    const w = buffer.width
    SNOWFLAKES.forEach(flake => {
        flake.y += flake.speed
        flake.drift += 0.02
        if (flake.y > buffer.height) flake.y = -2
        const x = Math.round(flake.x + Math.sin(flake.drift) * 4) % w
        rect(x, Math.round(flake.y), flake.size, flake.size, '#ffffff')
    })
}

// Brown glow in each pit: drawn as solid bands (pixel-art style), strongest at the bottom.
function drawPits() {
    const alphas = [0.12, 0.28, 0.45, 0.65, 0.85]
    const depth = buffer.height - GROUND_PX
    const bandH = Math.ceil(depth / alphas.length)
    PITS.forEach(pit => {
        const x = P(pit.x - scrollOffset)
        const w = P(pit.width)
        alphas.forEach((a, i) => rect(x, GROUND_PX + i * bandH, w, bandH, `rgba(110, 60, 20, ${a})`))
    })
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

    draw() {
        const x = P(this.position.x - scrollOffset)
        const w = P(this.width)
        if (x + w < 0 || x > buffer.width) return // off screen
        if (this.kind === 'ground') this.drawGround(x, w)
        else this.drawPlatform(x, w)
    }

    // Frozen dirt with a thick layer of snow on top
    drawGround(x, w) {
        const y = P(this.position.y)
        const h = buffer.height - y
        const startWX = P(this.position.x)
        rect(x, y, w, h, '#5a4030')
        rect(x, y, 1, h, '#3e2c20')
        rect(x + w - 1, y, 1, h, '#3e2c20')
        for (let i = 0; i < w; i++) {
            const wx = startWX + i
            if (hash(wx) < 0.18) rect(x + i, y + 6 + Math.floor(hash(wx * 7) * (h - 7)), 1, 1, '#3e2c20')
            if (hash(wx * 3) < 0.06) rect(x + i, y + 7 + Math.floor(hash(wx * 5) * (h - 8)), 2, 1, '#7a5a45')
            if (hash(wx * 11) < 0.3) rect(x + i, y - 1, 1, 1, '#f4f8fc')   // bumps in the snow
            if (hash(wx * 17) < 0.15) rect(x + i, y + 5, 1, 1 + Math.floor(hash(wx * 19) * 2), '#bcd3e8') // drips
        }
        rect(x, y, w, 4, '#f4f8fc')
        rect(x, y + 4, w, 1, '#bcd3e8')
    }

    // Wooden planks with snow on top and a string of blinking lights underneath
    drawPlatform(x, w) {
        const y = P(this.position.y)
        const h = P(this.height)
        rect(x, y, w, h, '#8a5a32')
        rect(x, y + 2, w, 1, '#a8733f')
        rect(x, y + h - 1, w, 1, '#5a3a1e')
        for (let i = 7; i < w - 1; i += 8) {
            rect(x + i, y + 2, 1, h - 3, '#5a3a1e')   // gaps between planks
            rect(x + i - 5, y + 4, 1, 1, '#3a2414')   // nails
        }
        rect(x - 1, y - 1, w + 2, 3, '#f4f8fc')       // snow cap
        for (let i = 0; i < w; i += 3) if (hash(P(this.position.x) + i) < 0.5) rect(x + i, y - 2, 2, 1, '#f4f8fc')

        rect(x + 1, y + h, w - 2, 1, '#1b1b1b')       // light wire
        for (let i = 2; i < w - 1; i += 4) {
            const color = LIGHT_COLORS[(i / 4 + Math.floor(frame / 20)) % LIGHT_COLORS.length]
            rect(x + i, y + h + 1, 1, 2, color)
        }
    }
}

function buildLevel() {
    const ground = GROUND.map(g => new Block({
        x: g.x, y: GROUND_TOP, width: g.width, height: WORLD_HEIGHT - GROUND_TOP, kind: 'ground'
    }))
    const platforms = PLATFORMS.map(p => new Block({
        x: p.x, y: GROUND_TOP - p.height, width: p.width, height: 21, kind: 'platform'
    }))
    return [...ground, ...platforms]
}

function drawDecorations() {
    DECORATIONS.forEach(d => {
        const x = P(d.x - scrollOffset)
        if (x < -20 || x > buffer.width + 20) return
        if (d.type === 'snowman') drawSprite(SNOWMAN, SNOWMAN_COLORS, x, GROUND_PX - SNOWMAN.length + 1)
        else drawSprite(CANDY_CANE, CANDY_COLORS, x, GROUND_PX - CANDY_CANE.length + 1)
    })
}

// Presents bob up and down and spin through their 4 frames.
function drawPresents() {
    presents.forEach((p, i) => {
        if (p.collected) return
        const x = P(p.x - scrollOffset)
        if (x < -10 || x > buffer.width + 10) return
        const bob = Math.round(Math.sin(frame * 0.05 + i) * 2)
        const spinFrame = Math.floor(frame / 10 + i) % PRESENT_FRAMES.length
        drawSprite(PRESENT_FRAMES[spinFrame], PRESENT_COLORS[i % PRESENT_COLORS.length], x, P(p.top) - 2 + bob)
    })
}

// The finish: rings of light in pixel bands, a beam, and sparkles circling it.
function drawGoal() {
    const cx = P(GOAL.x + GOAL.width / 2 - scrollOffset)
    const cy = P(GROUND_TOP - GOAL.height / 2)
    const r = P(GOAL.height * 0.85) + (Math.floor(frame / 15) % 2) // 1-pixel pulse

    const rings = [[1, 0.12], [0.75, 0.2], [0.5, 0.32], [0.28, 0.6]]
    rings.forEach(([size, alpha]) => {
        ctx.fillStyle = `rgba(255, 225, 120, ${alpha})`
        ctx.beginPath()
        ctx.arc(cx, cy, Math.round(r * size), 0, Math.PI * 2)
        ctx.fill()
    })

    // Beam: narrow bands that fade as they go up
    for (let step = 0; step < 8; step++) {
        const alpha = 0.35 * (1 - step / 8)
        const w = 6 - Math.floor(step / 3)
        rect(cx - w, GROUND_PX - (step + 1) * 8, w * 2, 8, `rgba(255, 235, 150, ${alpha})`)
    }

    for (let i = 0; i < 6; i++) {
        const angle = frame * 0.03 + i * Math.PI / 3
        const sx = Math.round(cx + Math.cos(angle) * r * 0.7)
        const sy = Math.round(cy + Math.sin(angle) * r * 0.7)
        if ((frame + i * 7) % 24 < 16) rect(sx, sy, 1, 1, '#fffbe0')
    }

    ctx.fillStyle = '#ffffff'
    ctx.font = '8px "Press Start 2P", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('FINISH', cx, P(GROUND_TOP - GOAL.height) - 6)
}

// Little sparkles that burst out when a present is collected.
let effects = []

function burst(x, y) {
    for (let i = 0; i < 10; i++) {
        const angle = i * Math.PI / 5
        effects.push({ x, y, vx: Math.cos(angle) * 0.8, vy: Math.sin(angle) * 0.8, life: 18 })
    }
}

function drawEffects() {
    effects.forEach(e => {
        e.x += e.vx
        e.y += e.vy
        e.life--
        rect(Math.round(e.x - P(scrollOffset)), Math.round(e.y), 1, 1, e.life % 4 < 2 ? '#ffd23f' : '#ffffff')
    })
    effects = effects.filter(e => e.life > 0)
}

// Present counter in the top-left corner.
function drawHUD() {
    drawSprite(PRESENT_FRAMES[0], PRESENT_COLORS[0], 4, 4)
    ctx.fillStyle = '#ffffff'
    ctx.font = '8px "Press Start 2P", monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(`${collected}/${PRESENTS.length}`, 15, 6)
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
    }

    draw() {
        // In the air → legs apart. Walking → swap frames every 8 frames. Standing → frame 0.
        let spriteFrame = 0
        if (!this.canJump) spriteFrame = 1
        else if (this.walking) spriteFrame = Math.floor(frame / 8) % 2
        drawSprite(ELF_FRAMES[spriteFrame], ELF_COLORS, P(this.position.x), P(this.position.y) - 4, this.facingLeft)
    }

    update(){
        this.position.x += this.velocity.x
        this.position.y += this.velocity.y
        this.velocity.y += gravity
        this.canJump = false // set back to true below if we land on something
    }

    jump() {
        if (this.canJump) {
            this.velocity.y = -JUMP_STRENGTH
            this.canJump = false
        }
    }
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
    presents = PRESENTS.map(p => ({ ...p, top: GROUND_TOP - p.height - PRESENT_SIZE, collected: false }))
    collected = 0
}
resetPresents()

function startGame() {
    player = new Player()
    blocks = buildLevel()
    resetPresents()
    effects = []
    scrollOffset = 0
    keys.left.pressed = false
    keys.right.pressed = false
    startTime = performance.now()
    gameState = 'playing'
    menuScreen.classList.add('hidden')
    finishScreen.classList.add('hidden')
}

function finishGame() {
    gameState = 'finished'
    const seconds = ((performance.now() - startTime) / 1000).toFixed(1)
    finishTime.textContent = `Time: ${seconds}s`
    finishPresents.textContent = collected === PRESENTS.length
        ? `Presents: ${collected} / ${PRESENTS.length} - you found them all!`
        : `Presents: ${collected} / ${PRESENTS.length}`
    finishScreen.classList.remove('hidden')
}

document.getElementById('start-button').addEventListener('click', startGame)
document.getElementById('again-button').addEventListener('click', startGame)

// =====================================================================
//  GAME LOOP
// =====================================================================
function animate() {
    requestAnimationFrame(animate)
    frame++

    // 1. Draw the scene into the small pixel buffer, back to front
    drawSky()
    drawFarHills()
    drawNearHills()
    drawTrees()
    drawPits()
    blocks.forEach(block => block.draw())
    drawDecorations()
    drawPresents()
    drawGoal()

    if (gameState === 'playing') {
        updatePlayer()
        if (gameState === 'playing') {
            player.draw()
            drawHUD()
        }
    }

    drawEffects()
    drawSnow() // last, so snow falls in front of everything

    // 2. Stretch the buffer onto the real canvas without smoothing → crisp pixels
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.imageSmoothingEnabled = false
    c.drawImage(buffer, 0, 0, buffer.width * PIXEL * scale, canvas.height)
}

// Movement, physics and collisions for one frame.
function updatePlayer() {
    const viewWidth = buffer.width * PIXEL
    const rightEdge = Math.min(400, viewWidth * 0.5)
    const leftEdge = Math.min(100, viewWidth * 0.2)
    const maxScroll = Math.max(0, LEVEL_END - viewWidth)

    player.velocity.x = 0
    player.walking = false
    if (keys.right.pressed && !keys.left.pressed) {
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

    // Collecting presents: box-overlap test between the elf and each present
    presents.forEach(p => {
        if (!p.collected
            && playerWorldX < p.x + PRESENT_SIZE && playerWorldX + player.width > p.x
            && player.position.y < p.top + PRESENT_SIZE && player.position.y + player.height > p.top) {
            p.collected = true
            collected++
            burst(P(p.x) + 4, P(p.top) + 4)
        }
    })

    if (keys.left.pressed && keys.right.pressed) player.jump()

    // Fell into a pit: start again
    if (player.position.y > WORLD_HEIGHT + 100) {
        startGame()
        return
    }

    // Reached the finish
    if (playerWorldX + player.width >= GOAL.x
        && playerWorldX <= GOAL.x + GOAL.width
        && player.position.y + player.height >= GROUND_TOP - GOAL.height) {
        finishGame()
    }
}

animate()

// =====================================================================
//  KEYBOARD CONTROLS
// =====================================================================
addEventListener('keydown', ({ keyCode }) => {
    // Enter or Space starts the game from the menu or the finish screen.
    if (gameState !== 'playing') {
        if (keyCode === 13 || keyCode === 32) startGame()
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

buttons.forEach(button => {
    button.style.width = '26.666vw'
    button.style.height = '26.666vw'
    button.style.fontSize = '40px'
    button.style.opacity = '0.7'
    button.style.borderRadius = '15px'
    button.style.border = '2px solid black'
    button.style.touchAction = 'none'
    button.style.userSelect = 'none'
    button.style.webkitUserSelect = 'none'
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
