
"use strict";

/* =========================================
   HIGHWAY RACER - GAME ENGINE
   Smooth animation + Touch + Mouse + Keyboard
========================================= */

// ELEMENTS
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreUI = document.getElementById("score");
const speedUI = document.getElementById("speed");

const startScreen = document.getElementById("startScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const pauseScreen = document.getElementById("pauseScreen");

const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");
const pauseButton = document.getElementById("pauseButton");
const resumeButton = document.getElementById("resumeButton");

// GAME SETTINGS
const SETTINGS = {
    maxSpeed: 260,
    acceleration: 110,
    braking: 230,
    friction: 22,
    steering: 310,
    roadSpeed: 3,
    trafficLimit: 5
};

// GAME STATE
let W = 0;
let H = 0;
let DPR = 1;

let running = false;
let paused = false;

let score = 0;
let speed = 0;
let roadOffset = 0;
let spawnTimer = 0;
let lastTime = 0;
let animationFrame = null;

let traffic = [];

// USER INPUT
const controls = {
    left: false,
    right: false,
    accelerate: false,
    brake: false
};

// PLAYER CAR
const player = {
    x: 0,
    y: 0,
    width: 44,
    height: 82,
    color: "#00d9ff"
};

// TRAFFIC COLORS
const trafficColors = [
    "#ffcc00",
    "#ff4444",
    "#ffffff",
    "#8b5cf6",
    "#f97316",
    "#222222"
];


/* =========================================
   CANVAS RESIZE
========================================= */

function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();

    if (!rect.width || !rect.height) return;

    W = rect.width;
    H = rect.height;

    DPR = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    player.width = Math.max(36, Math.min(50, W * 0.065));
    player.height = player.width * 1.85;

    player.y = H * 0.75;

    if (!running) {
        player.x = W / 2;
    } else {
        player.x = clamp(
            player.x,
            roadLeft() + player.width / 2 + 10,
            roadLeft() + roadWidth() - player.width / 2 - 10
        );
    }

    draw();
}

function roadWidth() {
    return Math.min(W * 0.76, 650);
}

function roadLeft() {
    return (W - roadWidth()) / 2;
}

function laneWidth() {
    return roadWidth() / 3;
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}


/* =========================================
   GAME START / RESET
========================================= */

function resetGame() {
    score = 0;
    speed = 0;
    roadOffset = 0;
    spawnTimer = 0;

    traffic = [];

    player.x = W / 2;
    player.y = H * 0.75;

    clearControls();

    scoreUI.textContent = "0";
    speedUI.textContent = "0";
}

function startGame() {
    if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
        animationFrame = null;
    }

    resetGame();

    running = true;
    paused = false;

    startScreen.classList.add("hidden");
    gameOverScreen.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    pauseButton.classList.remove("hidden");

    lastTime = performance.now();

    animationFrame = requestAnimationFrame(gameLoop);
}

function gameOver() {
    running = false;
    paused = false;

    clearControls();

    if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
        animationFrame = null;
    }

    document.getElementById("finalScore").textContent =
        Math.floor(score);

    gameOverScreen.classList.remove("hidden");
    pauseButton.classList.add("hidden");
}

function pauseGame() {
    if (!running) return;

    paused = true;
    clearControls();

    pauseScreen.classList.remove("hidden");

    if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
        animationFrame = null;
    }
}

function resumeGame() {
    if (!running || !paused) return;

    paused = false;

    pauseScreen.classList.add("hidden");

    lastTime = performance.now();

    animationFrame = requestAnimationFrame(gameLoop);
}

function clearControls() {
    Object.keys(controls).forEach(key => {
        controls[key] = false;
    });
}


/* =========================================
   DRAW BACKGROUND
========================================= */

function drawBackground() {
    ctx.fillStyle = "#287b37";
    ctx.fillRect(0, 0, W, H);

    // Grass texture
    for (let i = 0; i < 22; i++) {

        const y = (
            i * 95 + roadOffset * 0.5
        ) % (H + 95);

        ctx.fillStyle = i % 2
            ? "#358c43"
            : "#246c31";

        ctx.beginPath();

        ctx.arc(
            roadLeft() * 0.45,
            y,
            13,
            0,
            Math.PI * 2
        );

        ctx.fill();

        ctx.beginPath();

        ctx.arc(
            W - roadLeft() * 0.45,
            y + 35,
            13,
            0,
            Math.PI * 2
        );

        ctx.fill();
    }
}


/* =========================================
   DRAW ROAD
========================================= */

