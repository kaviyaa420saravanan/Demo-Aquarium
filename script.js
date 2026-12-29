/**
 * Aquarium Keeper - 2D Browser Game
 * Pure HTML5 Canvas + CSS3 + Vanilla JavaScript (zero external dependencies).
 */

"use strict";

const clamp = (value, minimum, maximum) =>
  Math.max(minimum, Math.min(maximum, value));

const CONFIG = {
  CANVAS_WIDTH: 960,
  CANVAS_HEIGHT: 540,
  SAND_HEIGHT: 56,
  FISH_COST: 25,
  CLEAN_COST: 10,
  COIN_REWARD: 8,
  INITIAL_COINS: 50,
  INITIAL_FISH: 5,
  MAX_FOOD: 25,
  CLEANLINESS_DECAY_PER_SEC: 0.55,
  STORAGE_KEY: "aquarium_keeper_save_v1",
  LEVEL_TARGETS: { easy: 100, normal: 250, hard: 450 },
  MAX_WASTE_PARTICLES: 25,
};

const FISH_PALETTES = [
  { body: "#ff7b54", fin: "#ffb26b", stripe: "#fff3e2" },
  { body: "#4dabf7", fin: "#74c0fc", stripe: "#e7f5ff" },
  { body: "#ffd43b", fin: "#ffe066", stripe: "#fff9db" },
  { body: "#da77f2", fin: "#e599f7", stripe: "#f8f0fc" },
  { body: "#69db7c", fin: "#8ce99a", stripe: "#ebfbee" },
];

class SoundManager {
  constructor() {
    this.muted = false;
    this.audioCtx = null;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  initContext() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === "suspended") {
      this.audioCtx.resume();
    }
  }

  startMusic() {
    if (this.muted || this.musicTimer) return;
    const notes = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63];
    this.musicTimer = setInterval(() => {
      if (this.muted) return;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep++;
      this.playTone(freq, 0.35, "sine", 0.025);
    }, 650);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playTone(freq, duration, type = "sine", volume = 0.08) {
    if (this.muted) return;
    this.initContext();
    if (!this.audioCtx) return;

    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.audioCtx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  playDropFood() {
    this.playTone(520, 0.08, "sine", 0.06);
  }

  playEat() {
    this.playTone(680, 0.09, "triangle", 0.08);
  }

  playCoin() {
    this.playTone(880, 0.12, "sine", 0.08);
    setTimeout(() => this.playTone(1174, 0.14, "sine", 0.07), 70);
  }

  playClean() {
    this.playTone(420, 0.18, "sine", 0.07);
  }
}

