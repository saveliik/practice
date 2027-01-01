// git add -A
// git commit -m "Hello World"
// git push

const canvas = document.querySelector('canvas')
const c = canvas.getContext('2d')

// ---------- Screen scaling ----------
// The game is built in a fixed "virtual" height and scaled to fit the screen,
// so everything lines up the same on desktop and mobile.
const WORLD_HEIGHT = 600
let scale = 1

function resize() {
    const buttonsHeight = document.getElementById("buttons").getBoundingClientRect().height
    canvas.width = innerWidth
    canvas.height = innerHeight - buttonsHeight
    scale = canvas.height / WORLD_HEIGHT
}

resize()
addEventListener('resize', resize)

// ---------- Physics ----------
const gravity = 0.5
const JUMP_STRENGTH = 15 // lower = weaker jump. Max jump height = JUMP_STRENGTH² / (2 × gravity) = 225
// One speed for both walking and scrolling. A jump covers about 60 frames × MOVE_SPEED
// = 180 units sideways, so gaps in the level are kept under ~120.
const MOVE_SPEED = 3

// ---------- Level layout ----------
// All x values are "world" positions. The camera (scrollOffset) moves over them.
// Heights are measured from the top of the ground, so they're easy to reason about.
const GROUND_TOP = WORLD_HEIGHT - 40

// Ground pieces: the gaps between them are pits you can fall into.
const GROUND = [
    { x: 0,    width: 900 },
    // pit (100 wide)
    { x: 1000, width: 700 },
    // wide pit (220) with a stepping stone in the middle
    { x: 1920, width: 500 },
    // pit (110)
    { x: 2530, width: 700 },
]

// Floating platforms: { x, height above ground, width }
const PLATFORMS = [
    // Section 1: warm-up
    { x: 400,  height: 80,  width: 160 },
    { x: 620,  height: 160, width: 160 },
    // Section 2: staircase up to a high ledge
    { x: 1100, height: 70,  width: 120 },
    { x: 1280, height: 140, width: 120 },
    { x: 1460, height: 210, width: 140 },
    // Stepping stone over the wide pit
    { x: 1775, height: 30,  width: 70 },
    // Section 3: narrow platforms
    { x: 2050, height: 100, width: 70 },
    { x: 2200, height: 180, width: 70 },
    // Section 4: last hop before the finish
    { x: 2700, height: 110, width: 140 },
]

// The finish area sits at the very end of the map.
const GOAL = { x: 3140, width: 60, height: 120 }

// Where the map ends: the end of the last ground piece. The camera and the player stop here.
const LEVEL_END = GROUND[GROUND.length - 1].x + GROUND[GROUND.length - 1].width

// The pits are the gaps between neighbouring ground pieces.
const PITS = GROUND.slice(1).map((g, i) => {
    const before = GROUND[i]
    return { x: before.x + before.width, width: g.x - (before.x + before.width) }
})

// ---------- Game objects ----------
class Player {
    constructor(){
        this.position = { x: 100, y: -50 } // starts above the screen and drops in
        this.velocity = { x: 0, y: 0 }
        this.width = 30
        this.height = 30
        this.canJump = false
    }