function drawRoad() {
    const left = roadLeft();
    const width = roadWidth();

    // Road surface
    ctx.fillStyle = "#34373c";
    ctx.fillRect(left, 0, width, H);

    // Road borders
    ctx.fillStyle = "#ffffff";

    ctx.fillRect(left, 0, 5, H);
    ctx.fillRect(left + width - 5, 0, 5, H);

    // Roadside red markings
    for (let y = -60; y < H + 60; y += 60) {

        const position = (y + roadOffset) % 60;

        ctx.fillStyle = "#e94141";

        ctx.fillRect(left - 7, position, 7, 30);
        ctx.fillRect(left + width, position, 7, 30);
    }

    // Lane dividers
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;

    ctx.setLineDash([35, 35]);
    ctx.lineDashOffset = -roadOffset;

    for (let i = 1; i < 3; i++) {

        const x = left + laneWidth() * i;

        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
    }

    ctx.setLineDash([]);
}


/* =========================================
   DRAW CAR
========================================= */

function drawCar(x, y, width, height, color, isPlayer = false) {

    ctx.save();

    ctx.translate(x, y);

    const w = width;
    const h = height;

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(-w / 2 + 4, -h / 2 + 5, w, h);

    // Wheels
    ctx.fillStyle = "#111111";

    ctx.fillRect(-w / 2 - 3, -h * 0.34, 6, h * 0.22);
    ctx.fillRect(w / 2 - 3, -h * 0.34, 6, h * 0.22);

    ctx.fillRect(-w / 2 - 3, h * 0.18, 6, h * 0.22);
    ctx.fillRect(w / 2 - 3, h * 0.18, 6, h * 0.22);

    // Main body
    ctx.fillStyle = color;

    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 9);
    ctx.fill();

    // Front window
    ctx.fillStyle = "#a9dff0";

    ctx.beginPath();
    ctx.roundRect(-w * 0.34, -h * 0.30, w * 0.68, h * 0.24, 5);
    ctx.fill();

    // Rear window
    ctx.fillStyle = "#91c9dd";

    ctx.beginPath();
    ctx.roundRect(-w * 0.34, h * 0.17, w * 0.68, h * 0.19, 5);
    ctx.fill();

    // Roof
    ctx.fillStyle = isPlayer ? "#087fbd" : "#333333";

    ctx.beginPath();
    ctx.roundRect(-w * 0.31, -h * 0.04, w * 0.62, h * 0.22, 4);
    ctx.fill();

    // Headlights
    ctx.fillStyle = "#fff6b5";

    ctx.fillRect(-w * 0.36, -h * 0.47, w * 0.23, 5);
    ctx.fillRect(w * 0.13, -h * 0.47, w * 0.23, 5);

    // Tail lights
    ctx.fillStyle = "#ff2222";

    ctx.fillRect(-w * 0.36, h * 0.42, w * 0.23, 5);
    ctx.fillRect(w * 0.13, h * 0.42, w * 0.23, 5);

    ctx.restore();
}


/* =========================================
   TRAFFIC SYSTEM
========================================= */

function spawnTraffic() {

    if (traffic.length >= SETTINGS.trafficLimit) return;

    const lane = Math.floor(Math.random() * 3);

    const x = roadLeft() + laneWidth() * (lane + 0.5);

    // Avoid spawning directly beside an existing car
    const blocked = traffic.some(car =>
        Math.abs(car.x - x) < player.width * 1.5 &&
        car.y < 180
    );

    if (blocked) return;

    traffic.push({
        x,
        y: -100,
        width: player.width,
        height: player.height,
        color: trafficColors[
            Math.floor(Math.random() * trafficColors.length)
        ]
    });
}


/* =========================================
   COLLISION DETECTION
========================================= */

function checkCollision(a, b) {

    const margin = 9;

    return (
        Math.abs(a.x - b.x) <
        (a.width + b.width) / 2 - margin &&

        Math.abs(a.y - b.y) <
        (a.height + b.height) / 2 - margin
    );
}


/* =========================================
   SMOOTH DRIVING PHYSICS
========================================= */

function updatePlayer(dt) {

    // Acceleration
    if (controls.accelerate) {
        speed += SETTINGS.acceleration * dt;
    } else {
        speed -= SETTINGS.friction * dt;
    }

    // Braking
    if (controls.brake) {
        speed -= SETTINGS.braking * dt;
    }

    speed = clamp(speed, 0, SETTINGS.maxSpeed);

    // Smooth continuous steering
    let steeringDirection = 0;

    if (controls.left) steeringDirection -= 1;
    if (controls.right) steeringDirection += 1;

    const steeringPower = SETTINGS.steering + speed * 0.65;

    player.x += steeringDirection * steeringPower * dt;

    // Road boundaries
    const minX = roadLeft() + player.width / 2 + 10;
    const maxX = roadLeft() + roadWidth() - player.width / 2 - 10;

    player.x = clamp(player.x, minX, maxX);
}


