import * as THREE from 'three';

// Scene setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);
const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(5, 10, 7.5);
scene.add(directionalLight);

// Arena
const planeGeometry = new THREE.PlaneGeometry(100, 100);
const planeMaterial = new THREE.MeshStandardMaterial({ color: 0x444444, side: THREE.DoubleSide });
const plane = new THREE.Mesh(planeGeometry, planeMaterial);
plane.rotation.x = -Math.PI / 2; // Rotate to be flat
scene.add(plane);

// UI Elements
const scoreElement = document.getElementById('info');
const leaderboardList = document.getElementById('leaderboard-list');
const gameOverScreen = document.getElementById('game-over');
const finalScoreElement = document.getElementById('final-score');
const restartButton = document.getElementById('restart-button');


// Game state variables
let playerCells, score, foods, bots, isGameOver, centerOfMass;

// Mouse tracking
const mousePosition = new THREE.Vector2();

function init() {
    // Reset game state
    playerCells = [];
    score = 0;
    foods = [];
    bots = [];
    isGameOver = false;
    centerOfMass = new THREE.Vector3();

    // Clear previous objects from scene
    while(scene.children.length > 3) { // Keep camera, lights, and plane
        const object = scene.children[3];
        scene.remove(object);
    }

    // Initial player cell
    createPlayerCell(10, new THREE.Vector3(0, 0, 0));
    score = 10;
    scoreElement.innerText = `Score: ${Math.floor(score)}`;

    // Initial food
    for (let i = 0; i < 150; i++) {
        spawnFood();
    }

    // Initial bots
    for (let i = 0; i < 10; i++) {
        spawnBot();
    }

    // Hide game over screen
    gameOverScreen.style.display = 'none';

    // Start animation loop
    animate();
}


function createPlayerCell(mass, position, initialVelocity = new THREE.Vector3()) {
    const geometry = new THREE.SphereGeometry(1, 32, 32);
    const material = new THREE.MeshStandardMaterial({ color: 0x00ff00 });
    const cell = new THREE.Mesh(geometry, material);

    cell.userData.mass = mass;
    const radius = Math.sqrt(mass / Math.PI);
    cell.scale.set(radius, radius, radius);
    cell.position.copy(position);
    cell.position.y = radius;

    cell.userData.velocity = initialVelocity;
    cell.userData.mergeCooldown = 60; // frames, ~1s

    playerCells.push(cell);
    scene.add(cell);
    return cell;
}


function spawnFood() {
    const foodGeometry = new THREE.SphereGeometry(0.2, 8, 8);
    const foodMaterial = new THREE.MeshStandardMaterial({ color: Math.random() * 0xffffff });
    const food = new THREE.Mesh(foodGeometry, foodMaterial);
    food.position.x = Math.random() * 98 - 49;
    food.position.z = Math.random() * 98 - 49;
    food.position.y = 0.2;
    food.userData = { mass: 0.5 }; // Add mass to food
    scene.add(food);
    foods.push(food);
}


function spawnBot() {
    const mass = Math.random() * 15 + 5;
    const radius = Math.sqrt(mass / Math.PI);
    const botGeometry = new THREE.SphereGeometry(1, 32, 32);
    const botMaterial = new THREE.MeshStandardMaterial({ color: Math.random() * 0xffffff });
    const bot = new THREE.Mesh(botGeometry, botMaterial);
    bot.scale.set(radius, radius, radius);
    bot.position.x = Math.random() * 98 - 49;
    bot.position.z = Math.random() * 98 - 49;
    bot.position.y = radius;

    bot.userData.mass = mass;
    bot.userData.name = `Bot ${bots.length + 1}`;
    bot.userData.target = new THREE.Vector3(Math.random() * 98 - 49, 0, Math.random() * 98 - 49);

    scene.add(bot);
    bots.push(bot);
}

// Controls and Event Listeners
window.addEventListener('mousemove', (event) => {
    mousePosition.x = (event.clientX / window.innerWidth) * 2 - 1;
    mousePosition.y = -(event.clientY / window.innerHeight) * 2 + 1;
});

