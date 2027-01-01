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
const PLAYER_SPEED = 10
const SCROLL_SPEED = 5

// ---------- Level layout ----------
// All x values are "world" positions. The camera (scrollOffset) moves over them.
// Heights are measured from the top of the ground, so they're easy to reason about.
const GROUND_TOP = WORLD_HEIGHT - 40

// Ground pieces: the gaps between them are pits you can fall into.
const GROUND = [
    { x: 0,    width: 1100 },
    // pit (160 wide)
    { x: 1260, width: 700 },
    // wide pit (300) with a stepping stone in the middle
    { x: 2260, width: 500 },
    // pit (180)
    { x: 2940, width: 800 },
]

// Floating platforms: { x, height above ground, width }
const PLATFORMS = [
    // Section 1: warm-up
    { x: 500,  height: 100, width: 200 },
    { x: 800,  height: 180, width: 200 },
    // Section 2: staircase up to a high ledge
    { x: 1350, height: 90,  width: 120 },
    { x: 1520, height: 170, width: 120 },
    { x: 1700, height: 250, width: 150 },
    // Stepping stone over the wide pit
    { x: 2080, height: 40,  width: 140 },
    // Section 3: narrow platforms
    { x: 2350, height: 120, width: 80 },
    { x: 2520, height: 200, width: 80 },
    // Section 4: last hop before the finish
    { x: 3050, height: 110, width: 160 },
]

// The finish area: walking into it ends the level.
const GOAL = { x: 3500, width: 60, height: 120 }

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
    blocks.forEach(block => block.draw())
    drawGoal()

    if (gameState !== 'playing') return

    // Move the player, or scroll the level when the player reaches the edge.
    if (keys.right.pressed && !keys.left.pressed && player.position.x < 400) {
        player.velocity.x = PLAYER_SPEED
    }
    else if (keys.left.pressed && !keys.right.pressed && player.position.x > 100) {
        player.velocity.x = -PLAYER_SPEED
    }
    else {
        player.velocity.x = 0
        if (keys.right.pressed && !keys.left.pressed) {
            scrollOffset += SCROLL_SPEED
        } else if (keys.left.pressed && !keys.right.pressed && scrollOffset > 0) {
            scrollOffset = Math.max(0, scrollOffset - SCROLL_SPEED)
        }
    }

    player.update()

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
