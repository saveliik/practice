// git add -A 
// git commit -m "Hello World"
// git push

const canvas = document.querySelector('canvas')
const c = canvas.getContext('2d')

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

const gravity = 0.5
const JUMP_STRENGTH = 15 // lower = weaker jump (was 20)

class Player {
    constructor(){
        this.position = {
            x: 100,
            y: 100
        }

        this.velocity = {
            x: 0,
            y: 1
        }

        this.width = 30
        this.height = 30

        this.canJump = false
    }

    draw() {
        c.fillStyle = 'red'
        c.fillRect(
            this.position.x,
            this.position.y,
            this.width,
            this.height
        )
    }

    update(){
        this.draw()

        this.position.x += this.velocity.x
        this.position.y += this.velocity.y

        if (this.position.y + this.height < WORLD_HEIGHT) {
            this.velocity.y += gravity
            this.canJump = false
        }

        else {
            this.position.y = WORLD_HEIGHT - this.height
            this.velocity.y = 0
            this.canJump = true

            if (keys.left.pressed && keys.right.pressed) {
                this.velocity.y = -JUMP_STRENGTH
                this.canJump = false
            }
        }
    }
}

class Platform{
    constructor({x,y}){
        this.position = {
            x,
            y
        }

        this.width = 200
        this.height = 20
    }

    draw(){
        c.fillStyle = "blue"
        c.fillRect(this.position.x, this.position.y, this.width, this.height)
    }
}

// Platforms are placed relative to the ground, evenly spaced.
// Max jump height is JUMP_STRENGTH² / (2 × gravity) = 225, so keep platforms under ~190.
const PLATFORM_WIDTH = 200
const PLATFORM_GAP = 200
const PLATFORM_START_X = 400
const PLATFORM_HEIGHTS = [100, 180] // distance above the ground

const player = new Player()
const platforms = PLATFORM_HEIGHTS.map((heightAboveGround, i) => new Platform({
    x: PLATFORM_START_X + i * (PLATFORM_WIDTH + PLATFORM_GAP),
    y: WORLD_HEIGHT - heightAboveGround
}))

const keys = {
    right: {
        pressed: false
    },
    left: {
        pressed: false
    }
}

function animate() {
    requestAnimationFrame(animate)

    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.setTransform(scale, 0, 0, scale, 0, 0)

    player.update()
    platforms.forEach(platform => {
        platform.draw()
    })

    if (keys.right.pressed && !keys.left.pressed && player.position.x < 400) {
        player.velocity.x = 10
    } 
    else if (keys.left.pressed && !keys.right.pressed && player.position.x > 100) {
        player.velocity.x = -10
    } 
    else {
        player.velocity.x = 0
        if (keys.right.pressed) {
            platforms.forEach(platform => {
                platform.position.x -= 5
            })
        } else if (keys.left.pressed) {
            platforms.forEach(platform => {
                platform.position.x += 5
            })
        }
    }
    platforms.forEach(platform => {
        if (player.position.y + player.height <= platform.position.y 
            && player.position.y + player.height + player.velocity.y >= platform.position.y 
            && player.position.x + player.width >= platform.position.x
            && player.position.x <= platform.position.x + platform.width){

            player.velocity.y = 0
            player.canJump = true
        }
    })
}

animate()

addEventListener('keydown', ({ keyCode }) => {
    switch (keyCode) {

        case 65:
            keys.left.pressed = true
            break

        case 68:
            keys.right.pressed = true
            break

        case 87:
            if (player.canJump) {
                player.velocity.y = -JUMP_STRENGTH
                player.canJump = false
            }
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

    if (player.canJump) {
        player.velocity.y = -JUMP_STRENGTH
        player.canJump = false
    }
})

upButton.addEventListener('pointerup', (event) => {
    event.preventDefault()
})

upButton.addEventListener('pointercancel', () => {})

upButton.addEventListener('pointerleave', (event) => {
    if (event.buttons === 0) {
    }
})