window.addEventListener('keydown', (event) => {
    if (isGameOver) return;

    if (event.code === 'Space') {
        const currentCellCount = playerCells.length;
        if (currentCellCount >= 16) return; // Max cell limit

        for(let i = 0; i < currentCellCount; i++) {
            const cell = playerCells[i];
            if (cell.userData.mass >= 20) {
                cell.userData.mass /= 2;
                const direction = new THREE.Vector3(mousePosition.x, mousePosition.y, 0.5).unproject(camera).sub(camera.position).normalize();
                const splitSpeed = 7;
                const newVelocity = direction.clone().multiplyScalar(splitSpeed);
                createPlayerCell(cell.userData.mass, cell.position.clone(), newVelocity);
            }
        }
    }

    if (event.code === 'KeyW') {
        for(const cell of playerCells) {
            if (cell.userData.mass > 12) {
                const ejectedMass = 2;
                cell.userData.mass -= ejectedMass;
                const ejectMaterial = new THREE.MeshStandardMaterial({ color: 0x00ff00 });
                const ejectGeometry = new THREE.SphereGeometry(Math.sqrt(ejectedMass / Math.PI), 8, 8);
                const ejectedPellet = new THREE.Mesh(ejectGeometry, ejectMaterial);
                const direction = new THREE.Vector3(mousePosition.x, mousePosition.y, 0.5).unproject(camera).sub(camera.position).normalize();
                ejectedPellet.position.copy(cell.position).add(direction.clone().multiplyScalar(cell.scale.x));
                ejectedPellet.userData.velocity = direction.clone().multiplyScalar(5);
                ejectedPellet.userData.mass = ejectedMass;
                foods.push(ejectedPellet);
                scene.add(ejectedPellet);
            }
        }
    }
});

restartButton.addEventListener('click', init);

function updateLeaderboard() {
    const players = bots.map(bot => ({ name: bot.userData.name, score: bot.userData.mass }));
    players.push({ name: 'You', score: score });

    players.sort((a, b) => b.score - a.score);

    leaderboardList.innerHTML = '';
    for (let i = 0; i < Math.min(players.length, 5); i++) {
        const player = players[i];
        const li = document.createElement('li');
        li.innerText = `${player.name}: ${Math.floor(player.score)}`;
        if (player.name === 'You') {
            li.style.color = '#00ff00';
            li.style.fontWeight = 'bold';
        }
        leaderboardList.appendChild(li);
    }
}


function updateBots() {
    for (let i = bots.length - 1; i >= 0; i--) {
        const bot = bots[i];
        const radius = bot.scale.x;

        if (bot.position.distanceTo(bot.userData.target) < 5) {
            bot.userData.target.set(Math.random() * 98 - 49, 0, Math.random() * 98 - 49);
        }
        const direction = new THREE.Vector3().subVectors(bot.userData.target, bot.position).normalize();
        const speed = 2 / Math.sqrt(bot.userData.mass);
        bot.position.add(direction.multiplyScalar(speed));

        const newRadius = Math.sqrt(bot.userData.mass / Math.PI);
        bot.scale.set(newRadius, newRadius, newRadius);
        bot.position.y = newRadius;

        bot.position.x = Math.max(-50 + radius, Math.min(50 - radius, bot.position.x));
        bot.position.z = Math.max(-50 + radius, Math.min(50 - radius, bot.position.z));

        for (let j = foods.length - 1; j >= 0; j--) {
            const food = foods[j];
            if (bot.position.distanceTo(food.position) < radius) {
                bot.userData.mass += food.userData.mass;
                scene.remove(food);
                foods.splice(j, 1);
            }
        }

        for (let j = i - 1; j >= 0; j--) {
             const otherBot = bots[j];
             if (bot.position.distanceTo(otherBot.position) < radius + otherBot.scale.x) {
                 if (bot.userData.mass > otherBot.userData.mass * 1.1) {
                     bot.userData.mass += otherBot.userData.mass;
                     scene.remove(otherBot);
                     bots.splice(j, 1);
                 } else if (otherBot.userData.mass > bot.userData.mass * 1.1) {
                     otherBot.userData.mass += bot.userData.mass;
                     scene.remove(bot);
                     bots.splice(i, 1);
                     break;
                 }
             }
        }
    }
}