class Bubble {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 2 + Math.random() * 4.5;
    this.speedY = 26 + Math.random() * 38;
    this.wobbleOffset = Math.random() * Math.PI * 2;
  }

  update(dt, time) {
    this.y -= this.speedY * dt;
    this.x += Math.sin(time * 3 + this.wobbleOffset) * 12 * dt;
  }

  draw(ctx) {
    ctx.save();
    ctx.strokeStyle = "rgba(220, 245, 255, 0.6)";
    ctx.fillStyle = "rgba(220, 245, 255, 0.16)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Small highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.beginPath();
    ctx.arc(this.x - this.radius * 0.3, this.y - this.radius * 0.3, this.radius * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class WasteParticle {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 2.5 + Math.random() * 2.5;
    this.speedY = 12 + Math.random() * 10;
  }

  update(dt, maxFloorY) {
    if (this.y < maxFloorY) {
      this.y = Math.min(maxFloorY, this.y + this.speedY * dt);
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = "rgba(101, 67, 33, 0.85)";
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class WaterParticle {
  constructor(width, height) {
    this.x = Math.random() * width;
    this.y = Math.random() * (height - CONFIG.SAND_HEIGHT);
    this.radius = 0.8 + Math.random() * 1.8;
    this.vx = (Math.random() - 0.5) * 10;
    this.vy = -4 - Math.random() * 8;
    this.alpha = 0.2 + Math.random() * 0.35;
  }

  update(dt, width, height) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y < 10) {
      this.y = height - CONFIG.SAND_HEIGHT - 10;
      this.x = Math.random() * width;
    }
    if (this.x < 0) this.x = width;
    if (this.x > width) this.x = 0;
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = `rgba(186, 230, 253, ${this.alpha})`;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class FoodPellet {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 4;
    this.speedY = 38;
    this.eaten = false;
  }

  update(dt, maxFloorY) {
    if (this.y < maxFloorY) {
      this.y = Math.min(maxFloorY, this.y + this.speedY * dt);
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = "#f59f00";
    ctx.strokeStyle = "#fff3bf";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

class Fish {
  constructor(x, y, palette) {
    this.x = x;
    this.y = y;
    this.palette = palette;
    this.size = 18 + Math.random() * 8;
    this.speed = 65 + Math.random() * 35;
    this.vx = (Math.random() < 0.5 ? -1 : 1) * this.speed;
    this.vy = (Math.random() - 0.5) * 24;
    this.hunger = 0; // 0 = full, 100 = very hungry
    this.coinTimer = 8 + Math.random() * 6;
    this.tailPhase = Math.random() * Math.PI * 2;
  }

  update(dt, bounds, foodList, onEat, onDropCoin) {
    this.tailPhase += dt * 8;
    this.hunger = Math.min(100, this.hunger + dt * 2.2);

    // Seek nearest food if hungry
    let targetFood = null;
    if (this.hunger > 15 && foodList.length > 0) {
      let bestDist = Infinity;
      for (const pellet of foodList) {
        if (pellet.eaten) continue;
        const dx = pellet.x - this.x;
        const dy = pellet.y - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist < bestDist) {
          bestDist = dist;
          targetFood = pellet;
        }
      }
    }

    if (targetFood) {
      const dx = targetFood.x - this.x;
      const dy = targetFood.y - this.y;
      const dist = Math.hypot(dx, dy) || 1;
      const chaseSpeed = this.speed * 1.45;
      this.vx = (dx / dist) * chaseSpeed;
      this.vy = (dy / dist) * chaseSpeed;

      if (dist < this.size + targetFood.radius) {
        targetFood.eaten = true;
        this.hunger = Math.max(0, this.hunger - 45);
        onEat();
      }
    } else {
      // Gentle wandering
      if (Math.random() < dt * 0.6) {
        this.vy += (Math.random() - 0.5) * 30;
      }
      this.vy = clamp(this.vy, -35, 35);
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Keep inside tank bounds
    const marginX = this.size + 8;
    const minY = 28;
    const maxY = bounds.height - CONFIG.SAND_HEIGHT - this.size;

    if (this.x < marginX) {
      this.x = marginX;
      this.vx = Math.abs(this.vx);
    } else if (this.x > bounds.width - marginX) {
      this.x = bounds.width - marginX;
      this.vx = -Math.abs(this.vx);
    }

    if (this.y < minY) {
      this.y = minY;
      this.vy = Math.abs(this.vy);
    } else if (this.y > maxY) {
      this.y = maxY;
      this.vy = -Math.abs(this.vy);
    }

    // Happy fish periodically drop coins
    if (this.hunger < 70) {
      this.coinTimer -= dt;
      if (this.coinTimer <= 0) {
        this.coinTimer = 9 + Math.random() * 6;
        onDropCoin(this.x, this.y);
      }
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const facingLeft = this.vx < 0;
    if (facingLeft) {
      ctx.scale(-1, 1);
    }

    const tailWag = Math.sin(this.tailPhase) * 4;

    // Tail fin
    ctx.fillStyle = this.palette.fin;
    ctx.beginPath();
    ctx.moveTo(-this.size * 0.75, 0);
    ctx.lineTo(-this.size * 1.45, -this.size * 0.48 + tailWag);
    ctx.lineTo(-this.size * 1.45, this.size * 0.48 + tailWag);
    ctx.closePath();
    ctx.fill();

    // Dorsal fin
    ctx.fillStyle = this.palette.fin;
    ctx.beginPath();
    ctx.moveTo(-this.size * 0.2, -this.size * 0.55);
    ctx.quadraticCurveTo(0, -this.size * 0.98, this.size * 0.3, -this.size * 0.52);
    ctx.closePath();
    ctx.fill();

    // Body
    ctx.fillStyle = this.palette.body;
    ctx.beginPath();
    ctx.ellipse(0, 0, this.size, this.size * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stripe
    ctx.fillStyle = this.palette.stripe;
    ctx.beginPath();
    ctx.ellipse(-this.size * 0.15, 0, this.size * 0.18, this.size * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eye
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(this.size * 0.48, -this.size * 0.14, this.size * 0.16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#111111";
    ctx.beginPath();
    ctx.arc(this.size * 0.52, -this.size * 0.14, this.size * 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

class AquariumGame {
  constructor() {
    this.canvas = document.getElementById("aquarium-canvas");
    this.ctx = this.canvas.getContext("2d");

    this.coinsEl = document.getElementById("coins-value");
    this.fishCountEl = document.getElementById("fish-count-value");
    this.cleanlinessEl = document.getElementById("cleanliness-value");
    this.levelEl = document.getElementById("level-value");
    this.scoreEl = document.getElementById("score-value");
    this.timerEl = document.getElementById("timer-value");
    this.healthEl = document.getElementById("health-value");
    this.foodEl = document.getElementById("food-value");
    this.barHealth = document.getElementById("bar-health");
    this.barCleanliness = document.getElementById("bar-cleanliness");
    this.barFood = document.getElementById("bar-food");

    this.btnFeed = document.getElementById("btn-feed");
    this.btnClean = document.getElementById("btn-clean");
    this.btnBuyFish = document.getElementById("btn-buy-fish");
    this.btnMute = document.getElementById("btn-mute");
    this.btnMenuSound = document.getElementById("btn-menu-sound");
    this.btnInstructions = document.getElementById("btn-instructions");
    this.instructionsPanel = document.getElementById("instructions-panel");
    this.levelButtons = document.querySelectorAll(".level-btn");
    this.btnPause = document.getElementById("btn-pause");
    this.btnResume = document.getElementById("btn-resume");
    this.btnStartGame = document.getElementById("btn-start-game");
    this.btnQuitToMenu = document.getElementById("btn-quit-to-menu");
    this.btnRestart = document.getElementById("btn-restart");
    this.btnGameoverMenu = document.getElementById("btn-gameover-menu");

    this.screenStart = document.getElementById("screen-start");
    this.screenGame = document.getElementById("screen-game");
    this.pauseOverlay = document.getElementById("screen-pause");
    this.gameoverOverlay = document.getElementById("screen-gameover");
    this.levelCompleteOverlay = document.getElementById("screen-level-complete");
    this.victoryOverlay = document.getElementById("screen-victory");
    this.btnNextLevel = document.getElementById("btn-next-level");
    this.btnLevelCompleteMenu = document.getElementById("btn-levelcomplete-menu");
    this.btnVictoryReplay = document.getElementById("btn-victory-replay");
    this.btnVictoryMenu = document.getElementById("btn-victory-menu");
    this.tutorialBanner = document.getElementById("tutorial-banner");
    this.tutorialText = document.getElementById("tutorial-text");
    this.btnTutorialSkip = document.getElementById("btn-tutorial-skip");

    this.tutorialStep = 0;
    this.unlockedLevel = 1; // 1 = easy, 2 = normal, 3 = hard

    this.sound = new SoundManager();

    this.level = "easy";
    this.decayRate = CONFIG.CLEANLINESS_DECAY_PER_SEC;
    this.coins = CONFIG.INITIAL_COINS;
    this.score = 0;
    this.fishHealth = 100;
    this.foodSupply = 100;
    this.cleanliness = 100;
    this.feederX = this.canvas.width / 2;
    this.feederPulse = 0;
    this.paused = true;
    this.gameOver = false;
    this.elapsedTime = 0;
    this.lastTimestamp = 0;

    this.fish = [];
    this.food = [];
    this.waste = [];
    this.bubbles = [];
    this.particles = Array.from(
      { length: 28 },
      () => new WaterParticle(this.canvas.width, this.canvas.height)
    );

    this.loadState();
    this.updateLevelButtons();
    if (this.fish.length === 0) {
      for (let i = 0; i < CONFIG.INITIAL_FISH; i++) {
        this.spawnFish();
      }
    }

    this.bindEvents();
    this.updateHUD();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  bindEvents() {
    this.canvas.addEventListener("click", (e) => {
      if (this.paused) return;
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;
      this.dropFood(x, y);
    });

    this.btnFeed.addEventListener("click", () => {
      if (this.paused) return;
      const x = 100 + Math.random() * (this.canvas.width - 200);
      this.dropFood(x, 40);
    });

    this.btnClean.addEventListener("click", () => this.cleanTank());
    this.btnBuyFish.addEventListener("click", () => this.buyFish());

    const toggleSound = () => {
      this.sound.muted = !this.sound.muted;
      if (this.sound.muted) {
        this.sound.stopMusic();
      } else if (!this.screenGame.classList.contains("hidden")) {
        this.sound.startMusic();
      }
      const label = this.sound.muted ? "Sound: Off" : "Sound: On";
      this.btnMute.textContent = label;
      this.btnMute.setAttribute("aria-pressed", String(this.sound.muted));
      this.btnMenuSound.textContent = label;
      this.btnMenuSound.setAttribute("aria-pressed", String(this.sound.muted));
    };

    window.addEventListener("keydown", (e) => {
      if (this.screenGame.classList.contains("hidden")) return;
      const key = e.key.toLowerCase();
      if (key === "f" || e.code === "Space") {
        e.preventDefault();
        if (!this.paused) {
          const x = 100 + Math.random() * (this.canvas.width - 200);
          this.dropFood(x, 40);
        }
      } else if (key === "c") {
        this.cleanTank();
      } else if (key === "b") {
        this.buyFish();
      } else if (key === "p" || key === "escape") {
        togglePause();
      } else if (key === "m") {
        toggleSound();
      }
    });

    this.btnMute.addEventListener("click", toggleSound);
    this.btnMenuSound.addEventListener("click", toggleSound);

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && !this.paused && !this.gameOver) {
        this.paused = true;
        this.pauseOverlay.classList.remove("hidden");
        this.btnPause.setAttribute("aria-pressed", "true");
        this.btnPause.textContent = "Resume";
      }
    });

    this.btnInstructions.addEventListener("click", () => {
      this.instructionsPanel.classList.toggle("hidden");
      this.btnInstructions.setAttribute(
        "aria-expanded",
        String(!this.instructionsPanel.classList.contains("hidden"))
      );
    });

    const decayByLevel = { easy: 0.4, normal: 0.75, hard: 1.25 };
    this.levelButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        this.levelButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.level = btn.dataset.level || "easy";
        this.decayRate = decayByLevel[this.level] ?? CONFIG.CLEANLINESS_DECAY_PER_SEC;
      });
    });

    const showStartScreen = () => {
      this.paused = true;
      this.screenStart.classList.remove("hidden");
      this.screenGame.classList.add("hidden");
      this.pauseOverlay.classList.add("hidden");
      this.gameoverOverlay.classList.add("hidden");
      this.levelCompleteOverlay.classList.add("hidden");
      this.victoryOverlay.classList.add("hidden");
      this.updateLevelButtons();
    };

    const startGame = () => {
      this.paused = false;
      this.gameOver = false;
      const targetInitialFish = this.level === "normal" ? 5 : this.level === "hard" ? 7 : CONFIG.INITIAL_FISH;
      while (this.fish.length < targetInitialFish) {
        this.spawnFish();
      }
      this.screenStart.classList.add("hidden");
      this.screenGame.classList.remove("hidden");
      this.pauseOverlay.classList.add("hidden");
      this.gameoverOverlay.classList.add("hidden");
      this.levelCompleteOverlay.classList.add("hidden");
      this.victoryOverlay.classList.add("hidden");
      this.btnPause.setAttribute("aria-pressed", "false");
      this.btnPause.textContent = "Pause";
      this.sound.startMusic();
      if (this.level === "easy" && this.tutorialStep < 3) {
        this.tutorialBanner.classList.remove("hidden");
      } else {
        this.tutorialBanner.classList.add("hidden");
      }
    };

    const resetGame = () => {
      this.coins = CONFIG.INITIAL_COINS;
      this.score = 0;
      this.elapsedTime = 0;
      this.lastTimestamp = 0;
      this.tutorialStep = 0;
      this.fishHealth = 100;
      this.foodSupply = 100;
      this.cleanliness = 100;
      this.fish = [];
      this.food = [];
      this.waste = [];
      this.bubbles = [];
      for (let i = 0; i < CONFIG.INITIAL_FISH; i++) {
        this.spawnFish();
      }
      this.saveState();
      this.updateHUD();
      startGame();
    };

    const togglePause = () => {
      if (this.gameOver) return;
      this.paused = !this.paused;
      this.pauseOverlay.classList.toggle("hidden", !this.paused);
      this.btnPause.setAttribute("aria-pressed", String(this.paused));
      this.btnPause.textContent = this.paused ? "Resume" : "Pause";
    };

    this.btnStartGame.addEventListener("click", startGame);
    this.btnPause.addEventListener("click", togglePause);
    this.btnResume.addEventListener("click", togglePause);
    this.btnQuitToMenu.addEventListener("click", showStartScreen);
    this.btnRestart.addEventListener("click", resetGame);
    this.btnGameoverMenu.addEventListener("click", showStartScreen);
    this.btnNextLevel.addEventListener("click", () => {
      const next = this.level === "easy" ? "normal" : "hard";
      this.level = next;
      this.decayRate = decayByLevel[next] ?? CONFIG.CLEANLINESS_DECAY_PER_SEC;
      resetGame();
    });
    this.btnLevelCompleteMenu.addEventListener("click", showStartScreen);
    this.btnVictoryReplay.addEventListener("click", resetGame);
    this.btnVictoryMenu.addEventListener("click", showStartScreen);
    this.btnTutorialSkip.addEventListener("click", () => {
      this.tutorialStep = 3;
      this.tutorialBanner.classList.add("hidden");
    });
  }

  spawnFish() {
    const palette = FISH_PALETTES[this.fish.length % FISH_PALETTES.length];
    const x = 80 + Math.random() * (this.canvas.width - 160);
    const y = 80 + Math.random() * (this.canvas.height - CONFIG.SAND_HEIGHT - 140);
    this.fish.push(new Fish(x, y, palette));
  }

  dropFood(x, y) {
    if (this.food.length >= CONFIG.MAX_FOOD || this.foodSupply <= 0) return;
    this.feederX = x;
    this.feederPulse = 1;
    this.foodSupply = Math.max(0, this.foodSupply - 4);
    this.food.push(new FoodPellet(x, Math.max(36, y)));
    this.sound.playDropFood();
    if (this.level === "easy" && this.tutorialStep === 0) {
      this.tutorialStep = 1;
      this.tutorialText.textContent =
        "Step 2/3: Waste & uneaten food lower water quality. Press 'Clean Tank' when needed!";
    }
  }

  cleanTank() {
    if (this.paused || this.coins < CONFIG.CLEAN_COST || (this.cleanliness >= 99 && this.waste.length === 0)) return;
    this.coins -= CONFIG.CLEAN_COST;
    this.cleanliness = 100;
    this.waste = [];
    this.sound.playClean();
    if (this.level === "easy" && this.tutorialStep === 1) {
      this.tutorialStep = 2;
      this.tutorialText.textContent =
        "Step 3/3: Great! Keep Cleanliness & Fish Health above 35% to earn coins.";
    }
    this.updateHUD();
    this.saveState();
  }

  buyFish() {
    if (this.paused || this.coins < CONFIG.FISH_COST) return;
    this.coins -= CONFIG.FISH_COST;
    this.spawnFish();
    this.sound.playCoin();
    this.updateHUD();
    this.saveState();
  }

  updateHUD() {
    this.coinsEl.textContent = Math.floor(this.coins);
    this.fishCountEl.textContent = this.fish.length;
    this.levelEl.textContent = this.level.charAt(0).toUpperCase() + this.level.slice(1);
    this.scoreEl.textContent = Math.floor(this.score);

    const mins = String(Math.floor(this.elapsedTime / 60)).padStart(2, "0");
    const secs = String(Math.floor(this.elapsedTime % 60)).padStart(2, "0");
    this.timerEl.textContent = `${mins}:${secs}`;

    const healthPct = Math.round(this.fishHealth);
    const cleanPct = Math.round(this.cleanliness);
    const foodPct = Math.round(this.foodSupply);

    this.healthEl.textContent = `${healthPct}%`;
    this.cleanlinessEl.textContent = `${cleanPct}%`;
    this.foodEl.textContent = `${foodPct}%`;

    this.barHealth.style.width = `${healthPct}%`;
    this.barCleanliness.style.width = `${cleanPct}%`;
    this.barFood.style.width = `${foodPct}%`;

    this.btnClean.disabled = this.coins < CONFIG.CLEAN_COST || this.cleanliness >= 99;
    this.btnBuyFish.disabled = this.coins < CONFIG.FISH_COST;
  }

  updateLevelButtons() {
    const labels = {
      easy: "Level 1: Easy",
      normal: this.unlockedLevel >= 2 ? "Level 2: Normal" : "Level 2: Normal 🔒",
      hard: this.unlockedLevel >= 3 ? "Level 3: Hard" : "Level 3: Hard 🔒",
    };
    const req = { easy: 1, normal: 2, hard: 3 };
    this.levelButtons.forEach((btn) => {
      const lvl = btn.dataset.level;
      btn.disabled = this.unlockedLevel < req[lvl];
      btn.textContent = labels[lvl];
      btn.classList.toggle("active", lvl === this.level);
    });
  }

  saveState() {
    try {
      const data = {
        coins: Math.floor(this.coins),
        cleanliness: Math.round(this.cleanliness),
        fishCount: this.fish.length,
        unlockedLevel: this.unlockedLevel,
      };
      localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  loadState() {
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data.coins === "number") this.coins = data.coins;
      if (typeof data.cleanliness === "number") this.cleanliness = data.cleanliness;
      if (typeof data.unlockedLevel === "number") this.unlockedLevel = Math.max(1, data.unlockedLevel);
      if (typeof data.fishCount === "number" && data.fishCount > 0) {
        for (let i = 0; i < data.fishCount; i++) {
          this.spawnFish();
        }
      }
    } catch {
      // Ignore corrupt save data
    }
  }

  update(dt) {
    this.elapsedTime += dt;

    // Gradual tank cleanliness decay + overfeeding & waste water-quality penalties
    const overfeedPenalty = this.food.length > 8 ? (this.food.length - 8) * 0.45 : 0;
    const wastePenalty = this.waste.length * 0.12;
    this.cleanliness = Math.max(
      0,
      this.cleanliness - (this.decayRate + overfeedPenalty + wastePenalty) * dt
    );

    // Periodically spawn waste from fish + extra random waste in Level 2 (normal) & Level 3 (hard)
    const randomWasteChance = this.level === "normal" ? 0.65 : this.level === "hard" ? 1.0 : 0.15;
    if (this.fish.length > 0 && Math.random() < dt * 0.25 * this.fish.length && this.waste.length < CONFIG.MAX_WASTE_PARTICLES) {
      const f = this.fish[Math.floor(Math.random() * this.fish.length)];
      this.waste.push(new WasteParticle(f.x, f.y + 8));
    }
    if (Math.random() < dt * randomWasteChance && this.waste.length < CONFIG.MAX_WASTE_PARTICLES) {
      const rx = 40 + Math.random() * (this.canvas.width - 80);
      const ry = 60 + Math.random() * (this.canvas.height - CONFIG.SAND_HEIGHT - 100);
      this.waste.push(new WasteParticle(rx, ry));
    }

    // Regenerate food supply slowly & update fish health
    this.foodSupply = Math.min(100, this.foodSupply + dt * 2.5);
    if (this.feederPulse > 0) {
      this.feederPulse = Math.max(0, this.feederPulse - dt * 3);
    }

    const avgHunger =
      this.fish.reduce((sum, f) => sum + f.hunger, 0) / Math.max(1, this.fish.length);
    if (this.cleanliness < 35 || avgHunger > 80 || overfeedPenalty > 0) {
      this.fishHealth = Math.max(0, this.fishHealth - dt * 2.2);
    } else {
      this.fishHealth = Math.min(100, this.fishHealth + dt * 1.2);
    }

    if ((this.cleanliness <= 0 || this.fishHealth <= 0) && !this.gameOver) {
      this.gameOver = true;
      this.paused = true;
      this.gameoverOverlay.classList.remove("hidden");
      this.updateHUD();
      return;
    }

    // Check level completion / victory targets
    const targetScore = CONFIG.LEVEL_TARGETS[this.level] ?? CONFIG.LEVEL_TARGETS.easy;
    if (this.score >= targetScore && !this.gameOver) {
      this.gameOver = true;
      this.paused = true;
      if (this.level === "easy") {
        this.unlockedLevel = Math.max(this.unlockedLevel, 2);
        this.saveState();
        this.levelCompleteOverlay.classList.remove("hidden");
      } else if (this.level === "normal") {
        this.unlockedLevel = Math.max(this.unlockedLevel, 3);
        this.saveState();
        this.levelCompleteOverlay.classList.remove("hidden");
      } else {
        this.victoryOverlay.classList.remove("hidden");
      }
      this.updateHUD();
      return;
    }

    // Spawn ambient bubbles
    if (Math.random() < dt * 2.5) {
      const bx = 30 + Math.random() * (this.canvas.width - 60);
      this.bubbles.push(new Bubble(bx, this.canvas.height - CONFIG.SAND_HEIGHT));
    }

    for (const bubble of this.bubbles) {
      bubble.update(dt, this.elapsedTime);
    }
    this.bubbles = this.bubbles.filter((b) => b.y > -10);

    for (const particle of this.particles) {
      particle.update(dt, this.canvas.width, this.canvas.height);
    }

    const floorY = this.canvas.height - CONFIG.SAND_HEIGHT - 6;
    for (const pellet of this.food) {
      pellet.update(dt, floorY);
    }
    for (const w of this.waste) {
      w.update(dt, floorY);
    }

    const bounds = { width: this.canvas.width, height: this.canvas.height };
    for (const fish of this.fish) {
      fish.update(
        dt,
        bounds,
        this.food,
        () => {
          this.sound.playEat();
          this.score += 10;
        },
        () => {
          this.coins += CONFIG.COIN_REWARD;
          this.score += 15;
          this.sound.playCoin();
          this.saveState();
        }
      );
    }

    this.food = this.food.filter((p) => !p.eaten);
    this.updateHUD();
  }

  drawBackground(ctx) {
    const { width, height } = this.canvas;
    const sandTop = height - CONFIG.SAND_HEIGHT;

    // Water gradient
    const waterGrad = ctx.createLinearGradient(0, 0, 0, height);
    waterGrad.addColorStop(0, "#189ad3");
    waterGrad.addColorStop(0.55, "#0d5c8a");
    waterGrad.addColorStop(1, "#062c49");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle underwater sunbeams
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const beamX = 110 + i * 230 + Math.sin(this.elapsedTime * 0.4 + i) * 18;
      const beamGrad = ctx.createLinearGradient(beamX, 0, beamX + 60, sandTop);
      beamGrad.addColorStop(0, "rgba(186, 230, 253, 0.16)");
      beamGrad.addColorStop(1, "rgba(186, 230, 253, 0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(beamX, 0);
      ctx.lineTo(beamX + 90, 0);
      ctx.lineTo(beamX + 170, sandTop);
      ctx.lineTo(beamX - 20, sandTop);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Algae tint based on cleanliness
    const dirtiness = (100 - this.cleanliness) / 100;
    if (dirtiness > 0.05) {
      ctx.fillStyle = `rgba(60, 120, 45, ${dirtiness * 0.38})`;
      ctx.fillRect(0, 0, width, height);
    }

    // Sand floor with gentle dune curve
    const sandGrad = ctx.createLinearGradient(0, sandTop - 10, 0, height);
    sandGrad.addColorStop(0, "#e9c46a");
    sandGrad.addColorStop(1, "#c99e48");
    ctx.fillStyle = sandGrad;
    ctx.beginPath();
    ctx.moveTo(0, sandTop);
    for (let x = 0; x <= width; x += 40) {
      ctx.lineTo(x, sandTop + Math.sin(x * 0.015) * 6);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Decorative stones / pebbles
    const stones = [
      { x: 140, y: sandTop + 14, rx: 22, ry: 11, color: "#6c757d" },
      { x: 170, y: sandTop + 18, rx: 14, ry: 8, color: "#868e96" },
      { x: 460, y: sandTop + 16, rx: 26, ry: 12, color: "#5c677d" },
      { x: 760, y: sandTop + 14, rx: 20, ry: 10, color: "#6c757d" },
      { x: 790, y: sandTop + 18, rx: 13, ry: 7, color: "#adb5bd" },
    ];
    for (const s of stones) {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sunken treasure chest decoration
    const chestX = 430;
    const chestY = sandTop - 22;
    ctx.fillStyle = "#7f4f24";
    ctx.fillRect(chestX, chestY, 54, 28);
    ctx.fillStyle = "#936639";
    ctx.beginPath();
    ctx.arc(chestX + 27, chestY, 27, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#ffd43b";
    ctx.fillRect(chestX + 23, chestY - 2, 8, 12);

    // Colorful branching coral
    const drawCoral = (cx, cy, color) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy - 34);
      ctx.moveTo(cx, cy - 16);
      ctx.lineTo(cx - 16, cy - 34);
      ctx.moveTo(cx, cy - 22);
      ctx.lineTo(cx + 16, cy - 40);
      ctx.stroke();
      ctx.restore();
    };
    drawCoral(260, sandTop + 4, "#ff6b6b");
    drawCoral(680, sandTop + 4, "#f06595");

    // Swaying sea plants
    const plantPositions = [75, 195, 340, 580, 845, 905];
    for (let i = 0; i < plantPositions.length; i++) {
      const px = plantPositions[i];
      const sway = Math.sin(this.elapsedTime * 1.6 + i) * 10;
      const plantHeight = 75 + (i % 3) * 22;

      ctx.fillStyle = i % 2 === 0 ? "#20c997" : "#2b8a3e";
      ctx.beginPath();
      ctx.moveTo(px - 8, sandTop + 4);
      ctx.quadraticCurveTo(px - 16 + sway * 0.5, sandTop - plantHeight * 0.5, px + sway, sandTop - plantHeight);
      ctx.quadraticCurveTo(px + 14 + sway * 0.5, sandTop - plantHeight * 0.5, px + 8, sandTop + 4);
      ctx.closePath();
      ctx.fill();
    }
  }

  render() {
    this.drawBackground(this.ctx);

    for (const particle of this.particles) {
      particle.draw(this.ctx);
    }
    for (const bubble of this.bubbles) {
      bubble.draw(this.ctx);
    }
    for (const w of this.waste) {
      w.draw(this.ctx);
    }
    for (const pellet of this.food) {
      pellet.draw(this.ctx);
    }
    for (const fish of this.fish) {
      fish.draw(this.ctx);
    }

    // Subtle water surface wave shimmer
    this.ctx.save();
    this.ctx.strokeStyle = "rgba(186, 230, 253, 0.25)";
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    for (let x = 0; x <= this.canvas.width; x += 24) {
      const y = 12 + Math.sin(x * 0.03 + this.elapsedTime * 2.5) * 3;
      if (x === 0) this.ctx.moveTo(x, y);
      else this.ctx.lineTo(x, y);
    }
    // Feeding machine at top of tank
    this.ctx.save();
    const machineY = 4 + this.feederPulse * 4;
    this.ctx.fillStyle = "#1e4b75";
    this.ctx.strokeStyle = "#7dd3fc";
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.roundRect(this.feederX - 24, machineY, 48, 20, 6);
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.fillStyle = this.feederPulse > 0 ? "#ffd43b" : "#22d3ee";
    this.ctx.beginPath();
    this.ctx.arc(this.feederX, machineY + 10, 4, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();
  }

  loop(timestamp) {
    if (!this.lastTimestamp) {
      this.lastTimestamp = timestamp;
    }
    const dt = Math.min(0.05, (timestamp - this.lastTimestamp) / 1000);
    this.lastTimestamp = timestamp;

    if (!this.paused) {
      this.update(dt);
    }
    this.render();

    requestAnimationFrame((ts) => this.loop(ts));
  }
}

window.addEventListener("DOMContentLoaded", () => {
  new AquariumGame();
});