    draw() {
        c.fillStyle = 'red'
        c.fillRect(this.position.x, this.position.y, this.width, this.height)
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

// Anything the player can stand on (ground pieces and floating platforms).
class Block {
    constructor({ x, y, width, height, color }){
        this.position = { x, y }
        this.width = width
        this.height = height
        this.color = color
    }

    draw(){
        c.fillStyle = this.color
        c.fillRect(this.position.x - scrollOffset, this.position.y, this.width, this.height)
    }
}

// Builds every solid block of the level from the layout data above.
function buildLevel() {
    const ground = GROUND.map(g => new Block({
        x: g.x, y: GROUND_TOP, width: g.width, height: WORLD_HEIGHT - GROUND_TOP, color: '#3b7d3b'
    }))
    const platforms = PLATFORMS.map(p => new Block({
        x: p.x, y: GROUND_TOP - p.height, width: p.width, height: 20, color: 'blue'
    }))
    return [...ground, ...platforms]
}

// A brown glow in each pit: strongest at the bottom, fading out at ground level.
function drawPits() {
    const glow = c.createLinearGradient(0, GROUND_TOP, 0, WORLD_HEIGHT)
    glow.addColorStop(0, 'rgba(139, 90, 43, 0)')
    glow.addColorStop(1, 'rgba(110, 60, 20, 0.95)')
    c.fillStyle = glow
    PITS.forEach(pit => {
        c.fillRect(pit.x - scrollOffset, GROUND_TOP, pit.width, WORLD_HEIGHT - GROUND_TOP)
    })
}

function drawGoal() {
    const x = GOAL.x - scrollOffset
    const y = GROUND_TOP - GOAL.height
    c.fillStyle = 'gold'
    c.fillRect(x, y, GOAL.width, GOAL.height)
    c.fillStyle = 'black'
    c.font = 'bold 14px sans-serif'
    c.textAlign = 'center'
    c.fillText('FINISH', x + GOAL.width / 2, y - 8)
}

// ---------- Game state ----------
// 'menu' → 'playing' → 'finished' → (Play again) → 'playing'
let gameState = 'menu'
let player = new Player()
let blocks = buildLevel()
let scrollOffset = 0
let startTime = 0

const keys = {
    right: { pressed: false },
    left: { pressed: false }
}

const menuScreen = document.getElementById('menu')
const finishScreen = document.getElementById('finish')
const finishTime = document.getElementById('finish-time')

function startGame() {
    player = new Player()
    blocks = buildLevel()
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
    finishTime.textContent = `Your time: ${seconds}s`
    finishScreen.classList.remove('hidden')
}

document.getElementById('start-button').addEventListener('click', startGame)
document.getElementById('again-button').addEventListener('click', startGame)

// ---------- Game loop ----------
function animate() {
    requestAnimationFrame(animate)

    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.setTransform(scale, 0, 0, scale, 0, 0)

    // The level is drawn on every screen, so it shows behind the menus too.
    drawPits()
    blocks.forEach(block => block.draw())
    drawGoal()

    if (gameState !== 'playing') return

    // Move the player, or scroll the camera when the player reaches a scroll edge.
    // The edges depend on how wide the visible world is, so phones and desktops behave alike.
    const viewWidth = canvas.width / scale
    const rightEdge = Math.min(400, viewWidth * 0.5)
    const leftEdge = Math.min(100, viewWidth * 0.2)
    const maxScroll = Math.max(0, LEVEL_END - viewWidth) // the camera stops at the end of the map

    player.velocity.x = 0
    if (keys.right.pressed && !keys.left.pressed) {
        if (player.position.x < rightEdge || scrollOffset >= maxScroll) {
            player.velocity.x = MOVE_SPEED // walk on screen (also at the map's end)
        } else {
            scrollOffset = Math.min(maxScroll, scrollOffset + MOVE_SPEED)
        }
    }
    else if (keys.left.pressed && !keys.right.pressed) {
        if (player.position.x > leftEdge || scrollOffset <= 0) {
            player.velocity.x = -MOVE_SPEED
        } else {
            scrollOffset = Math.max(0, scrollOffset - MOVE_SPEED)
        }
    }

    player.update()

    // Keep the player inside the map: it can't walk off either end.
    const minX = -scrollOffset
    const maxX = LEVEL_END - player.width - scrollOffset
    player.position.x = Math.min(maxX, Math.max(minX, player.position.x))

    // Landing: the player lands on a block when falling onto its top edge.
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

    // Pressing left + right together also jumps (handy on touch screens).
    if (keys.left.pressed && keys.right.pressed) player.jump()

    player.draw()

    // Fell into a pit: start the level again.
    if (player.position.y > WORLD_HEIGHT + 100) {
        startGame()
        return
    }

    // Reached the finish area.
    if (playerWorldX + player.width >= GOAL.x
        && playerWorldX <= GOAL.x + GOAL.width
        && player.position.y + player.height >= GROUND_TOP - GOAL.height) {
        finishGame()
    }
}

animate()

// ---------- Keyboard controls ----------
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