function animate() {
    if (isGameOver) {
        finalScoreElement.innerText = `Final Score: ${Math.floor(score)}`;
        gameOverScreen.style.display = 'block';
        return;
    };

    requestAnimationFrame(animate);

    const targetDirection = new THREE.Vector3(mousePosition.x, mousePosition.y, 0.5);
    targetDirection.unproject(camera);
    const dir = targetDirection.sub(camera.position).normalize();
    const distanceToPlane = -camera.position.y / dir.y;
    const targetPosition = camera.position.clone().add(dir.multiplyScalar(distanceToPlane));

    let totalMass = 0;
    centerOfMass.set(0, 0, 0);

    for (const cell of playerCells) {
        const speed = 4 / Math.sqrt(cell.userData.mass);
        const directionToTarget = new THREE.Vector3().subVectors(targetPosition, cell.position).normalize();
        cell.position.x += directionToTarget.x * speed;
        cell.position.z += directionToTarget.z * speed;

        cell.userData.velocity.multiplyScalar(0.95);
        cell.position.add(cell.userData.velocity);

        const radius = Math.sqrt(cell.userData.mass / Math.PI);
        cell.scale.set(radius, radius, radius);
        cell.position.y = radius;

        cell.position.x = Math.max(-50 + radius, Math.min(50 - radius, cell.position.x));
        cell.position.z = Math.max(-50 + radius, Math.min(50 - radius, cell.position.z));

        for (let i = foods.length - 1; i >= 0; i--) {
            const food = foods[i];
            if (cell.position.distanceTo(food.position) < radius) {
                cell.userData.mass += food.userData.mass;
                scene.remove(food);
                foods.splice(i, 1);
                if(foods.length < 150) spawnFood();
            }
        }

        totalMass += cell.userData.mass;
        centerOfMass.add(cell.position.clone().multiplyScalar(cell.userData.mass));

        if (cell.userData.mergeCooldown > 0) {
            cell.userData.mergeCooldown--;
        }
    }

    score = totalMass;
    scoreElement.innerText = `Score: ${Math.floor(score)}`;
    if (totalMass > 0) {
        centerOfMass.divideScalar(totalMass);
    }

    for (let i = 0; i < playerCells.length; i++) {
        for (let j = i + 1; j < playerCells.length; j++) {
            const cell1 = playerCells[i];
            const cell2 = playerCells[j];
            if (cell1.userData.mergeCooldown === 0 && cell2.userData.mergeCooldown === 0) {
                if (cell1.position.distanceTo(cell2.position) < cell1.scale.x) {
                    cell1.userData.mass += cell2.userData.mass;
                    scene.remove(cell2);
                    playerCells.splice(j, 1);
                    j--;
                }
            }
        }
    }

    updateBots();

    for (let i = playerCells.length - 1; i >= 0; i--) {
        const cell = playerCells[i];
        for (let j = bots.length - 1; j >= 0; j--) {
            const bot = bots[j];
            if (cell.position.distanceTo(bot.position) < cell.scale.x + bot.scale.x) {
                if (cell.userData.mass > bot.userData.mass * 1.1) {
                    cell.userData.mass += bot.userData.mass;
                    scene.remove(bot);
                    bots.splice(j, 1);
                    spawnBot();
                } else if (bot.userData.mass > cell.userData.mass * 1.1) {
                    scene.remove(cell);
                    playerCells.splice(i, 1);
                    break;
                }
            }
        }
    }

    if (playerCells.length === 0 && !isGameOver) {
        isGameOver = true;
    }

    updateLeaderboard();

    const totalRadius = Math.sqrt(score / Math.PI);
    const cameraDistance = 20 + totalRadius;
    camera.position.lerp(new THREE.Vector3(centerOfMass.x, centerOfMass.y + cameraDistance, centerOfMass.z + cameraDistance), 0.05);
    camera.lookAt(centerOfMass);

    renderer.render(scene, camera);
}

// Handle window resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

init();
