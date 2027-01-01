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
const PIXEL = 2                            // world units per pixel (600 / 2 = 300 pixels tall)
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

const LIGHT_COLORS = ['#ff3b3b', '#3bff6b', '#ffd23f', '#3bb6ff']
const lightColor = (i, speed = 20) => LIGHT_COLORS[(i + Math.floor(frame / speed)) % LIGHT_COLORS.length]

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
//   jump height   = JUMP_STRENGTH² / (2 × gravity)        = 125
//   time in air   = 2 × JUMP_STRENGTH / gravity            = 50 frames
//   jump distance = time in air × MOVE_SPEED               = 150
const gravity = 0.4
const JUMP_STRENGTH = 10
const MOVE_SPEED = 3

// =====================================================================
//  LEVEL LAYOUT (world units; heights measured up from the ground)
// =====================================================================
const GROUND_TOP = WORLD_HEIGHT - 42
const GROUND_PX = P(GROUND_TOP)

const GROUND = [
    { x: 0,    width: 900 },
    { x: 990,  width: 710 },   // after a 90-wide pit
    { x: 1900, width: 500 },   // after a 200-wide pit with a stepping stone
    { x: 2495, width: 800 },   // after a 95-wide pit; holds the cabin
]

const PLATFORMS = [
    { x: 400,  height: 70,  width: 160 },
    { x: 620,  height: 130, width: 160 },
    { x: 1100, height: 60,  width: 120 },
    { x: 1260, height: 120, width: 120 },
    { x: 1420, height: 180, width: 140 },
    { x: 1770, height: 26,  width: 60 },   // stepping stone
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
const PRESENT_SIZE = 24 // the box part, in world units (12 pixels)

// Ground decorations: { type, x }
const DECORATIONS = [
    { type: 'snowman', x: 170 },
    { type: 'cane', x: 860 },
    { type: 'cane', x: 1650 },
    { type: 'snowman', x: 2300 },
    { type: 'cane', x: 2960 },
]

// The finish: a cabin. You finish by walking into its open door.
// All cabin measurements below are in pixels, relative to its left wall.
const CABIN = { x: 3030, wallWidth: 100, wallHeight: 50, roofHeight: 36, doorX: 18, doorWidth: 16, doorHeight: 30 }
const DOOR = {                                   // the door's opening in world units, for the finish check
    x: CABIN.x + CABIN.doorX * PIXEL,
    width: CABIN.doorWidth * PIXEL
}

const LEVEL_END = GROUND[GROUND.length - 1].x + GROUND[GROUND.length - 1].width

const PITS = GROUND.slice(1).map((g, i) => {
    const before = GROUND[i]
    return { x: before.x + before.width, width: g.x - (before.x + before.width) }
})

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

// Distant pine silhouettes (slow parallax) and near trees (half-speed parallax).
const FAR_TREES = Array.from({ length: 60 }, (_, i) => ({
    x: i * 70 + Math.floor(hash(i + 700) * 40),
    height: 18 + Math.floor(hash(i + 800) * 16)
}))
const TREES = Array.from({ length: 30 }, (_, i) => ({
    x: i * 160 + Math.floor(hash(i + 50) * 60),   // world units
    height: 52 + Math.floor(hash(i + 90) * 30),   // pixels
    star: hash(i + 130) < 0.35
}))

const SNOWFLAKES = Array.from({ length: 140 }, (_, i) => ({
    x: hash(i + 200) * 1200,
    y: hash(i + 300) * 300,
    size: hash(i + 400) < 0.2 ? 2 : 1,
    speed: 0.2 + hash(i + 500) * 0.4,
    drift: hash(i + 600) * Math.PI * 2
}))

function drawSky() {
    const w = buffer.width
    const bandH = Math.ceil(GROUND_PX / SKY_BANDS.length)
    SKY_BANDS.forEach((color, i) => {
        rect(0, i * bandH, w, bandH, color)
        // Dither: checkerboard rows that blend each band into the next one
        if (i < SKY_BANDS.length - 1) {
            ctx.fillStyle = SKY_BANDS[i + 1]
            const y = (i + 1) * bandH
            for (let x = 0; x < w; x += 2) {
                ctx.fillRect(x, y - 2, 1, 1)
                ctx.fillRect(x + 1, y - 1, 1, 1)
            }
        }
    })
    rect(0, SKY_BANDS.length * bandH, w, buffer.height, SKY_BANDS[SKY_BANDS.length - 1])

    STARS.forEach(s => {
        const x = s.x % w
        const on = (frame + s.phase) % 120 < 100
        if (!on) return
        rect(x, s.y, 1, 1, '#ffffff')
        if (s.big) {                                  // a little cross-shaped twinkle
            rect(x - 1, s.y, 1, 1, '#9fb6d8')
            rect(x + 1, s.y, 1, 1, '#9fb6d8')
            rect(x, s.y - 1, 1, 1, '#9fb6d8')
            rect(x, s.y + 1, 1, 1, '#9fb6d8')
        }
    })

    // Moon with a soft glow and craters
    const mx = w - 40, my = 34
    disc(mx, my, 20, 'rgba(244, 241, 216, 0.05)')
    disc(mx, my, 14, 'rgba(244, 241, 216, 0.08)')
    disc(mx, my, 10, '#f4f1d8', '#dcd5b2')
    rect(mx - 4, my - 3, 2, 2, '#d8d0a8')
    rect(mx + 2, my + 2, 3, 2, '#cfc79c')
    rect(mx - 1, my + 5, 2, 1, '#d8d0a8')
}

// Far-away dark hills with a row of tiny pines on them
function drawFarHills() {
    const off = P(scrollOffset * 0.2)
    for (let x = 0; x < buffer.width; x++) {
        const wx = x + off
        const h = 34 + Math.round(Math.sin(wx * 0.03) * 10 + Math.sin(wx * 0.11) * 4)
        rect(x, GROUND_PX - h, 1, h, '#142a45')
    }
    const off2 = P(scrollOffset * 0.35)
    FAR_TREES.forEach(t => {
        const cx = P(t.x) - off2
        if (cx < -10 || cx > buffer.width + 10) return
        for (let r = 0; r < t.height; r++) {
            const hw = Math.floor(r * 0.35) + (r % 4 === 3 ? 0 : 1)
            rect(cx - hw, GROUND_PX - 14 - t.height + r, hw * 2 + 1, 1, '#18344f')
        }
    })
}

// The snowy ground the trees stand on (half-speed parallax). It runs all the way
// down, so looking into a pit shows the bottom of the trees and their snow.
function drawNearHills() {
    const off = P(scrollOffset * 0.5)
    for (let x = 0; x < buffer.width; x++) {
        const wx = x + off
        const top = GROUND_PX - 10 + Math.round(Math.sin(wx * 0.03) * 3 + Math.sin(wx * 0.09))
        rect(x, top, 1, buffer.height - top, '#b9cde0')
        rect(x, top, 1, 3, '#eef5fb')
        rect(x, top + 3, 1, 2, '#d3e2ef')
        if (hash(wx * 13) < 0.06) rect(x, top + 6 + Math.floor(hash(wx) * 10), 1, 1, '#9fb6cc')
        if (hash(wx * 23) < 0.02) rect(x, top + 1, 1, 1, '#ffffff')
    }
}

function drawTree(cx, base, height, index, star) {
    const tiers = 4
    const tierH = Math.floor(height / tiers)
    const top = base - height
    for (let t = 0; t < tiers; t++) {
        const rows = tierH + 4
        for (let r = 0; r < rows; r++) {
            const y = top + t * tierH + r
            const hw = 1 + Math.floor(r * 0.75) + t * 3
            rect(cx - hw, y, hw, 1, '#1f5a3a')                 // left side
            rect(cx, y, hw + 1, 1, '#154630')                  // shaded right side
            rect(cx - hw, y, 1, 1, '#2e7a4a')                  // lit edge
            if (r > 2 && hash(index * 97 + y) < 0.25) rect(cx - hw + 2, y, 2, 1, '#2a6e44') // needle texture
            if (r === rows - 1) {                              // snow resting on the branch tips
                for (let i = -hw; i <= hw; i++) {
                    if (hash(index * 31 + t * 7 + i) < 0.45) rect(cx + i, y, 1, 1, i < 0 ? '#eef5fb' : '#c9dbea')
                }
                rect(cx - hw, y - 1, 2, 1, '#eef5fb')
            }
        }
    }
    rect(cx - 2, base, 4, 5, '#5a3a22') // trunk
    rect(cx + 1, base, 1, 5, '#3e2614')

    // Ornaments: round baubles with a white shine
    for (let i = 0; i < 7; i++) {
        const oy = top + 8 + Math.floor(hash(index * 17 + i) * (height - 12))
        const spread = Math.max(1, Math.floor((oy - top) * 0.55))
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

function drawTrees() {
    TREES.forEach((tree, i) => {
        const cx = P(tree.x - scrollOffset * 0.5)
        if (cx < -40 || cx > buffer.width + 40) return
        drawTree(cx, GROUND_PX - 8, tree.height, i, tree.star)
    })
}

function drawSnow() {
    const w = buffer.width
    SNOWFLAKES.forEach(flake => {
        flake.y += flake.speed
        flake.drift += 0.02
        if (flake.y > buffer.height) flake.y = -2
        const x = ((Math.round(flake.x + Math.sin(flake.drift) * 5) % w) + w) % w
        rect(x, Math.round(flake.y), flake.size, flake.size, flake.size === 2 ? '#ffffff' : '#dfeaf5')
    })
}

// Brown glow in each pit: drawn as solid bands (pixel-art style), strongest at the bottom.
function drawPits() {
    const alphas = [0.1, 0.22, 0.36, 0.5, 0.66, 0.82]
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

    // Frozen dirt with stones, under a thick layer of snow
    drawGround(x, w) {
        const y = P(this.position.y)
        const h = buffer.height - y
        const startWX = P(this.position.x)
        rect(x, y, w, h, '#5a4030')
        rect(x, y + 14, w, h - 14, '#4a3426')           // deeper, darker soil
        rect(x, y, 1, h, '#2e2018')                      // pit walls
        rect(x + w - 1, y, 1, h, '#2e2018')
        for (let i = 0; i < w; i++) {
            const wx = startWX + i
            if (hash(wx) < 0.16) rect(x + i, y + 9 + Math.floor(hash(wx * 7) * (h - 10)), 1, 1, '#35261c')
            if (hash(wx * 3) < 0.035) {                  // a stone with a lit top edge
                const sy = y + 10 + Math.floor(hash(wx * 5) * (h - 13))
                rect(x + i, sy, 3, 2, '#7d6a5c')
                rect(x + i, sy, 3, 1, '#9c8878')
            }
            if (hash(wx * 11) < 0.3) rect(x + i, y - 1, 1, 1, '#f4f8fc')                          // snow bumps
            if (hash(wx * 17) < 0.14) rect(x + i, y + 8, 1, 1 + Math.floor(hash(wx * 19) * 3), '#a9c3da') // icy drips
            if (hash(wx * 29) < 0.03) rect(x + i, y + 1, 1, 1, '#ffffff')                          // sparkle
        }
        rect(x, y, w, 6, '#f4f8fc')
        rect(x, y + 6, w, 1, '#d6e6f4')
        rect(x, y + 7, w, 1, '#a9c3da')
    }

    // Wooden planks with grain and nails, a snow cap, and lights + icicles underneath
    drawPlatform(x, w) {
        const y = P(this.position.y)
        const h = P(this.height)
        const seed = P(this.position.x)
        rect(x, y, w, h, '#8a5a32')
        rect(x, y + 4, w, 1, '#b07a44')                 // top highlight
        rect(x, y + h - 1, w, 1, '#4a2e18')             // bottom shadow
        for (let i = 0; i < w; i++) {
            if (hash(seed + i * 3) < 0.2) rect(x + i, y + 6 + Math.floor(hash(seed + i) * (h - 8)), 2, 1, '#74492a') // grain
        }
        for (let i = 11; i < w - 1; i += 12) {
            rect(x + i, y + 4, 1, h - 5, '#4a2e18')     // gaps between planks
            rect(x + i - 8, y + 6, 1, 1, '#2e1d10')     // nails
            rect(x + i - 8, y + h - 3, 1, 1, '#2e1d10')
        }
        rect(x - 1, y - 1, w + 2, 4, '#f4f8fc')         // snow cap
        rect(x - 1, y + 3, w + 2, 1, '#c4d8ea')
        for (let i = 0; i < w; i += 2) if (hash(seed + i) < 0.45) rect(x + i, y - 2, 2, 1, '#f4f8fc')

        rect(x + 1, y + h, w - 2, 1, '#1b1b1b')         // light wire
        for (let i = 3; i < w - 2; i += 6) {
            rect(x + i, y + h + 1, 2, 2, lightColor(i / 6))
            rect(x + i, y + h + 1, 1, 1, 'rgba(255, 255, 255, 0.6)')
            if (i + 3 < w - 1) rect(x + i + 3, y + h, 1, 1 + Math.floor(hash(seed + i) * 3), '#d6ecff') // icicle
        }
    }
}

function buildLevel() {
    const ground = GROUND.map(g => new Block({
        x: g.x, y: GROUND_TOP, width: g.width, height: WORLD_HEIGHT - GROUND_TOP, kind: 'ground'
    }))
    const platforms = PLATFORMS.map(p => new Block({
        x: p.x, y: GROUND_TOP - p.height, width: p.width, height: 22, kind: 'platform'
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

function drawDecorations() {
    DECORATIONS.forEach(d => {
        const x = P(d.x - scrollOffset)
        if (x < -30 || x > buffer.width + 30) return
        if (d.type === 'snowman') drawSnowman(x, GROUND_PX + 1)
        else drawSprite(CANDY_CANE, CANDY_COLORS, x, GROUND_PX - CANDY_CANE.length + 2)
    })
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
        const bob = Math.round(Math.sin(frame * 0.05 + i) * 3)
        const step = Math.floor(frame / 8) + i
        drawPresent(x, P(p.top) - 3 + bob, step, PRESENT_PALETTES[i % PRESENT_PALETTES.length])
    })
}

// =====================================================================
//  THE CABIN (finish)
// =====================================================================
function drawCabin() {
    const x = P(CABIN.x - scrollOffset)
    const { wallWidth: W, wallHeight: H, roofHeight: RH, doorX, doorWidth: DW, doorHeight: DH } = CABIN
    if (x > buffer.width + 20 || x + W < -20) return
    const base = GROUND_PX + 1
    const wallTop = base - H
    const flicker = Math.floor(frame / 6) % 3           // firelight flicker: 0, 1 or 2

    // Warm glow around the open door (drawn first, behind the cabin)
    const dx = x + doorX
    ;[[24, 0.07], [16, 0.1], [9, 0.14]].forEach(([grow, a]) => {
        rect(dx - grow, base - DH - grow, DW + grow * 2, DH + grow, `rgba(255, 200, 100, ${a})`)
    })

    // Chimney (behind the roof) with smoke puffs drifting up
    const chX = x + W - 26
    rect(chX, wallTop - RH + 4, 11, RH, '#6e6a72')
    for (let r = 0; r < RH; r += 4) {
        for (let i = (r / 4) % 2 ? 0 : 3; i < 11; i += 6) rect(chX + i, wallTop - RH + 4 + r, 5, 1, '#4e4a52')
    }
    rect(chX - 1, wallTop - RH + 2, 13, 3, '#f4f8fc')
    for (let i = 0; i < 5; i++) {
        const t = (frame * 0.3 + i * 20) % 100
        const a = 0.35 * (1 - t / 100)
        disc(chX + 5 + Math.round(Math.sin((t + i * 30) * 0.08) * 4), wallTop - RH - Math.round(t * 0.5), 2 + Math.floor(t / 30), `rgba(210, 220, 230, ${a})`)
    }

    // Log walls: one log every 6 pixels, with a highlight, a shadow, and round ends at the corners
    for (let y = wallTop; y < base; y += 6) {
        rect(x, y, W, 6, '#7a4a28')
        rect(x, y, W, 1, '#9a6236')
        rect(x, y + 5, W, 1, '#4a2c16')
        for (let i = 0; i < W; i++) if (hash(y * 131 + i) < 0.08) rect(x + i, y + 2 + Math.floor(hash(i + y) * 2), 3, 1, '#6a3f22')
        ;[x - 2, x + W + 1].forEach(ex => {
            disc(ex, y + 3, 3, '#b07a44')
            rect(ex, y + 3, 1, 1, '#7a4a28')
        })
    }

    // Windows with warm light, a cross frame and snow on the sill
    ;[46, 74].forEach(wx => {
        const winX = x + wx, winY = wallTop + 12
        rect(winX - 2, winY - 2, 20, 18, '#3a2210')
        rect(winX, winY, 16, 14, ['#ffd98a', '#ffe3a0', '#ffcf78'][flicker])
        rect(winX, winY + 10, 16, 4, '#ffb85c')
        rect(winX + 7, winY, 2, 14, '#5a3418')
        rect(winX, winY + 6, 16, 2, '#5a3418')
        rect(winX - 3, winY + 16, 22, 2, '#f4f8fc')
        rect(winX - 20, winY + 24, 56, 1, 'rgba(255, 210, 120, 0.12)') // light on the logs below
    })

    // Wreath between the windows
    const wrX = x + 66, wrY = wallTop + 6
    for (let a = 0; a < 16; a++) {
        const ang = a * Math.PI / 8
        rect(wrX + Math.round(Math.cos(ang) * 4), wrY + Math.round(Math.sin(ang) * 4), 2, 2, a % 3 ? '#2f7a3f' : '#1f5a2c')
    }
    rect(wrX - 1, wrY + 4, 3, 2, '#d42a2a')

    // The open door: bright room inside, firelight at the back, door swung open to the left
    rect(dx - 3, base - DH - 3, DW + 6, DH + 3, '#3a2210')         // frame
    rect(dx, base - DH, DW, DH, '#ffe7a8')                          // lit room
    rect(dx, base - DH, DW, 4, '#f0c878')                           // ceiling beam shadow
    rect(dx + DW - 6, base - 10, 6, 10, ['#ff9a3c', '#ffb050', '#ff8a2c'][flicker]) // fireplace glow
    rect(dx + DW - 5, base - 6, 4, 6, '#ffe08a')
    rect(dx + 2, base - 12, 5, 1, '#c9955a')                        // a table inside
    rect(dx + 3, base - 11, 1, 11, '#a87848')
    rect(dx + 5, base - 11, 1, 11, '#a87848')
    rect(dx - 10, base - DH, 7, DH, '#a0282a')                      // the door itself, swung open
    rect(dx - 10, base - DH, 1, DH, '#6e1a1c')
    rect(dx - 5, base - DH + 4, 1, DH - 8, '#c23a3c')
    disc(dx - 7, base - DH + 9, 2, '#2f7a3f')                       // mini wreath on the door
    rect(dx - 7, base - DH + 11, 1, 1, '#d42a2a')

    // Light spilling out of the door onto the snow, widening as it fades
    ;[[4, 0.5], [12, 0.32], [22, 0.18], [34, 0.08]].forEach(([spread, a], i) => {
        rect(dx - spread, base - 1 + i, DW + spread * 2, 2, `rgba(255, 215, 130, ${a})`)
    })

    // Roof: thick snow on top, dark wood underneath, icicles and lights along the edge
    const apexX = x + Math.floor(W / 2)
    for (let r = 0; r < RH; r++) {
        const y = wallTop - RH + r
        const hw = Math.floor((r / RH) * (W / 2 + 10)) + 2
        rect(apexX - hw, y, hw * 2, 1, '#f4f8fc')
        rect(apexX, y, hw, 1, '#d6e6f4')                              // shaded right half
        if (r > RH - 4) rect(apexX - hw, y, hw * 2, 1, '#3a2414')     // wooden eave
    }
    const eaveL = apexX - (W / 2 + 12), eaveR = apexX + W / 2 + 12
    for (let i = eaveL; i < eaveR; i += 4) {
        rect(i, wallTop, 1, 2 + Math.floor(hash(i * 7) * 4), '#d6ecff')          // icicles
        rect(i + 2, wallTop - 1, 2, 2, lightColor((i - eaveL) / 4))               // lights
    }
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
        e.vx *= 0.94
        e.vy *= 0.94
        e.life--
        rect(Math.round(e.x - P(scrollOffset)), Math.round(e.y), 1, 1, e.life % 4 < 2 ? '#ffd23f' : '#ffffff')
    })
    effects = effects.filter(e => e.life > 0)
}

// Present counter in the top-left corner.
function drawHUD() {
    rect(3, 3, 44, 20, 'rgba(8, 18, 38, 0.55)')
    drawPresent(5, 5, 0, PRESENT_PALETTES[0])
    ctx.fillStyle = '#ffffff'
    ctx.font = '8px "Press Start 2P", monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(`${collected}/${PRESENTS.length}`, 20, 10)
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
        // In the air → jump pose. Walking → 4-frame walk cycle. Standing still → stand pose.
        let sprite = ELF_STAND
        if (!this.canJump) sprite = ELF_JUMP
        else if (this.walking) sprite = ELF_WALK[Math.floor(frame / 6) % ELF_WALK.length]
        drawSprite(sprite, ELF_COLORS, P(this.position.x), P(this.position.y) - ELF_HAT_ROWS, this.facingLeft)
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
    drawCabin()
    drawDecorations()
    drawPresents()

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
            burst(P(p.x) + 6, P(p.top) + 6)
        }
    })

    if (keys.left.pressed && keys.right.pressed) player.jump()

    // Fell into a pit: start again
    if (player.position.y > WORLD_HEIGHT + 100) {
        startGame()
        return
    }

    // Walked into the cabin: the middle of the elf is inside the door, on the ground
    const playerCenter = playerWorldX + player.width / 2
    if (playerCenter > DOOR.x + 4
        && playerCenter < DOOR.x + DOOR.width - 4
        && player.position.y + player.height >= GROUND_TOP - 1) {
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
