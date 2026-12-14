(() => {
  // @ts-ignore
  const vscode = acquireVsCodeApi();

  const canvas = document.getElementById('cabin-canvas');
  const hudWeather = document.getElementById('hud-weather');
  const hudTree = document.getElementById('hud-tree');
  const hudCountdown = document.getElementById('hud-countdown');
  if (!(canvas instanceof HTMLCanvasElement)) {
    return;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  const MAX_FPS = 30;
  const FRAME_INTERVAL = 1000 / MAX_FPS;
  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  const state = {
    active: true,
    weather: 'snow',
    weatherLabel: 'Steady Snow',
    reduceMotion: false,
    bulbs: 0,
    maxBulbs: 24,
    snowPile: 0.15,
    countdownText: '',
    visible: true,
  };

  let width = 300;
  let height = 360;
  let rafId = 0;
  let lastFrameTime = 0;
  let lastSavedPile = state.snowPile;
  let lastPileSaveTime = 0;

  // Moment timers (in ms timestamp)
  const moments = {
    auroraUntil: 0,
    auroraStart: 0,
    sleighUntil: 0,
    sleighStart: 0,
    hatUntil: 0,
    hatStart: 0,
    barkUntil: 0,
    barkStart: 0,
    barkText: 'Woof!',
    shootingStarStart: 0,
    shootingStarUntil: 0,
    nextShootingStarAt: performance.now() + 25000 + Math.random() * 40000,
  };

  // Snow dog & 2+ minute looping flight story (135 seconds)
  const STORY_DURATION_MS = 135000;
  let storyElapsedMs = 0;

  const dog = {
    xRatio: 0.48,
    dir: 1,
    speed: 0.085,
  };

  function drawHero(hx, hy, dir, now, capeWave) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(dir, 1);

    // Subtle flight aura
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 30);
    aura.addColorStop(0, 'rgba(125, 211, 252, 0.25)');
    aura.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();

    // Flowing crimson cape with realistic wave
    const capeGrad = ctx.createLinearGradient(-30, -6, 2, 10);
    capeGrad.addColorStop(0, '#7f1d1d');
    capeGrad.addColorStop(0.55, '#b91c1c');
    capeGrad.addColorStop(1, '#dc2626');
    ctx.fillStyle = capeGrad;
    ctx.beginPath();
    ctx.moveTo(5, -6);
    ctx.quadraticCurveTo(-14, -12 + capeWave * 4.5, -31, -3 + capeWave * 7.5);
    ctx.quadraticCurveTo(-24, 5 + capeWave * 5, -27, 10 + capeWave * 6.5);
    ctx.quadraticCurveTo(-10, 4 + capeWave * 3, 2, 1.5);
    ctx.closePath();
    ctx.fill();

    // Muscular legs & crimson boots
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.moveTo(-4, 2);
    ctx.lineTo(-19, 6.5);
    ctx.lineTo(-20, 10);
    ctx.lineTo(-3, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(-23, 6, 6, 4.2);

    // Broad-shouldered athletic torso (deep royal blue suit)
    const suitGrad = ctx.createLinearGradient(-4, -7, 12, 5);
    suitGrad.addColorStop(0, '#1d4ed8');
    suitGrad.addColorStop(1, '#172554');
    ctx.fillStyle = suitGrad;
    ctx.beginPath();
    ctx.ellipse(3.5, -1, 10.5, 5.2, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Belt
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-3, -2.5, 3, 6.5);

    // Outstretched muscular arm + fist
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(9, -3.5);
    ctx.lineTo(21, -6.5);
    ctx.stroke();
    ctx.fillStyle = '#ecc5a8';
    ctx.beginPath();
    ctx.arc(22.2, -6.7, 2.0, 0, Math.PI * 2);
    ctx.fill();

    // Strong neck & square-jawed head
    ctx.fillStyle = '#ecc5a8';
    ctx.fillRect(10.5, -5.5, 3.5, 3);
    ctx.beginPath();
    ctx.roundRect(9.5, -11, 7.6, 7.2, [3.2, 3.2, 2.2, 1.5]);
    ctx.fill();

    // Subtle brow & jaw shadow for realistic facial structure
    ctx.fillStyle = 'rgba(120, 72, 48, 0.35)';
    ctx.fillRect(14.2, -8.5, 2.5, 1);

    // Thick dark hair with classic forehead curl
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(12.6, -9.8, 4.1, Math.PI * 0.85, Math.PI * 2.05);
    ctx.lineTo(16.8, -10.8);
    ctx.quadraticCurveTo(16.2, -8.8, 14.5, -9.4);
    ctx.closePath();
    ctx.fill();

    // Original chest crest (gold diamond/starlight)
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(7.5, -4.0);
    ctx.lineTo(9.5, -2.2);
    ctx.lineTo(7.5, -0.4);
    ctx.lineTo(5.5, -2.2);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawStardust(sx, sy, now) {
    for (let i = 0; i < 4; i++) {
      const ox = -i * 7 + Math.sin(now * 0.01 + i) * 2;
      const oy = Math.cos(now * 0.012 + i) * 3;
      const alpha = 0.55 - i * 0.12;
      ctx.fillStyle = `rgba(253, 224, 71, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx + ox, sy + oy, 1.8 - i * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Pre-seeded stars
  const stars = Array.from({ length: 42 }, (_, i) => ({
    x: ((i * 73 + 19) % 100) / 100,
    y: ((i * 41 + 7) % 52) / 100,
    r: 0.6 + ((i * 13) % 10) * 0.12,
    phase: i * 0.9,
  }));

  // Parallax snowflakes pool (max 90 for gust)
  const flakes = Array.from({ length: 90 }, (_, i) => {
    const layer = i % 3; // 0: far, 1: mid, 2: near
    return {
      x: Math.random(),
      y: Math.random(),
      layer,
      r: layer === 0 ? 1.0 : layer === 1 ? 1.7 : 2.5,
      speed: layer === 0 ? 0.045 : layer === 1 ? 0.08 : 0.13,
      alpha: layer === 0 ? 0.32 : layer === 1 ? 0.55 : 0.78,
      phase: Math.random() * Math.PI * 2,
    };
  });

  // Chimney smoke puffs
  const smokePuffs = Array.from({ length: 7 }, (_, i) => ({
    age: i / 7,
  }));

  // Living tree bulb layout (24 positions in normalized tree coords)
  const bulbColors = ['#ff6b6b', '#ffd166', '#6ee7b7', '#7dd3fc', '#f9a8d4'];
  const bulbLayout = [];
  const rows = [
    { y: 0.22, count: 2, span: 0.14 },
    { y: 0.36, count: 3, span: 0.28 },
    { y: 0.51, count: 4, span: 0.44 },
    { y: 0.66, count: 6, span: 0.62 },
    { y: 0.81, count: 9, span: 0.80 },
  ];
  for (const row of rows) {
    for (let i = 0; i < row.count; i++) {
      const t = row.count === 1 ? 0.5 : i / (row.count - 1);
      const xOffset = (t - 0.5) * row.span;
      bulbLayout.push({
        xOffset,
        yRatio: row.y,
        color: bulbColors[(bulbLayout.length) % bulbColors.length],
      });
    }
  }

  function isMotionDisabled() {
    return state.reduceMotion || reduceMotionQuery.matches || !state.active;
  }

  function canAnimate() {
    return state.visible && !document.hidden && !isMotionDisabled();
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawFrame(performance.now(), 0);
  }

  function updateHud() {
    if (hudWeather) {
      hudWeather.textContent = state.active ? state.weatherLabel : 'Paused';
    }
    if (hudTree) {
      const star = state.bulbs >= state.maxBulbs ? ' ★' : '';
      hudTree.textContent = `${state.bulbs} / ${state.maxBulbs} bulbs${star}`;
    }
    if (hudCountdown) {
      hudCountdown.textContent = state.countdownText;
    }
  }

  function getTargetFlakeCount() {
    if (!state.active) {
      return 0;
    }
    switch (state.weather) {
      case 'clear':
        return 0;
      case 'flurry':
        return 20;
      case 'snow':
        return 45;
      case 'gust':
        return 85;
      default:
        return 30;
    }
  }

  function drawSky(now) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.78);
    skyGrad.addColorStop(0, '#060b16');
    skyGrad.addColorStop(0.55, '#0f1b33');
    skyGrad.addColorStop(1, '#1a2b4c');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Stars
    for (const s of stars) {
      const twinkle = isMotionDisabled()
        ? 0.65
        : 0.4 + 0.4 * Math.sin(now * 0.0018 + s.phase);
      ctx.fillStyle = `rgba(225, 238, 255, ${twinkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Moon
    const moonX = width * 0.78;
    const moonY = height * 0.16;
    const moonR = Math.max(14, Math.min(24, width * 0.07));
    const glow = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 3.2);
    glow.addColorStop(0, 'rgba(255, 248, 220, 0.35)');
    glow.addColorStop(1, 'rgba(255, 248, 220, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef6d8';
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle moon craters
    ctx.fillStyle = 'rgba(210, 198, 165, 0.35)';
    ctx.beginPath();
    ctx.arc(moonX - moonR * 0.25, moonY - moonR * 0.15, moonR * 0.2, 0, Math.PI * 2);
    ctx.arc(moonX + moonR * 0.3, moonY + moonR * 0.2, moonR * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawAurora(now) {
    if (now >= moments.auroraUntil) {
      return;
    }
    const duration = moments.auroraUntil - moments.auroraStart;
    const progress = (now - moments.auroraStart) / duration;
    const fade = Math.sin(progress * Math.PI);

    ctx.save();
    for (let band = 0; band < 3; band++) {
      const grad = ctx.createLinearGradient(0, height * 0.06, 0, height * 0.38);
      grad.addColorStop(0, `rgba(74, 222, 128, ${0.02 * fade})`);
      grad.addColorStop(0.5, `rgba(45, 212, 191, ${0.22 * fade})`);
      grad.addColorStop(1, `rgba(167, 139, 250, ${0.03 * fade})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      const baseY = height * (0.14 + band * 0.05);
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= width; x += 14) {
        const wave = Math.sin(x * 0.02 + now * 0.0015 + band * 1.4) * 18;
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(width, baseY + 55);
      ctx.lineTo(0, baseY + 55);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDog(groundY, now, dt) {
    const isBarking = now < moments.barkUntil;
    if (!isMotionDisabled() && dt > 0) {
      storyElapsedMs = (storyElapsedMs + dt) % STORY_DURATION_MS;
    }

    const storySec = storyElapsedMs / 1000;
    const capeWave = isMotionDisabled() ? 0 : Math.sin(now * 0.014);

    // Determine dog (always on ground) & flying hero state from 135s story timeline
    let dx = dog.xRatio * width;
    let dy = groundY + 7;
    let dogPlaying = false;
    let heroVisible = false;
    let heroX = width * 0.5;
    let heroY = -30;
    let heroDir = 1;

    if (!isMotionDisabled() && dt > 0 && !isBarking) {
      dog.xRatio += dog.dir * dog.speed * (dt / 1000);
      if (dog.xRatio > 0.68) {
        dog.xRatio = 0.68;
        dog.dir = -1;
      } else if (dog.xRatio < 0.24) {
        dog.xRatio = 0.24;
        dog.dir = 1;
      }
    }
    dx = dog.xRatio * width;

    if (storySec >= 25 && storySec < 55) {
      // Act 2 (25-55s): Hero swoops down; dog jumps and plays excitedly on the snow
      const t = (storySec - 25) / 30;
      const ease = 1 - Math.pow(1 - Math.min(1, t * 1.4), 2);
      heroVisible = true;
      heroDir = 1;
      heroX = width * (0.12 + ease * 0.34);
      heroY = -20 + ease * (groundY - 42 + 20);
      dogPlaying = true;
    } else if (storySec >= 55 && storySec < 105) {
      // Act 3 (55-105s): Hero soars across the night sky while dog jumps & swings tail below
      const t = (storySec - 55) / 50;
      const angle = t * Math.PI * 4;
      heroVisible = true;
      heroX = width * (0.5 + Math.sin(angle * 0.5) * 0.34);
      heroY = height * (0.26 + Math.sin(angle) * 0.11);
      heroDir = Math.cos(angle * 0.5) >= 0 ? 1 : -1;
      dogPlaying = true;
    } else if (storySec >= 105) {
      // Act 4 (105-135s): Hero glides down, waves, and rockets into the starry sky
      const t = (storySec - 105) / 30;
      if (t < 0.5) {
        const p = t / 0.5;
        heroVisible = true;
        heroX = width * (0.5 - p * 0.12);
        heroY = height * 0.26 + p * (groundY - 42 - height * 0.26);
        heroDir = 1;
        dogPlaying = true;
      } else {
        const p = (t - 0.5) / 0.5;
        heroVisible = p < 0.72;
        heroX = width * 0.38 + p * width * 0.38;
        heroY = groundY - 42 - p * p * (height * 0.92);
        heroDir = 1;
      }
    }

    if (heroVisible) {
      drawStardust(heroX - heroDir * 26, heroY + 2, now);
      drawHero(heroX, heroY, heroDir, now, capeWave);
    }

    const stride = isMotionDisabled() || isBarking ? 0 : Math.sin(now * 0.018);
    const playJump = !isMotionDisabled() && dogPlaying && !isBarking
      ? Math.abs(Math.sin(now * 0.011)) * 9
      : 0;
    const bodySwing = !isMotionDisabled() && dogPlaying && !isBarking
      ? Math.sin(now * 0.011) * 0.18
      : 0;
    const bounce = isMotionDisabled()
      ? 0
      : isBarking
        ? Math.abs(Math.sin(now * 0.02)) * 2.5
        : Math.abs(stride) * 1.8 + playJump;
    dy -= bounce;

    ctx.save();
    ctx.translate(dx, dy);
    ctx.scale(dog.dir, 1);
    ctx.rotate(bodySwing);

    // Tail (wagging faster when playing)
    const wagSpeed = dogPlaying ? 0.045 : 0.025;
    const wag = isMotionDisabled() ? 0.2 : Math.sin(now * wagSpeed) * (dogPlaying ? 0.65 : 0.45);
    ctx.save();
    ctx.translate(-9, -7);
    ctx.rotate(-0.6 + wag);
    ctx.strokeStyle = '#c68b59';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-5, -5);
    ctx.stroke();
    ctx.restore();

    // Legs
    ctx.strokeStyle = '#a86f42';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    const legSwing = stride * 4;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(-6 - legSwing, 4);
    ctx.moveTo(-3, -2);
    ctx.lineTo(-3 + legSwing, 4);
    ctx.moveTo(4, -2);
    ctx.lineTo(4 + legSwing, 4);
    ctx.moveTo(7, -2);
    ctx.lineTo(7 - legSwing, 4);
    ctx.stroke();

    // Body
    ctx.fillStyle = '#c68b59';
    ctx.beginPath();
    ctx.ellipse(0, -6, 9.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Belly highlight
    ctx.fillStyle = '#e2b58b';
    ctx.beginPath();
    ctx.ellipse(0.5, -4.5, 6.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#c68b59';
    ctx.beginPath();
    ctx.arc(9, -11, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Snout
    ctx.fillStyle = '#e2b58b';
    ctx.beginPath();
    ctx.ellipse(13.5, -9.8, 2.6, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // Open mouth when barking
    if (isBarking) {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(13.5, -8.5, 1.6, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nose & eye
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(15.3, -10.4, 1.1, 0, Math.PI * 2);
    ctx.arc(10.2, -12.2, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Floppy ear
    ctx.fillStyle = '#8c5630';
    ctx.beginPath();
    ctx.ellipse(6.5, -10.5, 2.1, 3.6, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Red collar
    ctx.strokeStyle = '#e63946';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(5.2, -8.5);
    ctx.lineTo(9.2, -6.2);
    ctx.stroke();

    // Golden jingle bell on collar
    const bellSwing = isMotionDisabled() ? 0 : Math.sin(now * 0.03) * 1.1;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(9.5 + bellSwing * 0.5, -4.6, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(9.1 + bellSwing * 0.5, -5.2, 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Speech bubble when barking (drawn unflipped so text is readable)
    if (isBarking) {
      const bx = dx + dog.dir * 10;
      const by = dy - 26;
      ctx.save();
      ctx.font = 'bold 10px -apple-system, BlinkMacSystemFont, sans-serif';
      const label = moments.barkText;
      const textW = ctx.measureText(label).width;
      const padX = 6;
      const boxW = textW + padX * 2;
      const boxH = 16;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx - boxW / 2, by - boxH, boxW, boxH, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx, by - boxH / 2 + 0.5);
      ctx.restore();
    }
  }

  function drawShootingStar(now) {
    if (now >= moments.shootingStarUntil || now < moments.shootingStarStart) {
      return;
    }
    const t = (now - moments.shootingStarStart) / (moments.shootingStarUntil - moments.shootingStarStart);
    const sx = width * (0.15 + t * 0.6);
    const sy = height * (0.08 + t * 0.18);
    const alpha = Math.sin(t * Math.PI);

    ctx.save();
    const grad = ctx.createLinearGradient(sx, sy, sx - 36, sy - 14);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 36, sy - 14);
    ctx.stroke();
    ctx.restore();
  }

  function drawDog(groundY, now, dt) {
    const isBarking = now < moments.barkUntil;
    if (!isMotionDisabled() && dt > 0) {
      storyElapsedMs = (storyElapsedMs + dt) % STORY_DURATION_MS;
    }

    const storySec = storyElapsedMs / 1000;
    const capeWave = isMotionDisabled() ? 0 : Math.sin(now * 0.014);

    // Determine dog (always on ground) & flying hero state from 135s story timeline
    let dx = dog.xRatio * width;
    let dy = groundY + 7;
    let dogPlaying = false;
    let heroVisible = false;
    let heroX = width * 0.5;
    let heroY = -30;
    let heroDir = 1;

    if (!isMotionDisabled() && dt > 0 && !isBarking) {
      dog.xRatio += dog.dir * dog.speed * (dt / 1000);
      if (dog.xRatio > 0.68) {
        dog.xRatio = 0.68;
        dog.dir = -1;
      } else if (dog.xRatio < 0.24) {
        dog.xRatio = 0.24;
        dog.dir = 1;
      }
    }
    dx = dog.xRatio * width;

    if (storySec >= 25 && storySec < 55) {
      // Act 2 (25-55s): Hero swoops down; dog jumps and plays excitedly on the snow
      const t = (storySec - 25) / 30;
      const ease = 1 - Math.pow(1 - Math.min(1, t * 1.4), 2);
      heroVisible = true;
      heroDir = 1;
      heroX = width * (0.12 + ease * 0.34);
      heroY = -20 + ease * (groundY - 42 + 20);
      dogPlaying = true;
    } else if (storySec >= 55 && storySec < 105) {
      // Act 3 (55-105s): Hero soars across the night sky while dog jumps & swings tail below
      const t = (storySec - 55) / 50;
      const angle = t * Math.PI * 4;
      heroVisible = true;
      heroX = width * (0.5 + Math.sin(angle * 0.5) * 0.34);
      heroY = height * (0.26 + Math.sin(angle) * 0.11);
      heroDir = Math.cos(angle * 0.5) >= 0 ? 1 : -1;
      dogPlaying = true;
    } else if (storySec >= 105) {
      // Act 4 (105-135s): Hero glides down, waves, and rockets into the starry sky
      const t = (storySec - 105) / 30;
      if (t < 0.5) {
        const p = t / 0.5;
        heroVisible = true;
        heroX = width * (0.5 - p * 0.12);
        heroY = height * 0.26 + p * (groundY - 42 - height * 0.26);
        heroDir = 1;
        dogPlaying = true;
      } else {
        const p = (t - 0.5) / 0.5;
        heroVisible = p < 0.72;
        heroX = width * 0.38 + p * width * 0.38;
        heroY = groundY - 42 - p * p * (height * 0.92);
        heroDir = 1;
      }
    }

    if (heroVisible) {
      drawStardust(heroX - heroDir * 26, heroY + 2, now);
      drawHero(heroX, heroY, heroDir, now, capeWave);
    }

    const stride = isMotionDisabled() || isBarking ? 0 : Math.sin(now * 0.018);
    const playJump = !isMotionDisabled() && dogPlaying && !isBarking
      ? Math.abs(Math.sin(now * 0.011)) * 9
      : 0;
    const bodySwing = !isMotionDisabled() && dogPlaying && !isBarking
      ? Math.sin(now * 0.011) * 0.18
      : 0;
    const bounce = isMotionDisabled()
      ? 0
      : isBarking
        ? Math.abs(Math.sin(now * 0.02)) * 2.5
        : Math.abs(stride) * 1.8 + playJump;
    dy -= bounce;

    ctx.save();
    ctx.translate(dx, dy);
    ctx.scale(dog.dir, 1);
    ctx.rotate(bodySwing);

    // Tail (wagging faster when playing)
    const wagSpeed = dogPlaying ? 0.045 : 0.025;
    const wag = isMotionDisabled() ? 0.2 : Math.sin(now * wagSpeed) * (dogPlaying ? 0.65 : 0.45);
    ctx.save();
    ctx.translate(-9, -7);
    ctx.rotate(-0.6 + wag);
    ctx.strokeStyle = '#c68b59';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-5, -5);
    ctx.stroke();
    ctx.restore();

    // Legs
    ctx.strokeStyle = '#a86f42';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    const legSwing = stride * 4;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(-6 - legSwing, 4);
    ctx.moveTo(-3, -2);
    ctx.lineTo(-3 + legSwing, 4);
    ctx.moveTo(4, -2);
    ctx.lineTo(4 + legSwing, 4);
    ctx.moveTo(7, -2);
    ctx.lineTo(7 - legSwing, 4);
    ctx.stroke();

    // Body
    ctx.fillStyle = '#c68b59';
    ctx.beginPath();
    ctx.ellipse(0, -6, 9.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Belly highlight
    ctx.fillStyle = '#e2b58b';
    ctx.beginPath();
    ctx.ellipse(0.5, -4.5, 6.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#c68b59';
    ctx.beginPath();
    ctx.arc(9, -11, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Snout
    ctx.fillStyle = '#e2b58b';
    ctx.beginPath();
    ctx.ellipse(13.5, -9.8, 2.6, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // Open mouth when barking
    if (isBarking) {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(13.5, -8.5, 1.6, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nose & eye
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(15.3, -10.4, 1.1, 0, Math.PI * 2);
    ctx.arc(10.2, -12.2, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Floppy ear
    ctx.fillStyle = '#8c5630';
    ctx.beginPath();
    ctx.ellipse(6.5, -10.5, 2.1, 3.6, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Red collar
    ctx.strokeStyle = '#e63946';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(5.2, -8.5);
    ctx.lineTo(9.2, -6.2);
    ctx.stroke();

    // Golden jingle bell on collar
    const bellSwing = isMotionDisabled() ? 0 : Math.sin(now * 0.03) * 1.1;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(9.5 + bellSwing * 0.5, -4.6, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(9.1 + bellSwing * 0.5, -5.2, 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Speech bubble when barking (drawn unflipped so text is readable)
    if (isBarking) {
      const bx = dx + dog.dir * 10;
      const by = dy - 26;
      ctx.save();
      ctx.font = 'bold 10px -apple-system, BlinkMacSystemFont, sans-serif';
      const label = moments.barkText;
      const textW = ctx.measureText(label).width;
      const padX = 6;
      const boxW = textW + padX * 2;
      const boxH = 16;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx - boxW / 2, by - boxH, boxW, boxH, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx, by - boxH / 2 + 0.5);
      ctx.restore();
    }
  }

  function drawSleigh(now) {
    if (now >= moments.sleighUntil) {
      return;
    }
    const t = (now - moments.sleighStart) / (moments.sleighUntil - moments.sleighStart);
    const x = -60 + t * (width + 120);
    const y = height * 0.22 - Math.sin(t * Math.PI) * 26;

    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#0a0f1d';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.2;

    // Sleigh body
    ctx.beginPath();
    ctx.roundRect(-18, -8, 22, 9, 3);
    ctx.fill();
    // Runners
    ctx.beginPath();
    ctx.moveTo(-22, 3);
    ctx.lineTo(8, 3);
    ctx.quadraticCurveTo(13, 3, 14, -2);
    ctx.stroke();

    // Two small reindeer silhouettes ahead
    for (let r = 0; r < 2; r++) {
      const rx = 20 + r * 14;
      const bob = Math.sin(now * 0.015 + r) * 1.5;
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.ellipse(rx, -4 + bob, 4.5, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(rx + 4, -8 + bob, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Red nose on lead reindeer
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(39, -8 + Math.sin(now * 0.015 + 1) * 1.5, 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawDog(groundY, now, dt) {
    const isBarking = now < moments.barkUntil;
    if (!isMotionDisabled() && dt > 0) {
      storyElapsedMs = (storyElapsedMs + dt) % STORY_DURATION_MS;
    }

    const storySec = storyElapsedMs / 1000;
    const capeWave = isMotionDisabled() ? 0 : Math.sin(now * 0.014);

    // Determine dog (always on ground) & flying hero state from 135s story timeline
    let dx = dog.xRatio * width;
    let dy = groundY + 7;
    let dogPlaying = false;
    let heroVisible = false;
    let heroX = width * 0.5;
    let heroY = -30;
    let heroDir = 1;

    if (!isMotionDisabled() && dt > 0 && !isBarking) {
      dog.xRatio += dog.dir * dog.speed * (dt / 1000);
      if (dog.xRatio > 0.68) {
        dog.xRatio = 0.68;
        dog.dir = -1;
      } else if (dog.xRatio < 0.24) {
        dog.xRatio = 0.24;
        dog.dir = 1;
      }
    }
    dx = dog.xRatio * width;

    if (storySec >= 25 && storySec < 55) {
      // Act 2 (25-55s): Hero swoops down; dog jumps and plays excitedly on the snow
      const t = (storySec - 25) / 30;
      const ease = 1 - Math.pow(1 - Math.min(1, t * 1.4), 2);
      heroVisible = true;
      heroDir = 1;
      heroX = width * (0.12 + ease * 0.34);
      heroY = -20 + ease * (groundY - 42 + 20);
      dogPlaying = true;
    } else if (storySec >= 55 && storySec < 105) {
      // Act 3 (55-105s): Hero soars across the night sky while dog jumps & swings tail below
      const t = (storySec - 55) / 50;
      const angle = t * Math.PI * 4;
      heroVisible = true;
      heroX = width * (0.5 + Math.sin(angle * 0.5) * 0.34);
      heroY = height * (0.26 + Math.sin(angle) * 0.11);
      heroDir = Math.cos(angle * 0.5) >= 0 ? 1 : -1;
      dogPlaying = true;
    } else if (storySec >= 105) {
      // Act 4 (105-135s): Hero glides down, waves, and rockets into the starry sky
      const t = (storySec - 105) / 30;
      if (t < 0.5) {
        const p = t / 0.5;
        heroVisible = true;
        heroX = width * (0.5 - p * 0.12);
        heroY = height * 0.26 + p * (groundY - 42 - height * 0.26);
        heroDir = 1;
        dogPlaying = true;
      } else {
        const p = (t - 0.5) / 0.5;
        heroVisible = p < 0.72;
        heroX = width * 0.38 + p * width * 0.38;
        heroY = groundY - 42 - p * p * (height * 0.92);
        heroDir = 1;
      }
    }

    if (heroVisible) {
      drawStardust(heroX - heroDir * 26, heroY + 2, now);
      drawHero(heroX, heroY, heroDir, now, capeWave);
    }

    const stride = isMotionDisabled() || isBarking ? 0 : Math.sin(now * 0.018);
    const playJump = !isMotionDisabled() && dogPlaying && !isBarking
      ? Math.abs(Math.sin(now * 0.011)) * 9
      : 0;
    const bodySwing = !isMotionDisabled() && dogPlaying && !isBarking
      ? Math.sin(now * 0.011) * 0.18
      : 0;
    const bounce = isMotionDisabled()
      ? 0
      : isBarking
        ? Math.abs(Math.sin(now * 0.02)) * 2.5
        : Math.abs(stride) * 1.8 + playJump;
    dy -= bounce;

    ctx.save();
    ctx.translate(dx, dy);
    ctx.scale(dog.dir, 1);
    ctx.rotate(bodySwing);

    // Tail (wagging faster when playing)
    const wagSpeed = dogPlaying ? 0.045 : 0.025;
    const wag = isMotionDisabled() ? 0.2 : Math.sin(now * wagSpeed) * (dogPlaying ? 0.65 : 0.45);
    ctx.save();
    ctx.translate(-9, -7);
    ctx.rotate(-0.6 + wag);
    ctx.strokeStyle = '#c68b59';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-5, -5);
    ctx.stroke();
    ctx.restore();

    // Legs
    ctx.strokeStyle = '#a86f42';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    const legSwing = stride * 4;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(-6 - legSwing, 4);
    ctx.moveTo(-3, -2);
    ctx.lineTo(-3 + legSwing, 4);
    ctx.moveTo(4, -2);
    ctx.lineTo(4 + legSwing, 4);
    ctx.moveTo(7, -2);
    ctx.lineTo(7 - legSwing, 4);
    ctx.stroke();

    // Body
    ctx.fillStyle = '#c68b59';
    ctx.beginPath();
    ctx.ellipse(0, -6, 9.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Belly highlight
    ctx.fillStyle = '#e2b58b';
    ctx.beginPath();
    ctx.ellipse(0.5, -4.5, 6.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#c68b59';
    ctx.beginPath();
    ctx.arc(9, -11, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Snout
    ctx.fillStyle = '#e2b58b';
    ctx.beginPath();
    ctx.ellipse(13.5, -9.8, 2.6, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // Open mouth when barking
    if (isBarking) {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(13.5, -8.5, 1.6, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nose & eye
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(15.3, -10.4, 1.1, 0, Math.PI * 2);
    ctx.arc(10.2, -12.2, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Floppy ear
    ctx.fillStyle = '#8c5630';
    ctx.beginPath();
    ctx.ellipse(6.5, -10.5, 2.1, 3.6, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Red collar
    ctx.strokeStyle = '#e63946';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(5.2, -8.5);
    ctx.lineTo(9.2, -6.2);
    ctx.stroke();

    // Golden jingle bell on collar
    const bellSwing = isMotionDisabled() ? 0 : Math.sin(now * 0.03) * 1.1;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(9.5 + bellSwing * 0.5, -4.6, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(9.1 + bellSwing * 0.5, -5.2, 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Speech bubble when barking (drawn unflipped so text is readable)
    if (isBarking) {
      const bx = dx + dog.dir * 10;
      const by = dy - 26;
      ctx.save();
      ctx.font = 'bold 10px -apple-system, BlinkMacSystemFont, sans-serif';
      const label = moments.barkText;
      const textW = ctx.measureText(label).width;
      const padX = 6;
      const boxW = textW + padX * 2;
      const boxH = 16;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx - boxW / 2, by - boxH, boxW, boxH, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx, by - boxH / 2 + 0.5);
      ctx.restore();
    }
  }

  function drawBackgroundPines(groundY) {
    const pines = [
      { x: 0.08, h: 52, w: 28, color: '#0f2332' },
      { x: 0.17, h: 66, w: 34, color: '#132c3d' },
      { x: 0.88, h: 58, w: 30, color: '#0f2332' },
      { x: 0.95, h: 44, w: 24, color: '#132c3d' },
    ];
    for (const p of pines) {
      const px = p.x * width;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(px, groundY - p.h);
      ctx.lineTo(px - p.w / 2, groundY + 4);
      ctx.lineTo(px + p.w / 2, groundY + 4);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawCabin(groundY, now, dt) {
    const cabinW = Math.min(116, width * 0.36);
    const cabinH = cabinW * 0.56;
    const cx = width * 0.34;
    const cy = groundY - cabinH + 4;

    // Chimney
    const chimX = cx + cabinW * 0.68;
    const chimY = cy - cabinH * 0.34;
    ctx.fillStyle = '#4a2c2a';
    ctx.fillRect(chimX, chimY, 12, 24);

    // Chimney smoke
    for (const puff of smokePuffs) {
      if (!isMotionDisabled()) {
        puff.age = (puff.age + dt * 0.00018) % 1;
      }
      const py = chimY - puff.age * 46;
      const px = chimX + 6 + Math.sin(puff.age * 6 + now * 0.001) * 6 + puff.age * 10;
      const pr = 3 + puff.age * 7;
      const alpha = (1 - puff.age) * 0.28;
      ctx.fillStyle = `rgba(215, 226, 245, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cabin walls
    ctx.fillStyle = '#3d261c';
    ctx.fillRect(cx, cy, cabinW, cabinH);

    // Roof
    ctx.fillStyle = '#251712';
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 2);
    ctx.lineTo(cx + cabinW / 2, cy - cabinH * 0.52);
    ctx.lineTo(cx + cabinW + 10, cy + 2);
    ctx.closePath();
    ctx.fill();

    // Snow on roof
    ctx.strokeStyle = '#e6eef8';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy + 1);
    ctx.lineTo(cx + cabinW / 2, cy - cabinH * 0.52);
    ctx.lineTo(cx + cabinW + 9, cy + 1);
    ctx.stroke();

    // Door
    const doorW = cabinW * 0.2;
    const doorH = cabinH * 0.54;
    ctx.fillStyle = '#24140e';
    ctx.fillRect(cx + cabinW * 0.18, cy + cabinH - doorH, doorW, doorH);

    // Warm glowing window
    const winX = cx + cabinW * 0.54;
    const winY = cy + cabinH * 0.28;
    const winS = cabinW * 0.26;

    const winGlow = ctx.createRadialGradient(
      winX + winS / 2,
      winY + winS / 2,
      2,
      winX + winS / 2,
      winY + winS / 2,
      winS * 1.9
    );
    winGlow.addColorStop(0, 'rgba(255, 196, 92, 0.35)');
    winGlow.addColorStop(1, 'rgba(255, 196, 92, 0)');
    ctx.fillStyle = winGlow;
    ctx.beginPath();
    ctx.arc(winX + winS / 2, winY + winS / 2, winS * 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffc966';
    ctx.fillRect(winX, winY, winS, winS);

    // Window panes
    ctx.strokeStyle = '#3d261c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(winX + winS / 2, winY);
    ctx.lineTo(winX + winS / 2, winY + winS);
    ctx.moveTo(winX, winY + winS / 2);
    ctx.lineTo(winX + winS, winY + winS / 2);
    ctx.stroke();
  }

  function drawLivingTree(groundY, now) {
    const treeX = width * 0.74;
    const treeH = Math.min(118, height * 0.34);
    const treeW = treeH * 0.62;
    const topY = groundY - treeH;

    // Trunk
    ctx.fillStyle = '#3b2419';
    ctx.fillRect(treeX - 5, groundY - 12, 10, 14);

    // Pine tiers
    ctx.fillStyle = '#143d2b';
    for (let t = 0; t < 3; t++) {
      const tierTop = topY + t * (treeH * 0.22);
      const tierBottom = topY + treeH * (0.45 + t * 0.24);
      const tierHalfW = (treeW * (0.46 + t * 0.27)) / 2;
      ctx.beginPath();
      ctx.moveTo(treeX, tierTop);
      ctx.lineTo(treeX - tierHalfW, tierBottom);
      ctx.lineTo(treeX + tierHalfW, tierBottom);
      ctx.closePath();
      ctx.fill();
    }

    // 24 Living bulbs
    for (let i = 0; i < bulbLayout.length; i++) {
      const b = bulbLayout[i];
      const bx = treeX + b.xOffset * treeW * 0.85;
      const by = topY + b.yRatio * (treeH - 12);
      const lit = i < state.bulbs;

      if (lit) {
        const pulse = isMotionDisabled() ? 1 : 0.78 + 0.22 * Math.sin(now * 0.004 + i);
        ctx.fillStyle = b.color;
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(bx, by, 2.7, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.28 * pulse;
        ctx.beginPath();
        ctx.arc(bx, by, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = 'rgba(180, 200, 210, 0.25)';
        ctx.beginPath();
        ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Star at top (lights up at 24 bulbs)
    const starLit = state.bulbs >= state.maxBulbs;
    ctx.save();
    ctx.translate(treeX, topY - 4);
    if (starLit) {
      const starGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, 14);
      starGlow.addColorStop(0, 'rgba(255, 224, 102, 0.85)');
      starGlow.addColorStop(1, 'rgba(255, 224, 102, 0)');
      ctx.fillStyle = starGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = starLit ? '#ffe066' : 'rgba(200, 210, 225, 0.3)';
    ctx.beginPath();
    for (let p = 0; p < 5; p++) {
      const outerA = (p * 2 * Math.PI) / 5 - Math.PI / 2;
      const innerA = outerA + Math.PI / 5;
      const ox = Math.cos(outerA) * 6;
      const oy = Math.sin(outerA) * 6;
      const ix = Math.cos(innerA) * 2.6;
      const iy = Math.sin(innerA) * 2.6;
      if (p === 0) {
        ctx.moveTo(ox, oy);
      } else {
        ctx.lineTo(ox, oy);
      }
      ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawDog(groundY, now, dt) {
    const isBarking = now < moments.barkUntil;
    if (!isMotionDisabled() && dt > 0) {
      storyElapsedMs = (storyElapsedMs + dt) % STORY_DURATION_MS;
    }

    const storySec = storyElapsedMs / 1000;
    const capeWave = isMotionDisabled() ? 0 : Math.sin(now * 0.014);

    // Determine dog (always on ground) & flying hero state from 135s story timeline
    let dx = dog.xRatio * width;
    let dy = groundY + 7;
    let dogPlaying = false;
    let heroVisible = false;
    let heroX = width * 0.5;
    let heroY = -30;
    let heroDir = 1;

    if (!isMotionDisabled() && dt > 0 && !isBarking) {
      dog.xRatio += dog.dir * dog.speed * (dt / 1000);
      if (dog.xRatio > 0.68) {
        dog.xRatio = 0.68;
        dog.dir = -1;
      } else if (dog.xRatio < 0.24) {
        dog.xRatio = 0.24;
        dog.dir = 1;
      }
    }
    dx = dog.xRatio * width;

    if (storySec >= 25 && storySec < 55) {
      // Act 2 (25-55s): Hero swoops down; dog jumps and plays excitedly on the snow
      const t = (storySec - 25) / 30;
      const ease = 1 - Math.pow(1 - Math.min(1, t * 1.4), 2);
      heroVisible = true;
      heroDir = 1;
      heroX = width * (0.12 + ease * 0.34);
      heroY = -20 + ease * (groundY - 42 + 20);
      dogPlaying = true;
    } else if (storySec >= 55 && storySec < 105) {
      // Act 3 (55-105s): Hero soars across the night sky while dog jumps & swings tail below
      const t = (storySec - 55) / 50;
      const angle = t * Math.PI * 4;
      heroVisible = true;
      heroX = width * (0.5 + Math.sin(angle * 0.5) * 0.34);
      heroY = height * (0.26 + Math.sin(angle) * 0.11);
      heroDir = Math.cos(angle * 0.5) >= 0 ? 1 : -1;
      dogPlaying = true;
    } else if (storySec >= 105) {
      // Act 4 (105-135s): Hero glides down, waves, and rockets into the starry sky
      const t = (storySec - 105) / 30;
      if (t < 0.5) {
        const p = t / 0.5;
        heroVisible = true;
        heroX = width * (0.5 - p * 0.12);
        heroY = height * 0.26 + p * (groundY - 42 - height * 0.26);
        heroDir = 1;
        dogPlaying = true;
      } else {
        const p = (t - 0.5) / 0.5;
        heroVisible = p < 0.72;
        heroX = width * 0.38 + p * width * 0.38;
        heroY = groundY - 42 - p * p * (height * 0.92);
        heroDir = 1;
      }
    }

    if (heroVisible) {
      drawStardust(heroX - heroDir * 26, heroY + 2, now);
      drawHero(heroX, heroY, heroDir, now, capeWave);
    }

    const stride = isMotionDisabled() || isBarking ? 0 : Math.sin(now * 0.018);
    const playJump = !isMotionDisabled() && dogPlaying && !isBarking
      ? Math.abs(Math.sin(now * 0.011)) * 9
      : 0;
    const bodySwing = !isMotionDisabled() && dogPlaying && !isBarking
      ? Math.sin(now * 0.011) * 0.18
      : 0;
    const bounce = isMotionDisabled()
      ? 0
      : isBarking
        ? Math.abs(Math.sin(now * 0.02)) * 2.5
        : Math.abs(stride) * 1.8 + playJump;
    dy -= bounce;

    ctx.save();
    ctx.translate(dx, dy);
    ctx.scale(dog.dir, 1);
    ctx.rotate(bodySwing);

    // Tail (wagging faster when playing)
    const wagSpeed = dogPlaying ? 0.045 : 0.025;
    const wag = isMotionDisabled() ? 0.2 : Math.sin(now * wagSpeed) * (dogPlaying ? 0.65 : 0.45);
    ctx.save();
    ctx.translate(-9, -7);
    ctx.rotate(-0.6 + wag);
    ctx.strokeStyle = '#c68b59';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-5, -5);
    ctx.stroke();
    ctx.restore();

    // Legs
    ctx.strokeStyle = '#a86f42';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    const legSwing = stride * 4;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(-6 - legSwing, 4);
    ctx.moveTo(-3, -2);
    ctx.lineTo(-3 + legSwing, 4);
    ctx.moveTo(4, -2);
    ctx.lineTo(4 + legSwing, 4);
    ctx.moveTo(7, -2);
    ctx.lineTo(7 - legSwing, 4);
    ctx.stroke();

    // Body
    ctx.fillStyle = '#c68b59';
    ctx.beginPath();
    ctx.ellipse(0, -6, 9.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Belly highlight
    ctx.fillStyle = '#e2b58b';
    ctx.beginPath();
    ctx.ellipse(0.5, -4.5, 6.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#c68b59';
    ctx.beginPath();
    ctx.arc(9, -11, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Snout
    ctx.fillStyle = '#e2b58b';
    ctx.beginPath();
    ctx.ellipse(13.5, -9.8, 2.6, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // Open mouth when barking
    if (isBarking) {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(13.5, -8.5, 1.6, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nose & eye
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(15.3, -10.4, 1.1, 0, Math.PI * 2);
    ctx.arc(10.2, -12.2, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Floppy ear
    ctx.fillStyle = '#8c5630';
    ctx.beginPath();
    ctx.ellipse(6.5, -10.5, 2.1, 3.6, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Red collar
    ctx.strokeStyle = '#e63946';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(5.2, -8.5);
    ctx.lineTo(9.2, -6.2);
    ctx.stroke();

    // Golden jingle bell on collar
    const bellSwing = isMotionDisabled() ? 0 : Math.sin(now * 0.03) * 1.1;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(9.5 + bellSwing * 0.5, -4.6, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(9.1 + bellSwing * 0.5, -5.2, 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Speech bubble when barking (drawn unflipped so text is readable)
    if (isBarking) {
      const bx = dx + dog.dir * 10;
      const by = dy - 26;
      ctx.save();
      ctx.font = 'bold 10px -apple-system, BlinkMacSystemFont, sans-serif';
      const label = moments.barkText;
      const textW = ctx.measureText(label).width;
      const padX = 6;
      const boxW = textW + padX * 2;
      const boxH = 16;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx - boxW / 2, by - boxH, boxW, boxH, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx, by - boxH / 2 + 0.5);
      ctx.restore();
    }
  }

  function drawSnowman(groundY, now) {
    const sx = width * 0.14;
    const baseY = groundY + 2;

    // Body
    ctx.fillStyle = '#eaf2fb';
    ctx.beginPath();
    ctx.arc(sx, baseY - 10, 11, 0, Math.PI * 2);
    ctx.arc(sx, baseY - 25, 8, 0, Math.PI * 2);
    ctx.arc(sx, baseY - 37, 6, 0, Math.PI * 2);
    ctx.fill();

    // Scarf
    ctx.fillStyle = '#e63946';
    ctx.fillRect(sx - 6, baseY - 32, 12, 3);
    ctx.fillRect(sx + 2, baseY - 30, 3, 7);

    // Eyes & carrot nose
    ctx.fillStyle = '#1d2939';
    ctx.beginPath();
    ctx.arc(sx - 2, baseY - 38.5, 1, 0, Math.PI * 2);
    ctx.arc(sx + 2, baseY - 38.5, 1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(sx, baseY - 37);
    ctx.lineTo(sx + 5, baseY - 36);
    ctx.lineTo(sx, baseY - 35);
    ctx.closePath();
    ctx.fill();

    // Top hat (animated if hatDrop moment is active)
    let hatX = sx;
    let hatY = baseY - 43;
    let hatRot = 0;

    if (now < moments.hatUntil) {
      const total = moments.hatUntil - moments.hatStart;
      const t = (now - moments.hatStart) / total;
      if (t < 0.25) {
        // Falling off
        const p = t / 0.25;
        hatX = sx + p * 18;
        hatY = baseY - 43 + p * p * 36;
        hatRot = p * 1.3;
      } else if (t < 0.75) {
        // Resting on snow
        hatX = sx + 18;
        hatY = baseY - 7;
        hatRot = 1.3;
      } else {
        // Returning to head
        const p = (t - 0.75) / 0.25;
        const ease = 1 - Math.pow(1 - p, 2);
        hatX = sx + (1 - ease) * 18;
        hatY = baseY - 7 - ease * 36 - Math.sin(p * Math.PI) * 10;
        hatRot = (1 - ease) * 1.3;
      }
    }

    ctx.save();
    ctx.translate(hatX, hatY);
    ctx.rotate(hatRot);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(-8, -2, 16, 2.5);
    ctx.fillRect(-5, -10, 10, 8);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(-5, -4, 10, 2);
    ctx.restore();
  }

  function drawDog(groundY, now, dt) {
    const isBarking = now < moments.barkUntil;
    if (!isMotionDisabled() && dt > 0) {
      storyElapsedMs = (storyElapsedMs + dt) % STORY_DURATION_MS;
    }

    const storySec = storyElapsedMs / 1000;
    const capeWave = isMotionDisabled() ? 0 : Math.sin(now * 0.014);

    // Determine dog (always on ground) & flying hero state from 135s story timeline
    let dx = dog.xRatio * width;
    let dy = groundY + 7;
    let dogPlaying = false;
    let heroVisible = false;
    let heroX = width * 0.5;
    let heroY = -30;
    let heroDir = 1;

    if (!isMotionDisabled() && dt > 0 && !isBarking) {
      dog.xRatio += dog.dir * dog.speed * (dt / 1000);
      if (dog.xRatio > 0.68) {
        dog.xRatio = 0.68;
        dog.dir = -1;
      } else if (dog.xRatio < 0.24) {
        dog.xRatio = 0.24;
        dog.dir = 1;
      }
    }
    dx = dog.xRatio * width;

    if (storySec >= 25 && storySec < 55) {
      // Act 2 (25-55s): Hero swoops down; dog jumps and plays excitedly on the snow
      const t = (storySec - 25) / 30;
      const ease = 1 - Math.pow(1 - Math.min(1, t * 1.4), 2);
      heroVisible = true;
      heroDir = 1;
      heroX = width * (0.12 + ease * 0.34);
      heroY = -20 + ease * (groundY - 42 + 20);
      dogPlaying = true;
    } else if (storySec >= 55 && storySec < 105) {
      // Act 3 (55-105s): Hero soars across the night sky while dog jumps & swings tail below
      const t = (storySec - 55) / 50;
      const angle = t * Math.PI * 4;
      heroVisible = true;
      heroX = width * (0.5 + Math.sin(angle * 0.5) * 0.34);
      heroY = height * (0.26 + Math.sin(angle) * 0.11);
      heroDir = Math.cos(angle * 0.5) >= 0 ? 1 : -1;
      dogPlaying = true;
    } else if (storySec >= 105) {
      // Act 4 (105-135s): Hero glides down, waves, and rockets into the starry sky
      const t = (storySec - 105) / 30;
      if (t < 0.5) {
        const p = t / 0.5;
        heroVisible = true;
        heroX = width * (0.5 - p * 0.12);
        heroY = height * 0.26 + p * (groundY - 42 - height * 0.26);
        heroDir = 1;
        dogPlaying = true;
      } else {
        const p = (t - 0.5) / 0.5;
        heroVisible = p < 0.72;
        heroX = width * 0.38 + p * width * 0.38;
        heroY = groundY - 42 - p * p * (height * 0.92);
        heroDir = 1;
      }
    }

    if (heroVisible) {
      drawStardust(heroX - heroDir * 26, heroY + 2, now);
      drawHero(heroX, heroY, heroDir, now, capeWave);
    }

    const stride = isMotionDisabled() || isBarking ? 0 : Math.sin(now * 0.018);
    const playJump = !isMotionDisabled() && dogPlaying && !isBarking
      ? Math.abs(Math.sin(now * 0.011)) * 9
      : 0;
    const bodySwing = !isMotionDisabled() && dogPlaying && !isBarking
      ? Math.sin(now * 0.011) * 0.18
      : 0;
    const bounce = isMotionDisabled()
      ? 0
      : isBarking
        ? Math.abs(Math.sin(now * 0.02)) * 2.5
        : Math.abs(stride) * 1.8 + playJump;
    dy -= bounce;

    ctx.save();
    ctx.translate(dx, dy);
    ctx.scale(dog.dir, 1);
    ctx.rotate(bodySwing);

    // Tail (wagging faster when playing)
    const wagSpeed = dogPlaying ? 0.045 : 0.025;
    const wag = isMotionDisabled() ? 0.2 : Math.sin(now * wagSpeed) * (dogPlaying ? 0.65 : 0.45);
    ctx.save();
    ctx.translate(-9, -7);
    ctx.rotate(-0.6 + wag);
    ctx.strokeStyle = '#c68b59';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-5, -5);
    ctx.stroke();
    ctx.restore();

    // Legs
    ctx.strokeStyle = '#a86f42';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    const legSwing = stride * 4;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(-6 - legSwing, 4);
    ctx.moveTo(-3, -2);
    ctx.lineTo(-3 + legSwing, 4);
    ctx.moveTo(4, -2);
    ctx.lineTo(4 + legSwing, 4);
    ctx.moveTo(7, -2);
    ctx.lineTo(7 - legSwing, 4);
    ctx.stroke();

    // Body
    ctx.fillStyle = '#c68b59';
    ctx.beginPath();
    ctx.ellipse(0, -6, 9.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Belly highlight
    ctx.fillStyle = '#e2b58b';
    ctx.beginPath();
    ctx.ellipse(0.5, -4.5, 6.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#c68b59';
    ctx.beginPath();
    ctx.arc(9, -11, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Snout
    ctx.fillStyle = '#e2b58b';
    ctx.beginPath();
    ctx.ellipse(13.5, -9.8, 2.6, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // Open mouth when barking
    if (isBarking) {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(13.5, -8.5, 1.6, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nose & eye
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(15.3, -10.4, 1.1, 0, Math.PI * 2);
    ctx.arc(10.2, -12.2, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Floppy ear
    ctx.fillStyle = '#8c5630';
    ctx.beginPath();
    ctx.ellipse(6.5, -10.5, 2.1, 3.6, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Red collar
    ctx.strokeStyle = '#e63946';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(5.2, -8.5);
    ctx.lineTo(9.2, -6.2);
    ctx.stroke();

    // Golden jingle bell on collar
    const bellSwing = isMotionDisabled() ? 0 : Math.sin(now * 0.03) * 1.1;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(9.5 + bellSwing * 0.5, -4.6, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(9.1 + bellSwing * 0.5, -5.2, 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Speech bubble when barking (drawn unflipped so text is readable)
    if (isBarking) {
      const bx = dx + dog.dir * 10;
      const by = dy - 26;
      ctx.save();
      ctx.font = 'bold 10px -apple-system, BlinkMacSystemFont, sans-serif';
      const label = moments.barkText;
      const textW = ctx.measureText(label).width;
      const padX = 6;
      const boxW = textW + padX * 2;
      const boxH = 16;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx - boxW / 2, by - boxH, boxW, boxH, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx, by - boxH / 2 + 0.5);
      ctx.restore();
    }
  }

  function drawSnowGround(groundY) {
    const pileExtra = state.snowPile * 14;
    const y = groundY - pileExtra * 0.25;
    const grad = ctx.createLinearGradient(0, y - 10, 0, height);
    grad.addColorStop(0, '#dce8f7');
    grad.addColorStop(1, '#b8cce3');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(0, y + 6);
    ctx.quadraticCurveTo(width * 0.25, y - 4 - pileExtra * 0.35, width * 0.5, y + 2);
    ctx.quadraticCurveTo(width * 0.78, y + 8 - pileExtra * 0.3, width, y);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
  }

  function drawParallaxSnow(now, dt) {
    const count = getTargetFlakeCount();
    const wind = state.weather === 'gust' ? 0.18 : state.weather === 'snow' ? 0.035 : 0.015;
    const speedMult = state.weather === 'gust' ? 2.2 : 1.0;

    for (let i = 0; i < count; i++) {
      const f = flakes[i];
      if (!isMotionDisabled() && dt > 0) {
        const sec = dt / 1000;
        f.y += f.speed * speedMult * sec;
        f.x += (wind + Math.sin(now * 0.001 + f.phase) * 0.012) * sec;
        if (f.y > 1.02) {
          f.y = -0.02;
          f.x = Math.random();
        }
        if (f.x > 1.02) {
          f.x = -0.02;
        } else if (f.x < -0.02) {
          f.x = 1.02;
        }
      }

      ctx.fillStyle = `rgba(240, 247, 255, ${f.alpha})`;
      ctx.beginPath();
      ctx.arc(f.x * width, f.y * height, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFrame(now, dt) {
    if (dt > 0 && state.active && state.weather !== 'clear' && !isMotionDisabled()) {
      const pileRate = state.weather === 'gust' ? 0.004 : state.weather === 'snow' ? 0.002 : 0.0008;
      state.snowPile = Math.min(1, state.snowPile + (dt / 1000) * pileRate);

      if (now - lastPileSaveTime > 20000 && Math.abs(state.snowPile - lastSavedPile) > 0.01) {
        lastSavedPile = state.snowPile;
        lastPileSaveTime = now;
        vscode.postMessage({ type: 'savePile', snowPile: state.snowPile });
      }
    }

    // Rare shooting star trigger
    if (!isMotionDisabled() && now >= moments.nextShootingStarAt) {
      moments.shootingStarStart = now;
      moments.shootingStarUntil = now + 1400;
      moments.nextShootingStarAt = now + 45000 + Math.random() * 55000;
    }

    const groundY = height * 0.78;
    drawSky(now);
    drawAurora(now);
    drawShootingStar(now);
    drawSleigh(now);
    drawBackgroundPines(groundY);
    drawSnowGround(groundY);
    drawCabin(groundY, now, dt);
    drawLivingTree(groundY, now);
    drawSnowman(groundY, now);
    drawDog(groundY, now, dt);
    drawParallaxSnow(now, dt);
  }

  function loop(now) {
    if (!canAnimate()) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(loop);
    if (lastFrameTime === 0) {
      lastFrameTime = now;
    }
    const dt = now - lastFrameTime;
    if (dt < FRAME_INTERVAL) {
      return;
    }
    lastFrameTime = now - (dt % FRAME_INTERVAL);
    drawFrame(now, Math.min(dt, 150));
  }

  function syncAnimationLoop() {
    if (canAnimate()) {
      if (!rafId) {
        lastFrameTime = 0;
        rafId = requestAnimationFrame(loop);
      }
    } else {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (state.visible && !document.hidden) {
        drawFrame(performance.now(), 0);
      }
    }
  }

  window.addEventListener('message', (event) => {
    const msg = event.data;
    if (!msg || typeof msg !== 'object') {
      return;
    }
    if (msg.type === 'state') {
      state.active = Boolean(msg.active);
      state.weather = msg.weather || 'snow';
      state.weatherLabel = msg.weatherLabel || 'Steady Snow';
      state.reduceMotion = Boolean(msg.reduceMotion);
      state.bulbs = typeof msg.bulbs === 'number' ? msg.bulbs : state.bulbs;
      state.maxBulbs = typeof msg.maxBulbs === 'number' ? msg.maxBulbs : 24;
      if (typeof msg.snowPile === 'number') {
        state.snowPile = msg.snowPile;
        lastSavedPile = msg.snowPile;
      }
      state.countdownText = msg.countdownText || '';
      if (typeof msg.visible === 'boolean') {
        state.visible = msg.visible;
      }
      updateHud();
      syncAnimationLoop();
    } else if (msg.type === 'visibility') {
      state.visible = Boolean(msg.visible);
      syncAnimationLoop();
    } else if (msg.type === 'moment') {
      const now = performance.now();
      if (msg.moment === 'aurora') {
        moments.auroraStart = now;
        moments.auroraUntil = now + 8000;
      } else if (msg.moment === 'sleigh') {
        moments.sleighStart = now;
        moments.sleighUntil = now + 4500;
      } else if (msg.moment === 'hatDrop') {
        moments.hatStart = now;
        moments.hatUntil = now + 4200;
      } else if (msg.moment === 'bark') {
        moments.barkStart = now;
        moments.barkUntil = now + 2600;
        moments.barkText = moments.barkText === 'Woof!' ? 'Arf!' : 'Woof!';
      }
      syncAnimationLoop();
    }
  });

  document.addEventListener('visibilitychange', syncAnimationLoop);
  reduceMotionQuery.addEventListener('change', syncAnimationLoop);
  window.addEventListener('resize', resize);

  resize();
  updateHud();
  vscode.postMessage({ type: 'ready' });
  syncAnimationLoop();
})();