/* =========================================
   UPDATE TRAFFIC AND WORLD
========================================= */

function updateWorld(dt) {

    const movement = speed * 0.55 * dt;

    // Road animation
    roadOffset = (
        roadOffset + movement * SETTINGS.roadSpeed
    ) % 60;

    // Score
    score += movement * 0.12;

    // Traffic spawn timer
    spawnTimer += dt;

    const spawnInterval = Math.max(
        0.65,
        1.4 - score / 3000
    );

    if (spawnTimer >= spawnInterval) {
        spawnTraffic();
        spawnTimer = 0;
    }

    // Move traffic
    for (let i = traffic.length - 1; i >= 0; i--) {

        const car = traffic[i];

        car.y += movement * 2.5 + 150 * dt;

        // Collision
        if (checkCollision(player, car)) {
            gameOver();
            return;
        }

        // Remove passed cars
        if (car.y > H + 120) {

            traffic.splice(i, 1);

            score += 10;
        }
    }

    scoreUI.textContent = Math.floor(score);
    speedUI.textContent = Math.floor(speed);
}


/* =========================================
   RENDER FRAME
========================================= */

function draw() {

    if (!W || !H) return;

    drawBackground();
    drawRoad();

    // Traffic
    traffic.forEach(car => {
        drawCar(
            car.x,
            car.y,
            car.width,
            car.height,
            car.color
        );
    });

    // Player car
    drawCar(
        player.x,
        player.y,
        player.width,
        player.height,
        player.color,
        true
    );

    // Speed display
    ctx.fillStyle = "rgba(0,0,0,0.5)";

    ctx.beginPath();
    ctx.roundRect(12, 12, 125, 48, 8);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px Arial";
    ctx.fillText("SPEED", 22, 30);

    ctx.fillStyle = "#00e5ff";
    ctx.font = "bold 18px Arial";
    ctx.fillText(Math.floor(speed) + " KM/H", 22, 49);
}


/* =========================================
   MAIN ANIMATION LOOP
========================================= */

function gameLoop(timestamp) {

    animationFrame = null;

    if (!running || paused) return;

    // Delta time keeps animation consistent
    const dt = Math.min(
        (timestamp - lastTime) / 1000,
        0.04
    );

    lastTime = timestamp;

    updatePlayer(dt);

    if (running) {
        updateWorld(dt);
    }

    if (running) {
        draw();

        animationFrame = requestAnimationFrame(gameLoop);
    }
}


/* =========================================
   KEYBOARD CONTROLS
========================================= */

const keyMap = {
    arrowleft: "left",
    a: "left",

    arrowright: "right",
    d: "right",

    arrowup: "accelerate",
    w: "accelerate",

    arrowdown: "brake",
    s: "brake"
};

window.addEventListener("keydown", event => {

    const key = event.key.toLowerCase();

    if (keyMap[key]) {
        event.preventDefault();
        controls[keyMap[key]] = true;
    }

    if (key === " " && !event.repeat) {
        event.preventDefault();

        if (running) {
            paused ? resumeGame() : pauseGame();
        }
    }
});

window.addEventListener("keyup", event => {

    const key = event.key.toLowerCase();

    if (keyMap[key]) {
        event.preventDefault();
        controls[keyMap[key]] = false;
    }
});


/* =========================================
   ON-SCREEN TOUCH AND MOUSE CONTROLS
========================================= */

document.querySelectorAll("[data-control]").forEach(button => {

    const control = button.dataset.control;

    button.addEventListener("pointerdown", event => {

        event.preventDefault();

        if (!running || paused) return;

        controls[control] = true;

        button.classList.add("active");

        try {
            button.setPointerCapture(event.pointerId);
        } catch (error) {
            // Pointer capture may not be available
        }
    });

    function releaseControl(event) {

        if (event) event.preventDefault();

        controls[control] = false;

        button.classList.remove("active");
    }

    button.addEventListener("pointerup", releaseControl);
    button.addEventListener("pointercancel", releaseControl);
    button.addEventListener("lostpointercapture", releaseControl);
});

// Clear controls if the browser loses focus
window.addEventListener("blur", clearControls);

document.addEventListener("visibilitychange", () => {
    if (document.hidden && running && !paused) {
        pauseGame();
    }
});


/* =========================================
   BUTTON EVENTS
========================================= */

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);

pauseButton.addEventListener("click", () => {
    if (paused) {
        resumeGame();
    } else {
        pauseGame();
    }
});

resumeButton.addEventListener("click", resumeGame);


/* =========================================
   RESIZE AND INITIALIZATION
========================================= */

window.addEventListener("resize", resizeCanvas);

if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(resizeCanvas);
    observer.observe(canvas.parentElement);
}

resizeCanvas();
draw();

