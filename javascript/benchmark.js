const GAMES = [
  {
    id: 'cyberpunk',
    name: 'Cyberpunk 2077',
    genre: 'Open World RPG',
    logo: 'https://upload.wikimedia.org/wikipedia/en/9/9f/Cyberpunk_2077_box_art.jpg',
    gpuWeight: 0.82, cpuWeight: 0.12, ramWeight: 0.06,
    baseFPS: 58, maxFPS: 165,
    curve: 0.85, vram_req: 12, // 12GB for 4K Ultra
    rtMultiplier: 0.62,
    tags: ['Ray Tracing: ON', 'DLSS 3', 'Ultra Settings'],
    accent: '#ff6b35',
  },
  {
    id: 'rdr2',
    name: 'Red Dead Redemption 2',
    genre: 'Open World',
    logo: 'https://static.wikia.nocookie.net/reddeadredemption/images/0/0a/Reddeadcover.jpg/revision/latest?cb=20180503145113',
    gpuWeight: 0.70, cpuWeight: 0.22, ramWeight: 0.08,
    baseFPS: 68, maxFPS: 145,
    curve: 0.90, vram_req: 8,
    rtMultiplier: 1.0,
    tags: ['Ultra Settings', 'TAA', 'Advanced Graphics'],
    accent: '#cc8833',
  },
  {
    id: 'baldursgate',
    name: "Baldur's Gate 3",
    genre: 'RPG',
    logo: 'https://image.api.playstation.com/vulcan/ap/rnd/202302/2321/ba706e54d68d10a0eb6ab7c36cdad9178c58b7fb7bb03d28.png?w=440',
    gpuWeight: 0.58, cpuWeight: 0.32, ramWeight: 0.10,
    baseFPS: 78, maxFPS: 160,
    curve: 0.88, vram_req: 8,
    rtMultiplier: 1.0,
    tags: ['Ultra Settings', 'Vulkan API'],
    accent: '#9966ff',
  },
  {
    id: 'elden_ring',
    name: 'Elden Ring',
    genre: 'Action RPG',
    logo: 'https://static0.polygonimages.com/wordpress/wp-content/uploads/sharedimages/2024/12/mixcollage-08-dec-2024-02-50-pm-6945-1.jpg',
    gpuWeight: 0.65, cpuWeight: 0.28, ramWeight: 0.07,
    baseFPS: 85, maxFPS: 155,
    curve: 0.82, vram_req: 8,
    rtMultiplier: 1.0,
    tags: ['Max Settings', 'FSR 2'],
    accent: '#eab308',
  },
  {
    id: 'cs2',
    name: 'Counter-Strike 2',
    genre: 'FPS / Competitive',
    logo: 'https://media.printables.com/media/prints/993971/images/7567942_39fd2e55-5ff1-43ef-a3a2-532a95d43dd4_93a75339-5509-492d-bac0-9c0ca1ede73d/thumbs/cover/800x800/jpg/f75dd04fa12445a8ec43be65fa16ff1b8d2bf82e.jpg',
    gpuWeight: 0.40, cpuWeight: 0.52, ramWeight: 0.08,
    baseFPS: 210, maxFPS: 550,
    curve: 1.1, vram_req: 4, // High FPS scaling
    rtMultiplier: 1.0,
    tags: ['Low Settings', 'High FPS Mode', 'Source 2'],
    accent: '#2563eb',
  },
  {
    id: 'starfield',
    name: 'Starfield',
    genre: 'Sci-Fi RPG',
    logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRnqaTvMn-NTktBhWB8qcQ3Lv71C8lQjas_d9DoORP_xN5w0Hv-U3La1eSFuREmgzKeCA7t_g&s=10',
    gpuWeight: 0.60, cpuWeight: 0.32, ramWeight: 0.08,
    baseFPS: 62, maxFPS: 130,
    curve: 0.85, vram_req: 10,
    rtMultiplier: 1.0,
    tags: ['Ultra Settings', 'DirectX 12'],
    accent: '#4488ff',
  },
  {
    id: 'alan_wake2',
    name: 'Alan Wake 2',
    genre: 'Horror / Action',
    logo: 'https://upload.wikimedia.org/wikipedia/en/e/ed/Alan_Wake_2_box_art.jpg',
    gpuWeight: 0.88, cpuWeight: 0.08, ramWeight: 0.04,
    baseFPS: 45, maxFPS: 120,
    curve: 0.78, vram_req: 12,
    rtMultiplier: 0.55,
    tags: ['Path Tracing', 'DLSS 3.5', 'Ultra+'],
    accent: '#88aaff',
  },
  {
    id: 'fortnite',
    name: 'Fortnite',
    genre: 'Battle Royale',
    logo: 'https://upload.wikimedia.org/wikipedia/commons/7/7c/Fortnite_F_lettermark_logo.png',
    gpuWeight: 0.55, cpuWeight: 0.35, ramWeight: 0.10,
    baseFPS: 145, maxFPS: 360,
    curve: 1.0, vram_req: 6,
    rtMultiplier: 0.70,
    tags: ['Epic Settings', 'Nanite', 'DirectX 12'],
    accent: '#22c55e',
  },
];

/** 
 * Calculate FPS for a specific game and build.
 * Deterministic engine with resolution matrix and VRAM pressure modeling.
 */
function _calculateGameResult(game, subject) {
  const cpu = getProduct(subject.CPU);
  const gpu = getProduct(subject.GPU);
  const ram = subject.RAM ? getProduct(subject.RAM) : null;
  const stor = subject.Storage ? getProduct(subject.Storage) : null;

  // 1. Unified Component Scoring
  const cpuScore = scoreComponent(cpu);
  const cpuHasIgpu = cpu && (typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpu) : false);
  let gpuScore = scoreComponent(gpu);
  if (!gpu && cpuHasIgpu) {
    gpuScore = Math.max(18, Math.min(45, Math.round(cpuScore * 0.40)));
  }
  const ramScore = scoreComponent(ram);
  const storScore = scoreComponent(stor);

  // 2. Weighted Composite Calculation
  const composite = (
    gpuScore * game.gpuWeight +
    cpuScore * game.cpuWeight +
    ramScore * game.ramWeight +
    storScore * 0.02
  );

  // 3. Deterministic FPS mapping using per-game curve
  const t = Math.min(composite / 100, 1);
  const finalFPS = Math.round(game.baseFPS + (game.maxFPS - game.baseFPS) * (t ** (game.curve || 0.85)));

  // 4. Matrix Calculation (Resolution x Settings)
  const resolutions = {
    '1080p': { mult: 1.55, vram: 0.6 },
    '1440p': { mult: 1.00, vram: 0.8 },
    '4K':    { mult: 0.52, vram: 1.0 }
  };
  
  const settings = {
    'Low':   { mult: 1.85, vram: 0.7 },
    'Med':   { mult: 1.40, vram: 0.85 },
    'Ultra': { mult: 1.00, vram: 1.0 }
  };

  const gpuVram = gpu?.vram || (cpuHasIgpu ? 2 : 8);
  const matrix = {};

  for (const [res, rData] of Object.entries(resolutions)) {
    matrix[res] = {};
    for (const [set, sData] of Object.entries(settings)) {
      let mFps = Math.round(finalFPS * rData.mult * sData.mult);
      
      // VRAM Pressure Gradient
      // Calculate how much VRAM this combo needs vs what we have
      const vramReq = game.vram_req * rData.vram * sData.vram;
      const pressure = vramReq / gpuVram;
      
      if (pressure > 1.0) {
        // Apply a smooth exponential penalty based on pressure
        // A pressure of 1.2 (20% over) leads to significant frame drops
        const penalty = Math.pow(0.5, (pressure - 1) * 3);
        mFps = Math.round(mFps * Math.max(0.2, penalty));
      }
      
      matrix[res][set] = mFps;
    }
  }

  // Final stats for Ultra/1440p
  const rtPower = (gpu?.bench_rt || 50) / 100;
  const rtFPS = Math.round(finalFPS * game.rtMultiplier * (0.5 + 0.5 * rtPower));
  const grade = finalFPS >= 144 ? 'S' : finalFPS >= 100 ? 'A' : finalFPS >= 60 ? 'B' : finalFPS >= 45 ? 'C' : 'D';
  const bottleneck = (cpuScore * game.cpuWeight) > (gpuScore * game.gpuWeight * 1.4) ? 'CPU' 
                   : (gpuScore * game.gpuWeight) > (cpuScore * game.cpuWeight * 1.4) ? 'GPU' 
                   : 'Balanced';

  return { 
    fps: finalFPS, 
    rtFPS, 
    frametimeMs: (1000 / finalFPS).toFixed(1), 
    grade, 
    bottleneck, 
    composite, 
    matrix 
  };
}

/** Compute build score using the unified engine in features.js */
function calcBuildScore(build) {
  const cpu = build.CPU ? getProduct(build.CPU) : null;
  const cpuHasIgpu = cpu && (typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpu) : false);
  if (!build.CPU || (!build.GPU && !cpuHasIgpu)) return null;
  const { report, isEstimate } = calcRigRating(build);
  const tier = getRigLabel(report.final);
  
  return {
    score: report.final,
    tier: {
      label: tier.label.replace(' / FLAGSHIP', ''),
      color: tier.color,
      glow: tier.color + '44'
    },
    bottleneck: report.bottleneck === 'Balanced' 
      ? 'Balanced — great component synergy'
      : `${report.bottleneck} — system has potential performance limitations`,
    cpuScore: report.cpu,
    gpuScore: report.gpu,
    ramScore: report.ram,
    storScore: report.storage,
    gamingTier: report.gamingTier
  };
}

// Benchmark UI Logic

let benchmarkRunning = false;

/** Open benchmark results */
function openBenchmark() {
  const build = DB.getBuild();
  const cpu = build.CPU ? getProduct(build.CPU) : null;
  const cpuHasIgpu = cpu && (typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpu) : false);
  if (!build.CPU || (!build.GPU && !cpuHasIgpu)) {
    showToast('Need at least a CPU and Graphics (dedicated GPU or CPU with integrated graphics) to benchmark', 'error');
    return;
  }

  // Reset modal state
  document.getElementById('benchmarkModal').classList.add('open');
  document.getElementById('bmPreRun').style.display = 'block';
  document.getElementById('bmRunning').style.display = 'none';
  document.getElementById('bmResults').style.display = 'none';

  // Populate pre-run summary
  renderBenchmarkPreview(build);
}


function closeBenchmarkModal() {
  document.getElementById('benchmarkModal').classList.remove('open');
  benchmarkRunning = false;
}

/** Component preview helper */
function renderBenchmarkPreview(build) {
  const cpu = build.CPU ? getProduct(build.CPU) : null;
  const cpuHasIgpu = cpu && (typeof hasIntegratedGraphics === 'function' ? hasIntegratedGraphics(cpu) : false);
  const parts = [
    { label: 'CPU',     id: build.CPU },
    { label: 'GPU',     id: build.GPU, isIgpu: !build.GPU && cpuHasIgpu, customName: !build.GPU && cpuHasIgpu ? (typeof getCpuIgpuName === 'function' ? getCpuIgpuName(cpu) : 'Integrated Graphics') : null },
    { label: 'RAM',     id: build.RAM },
    { label: 'Storage', id: build.Storage },
  ].filter(p => p.id || p.isIgpu);

  document.getElementById('bmBuildPreview').innerHTML = parts.map(p => {
    if (p.isIgpu) {
      return `
        <div class="bm-part-chip" style="border-color:rgba(16,185,129,0.3);background:rgba(16,185,129,0.06)">
          <span style="opacity:0.7;font-size:0.7rem;margin-right:4px;color:#10b981">${p.label} (iGPU):</span>
          <span style="color:#10b981;font-weight:600">${p.customName}</span>
        </div>`;
    }
    const prod = getProduct(p.id);
    if (!prod) return '';
    const isAvail = typeof isProductAvailable === 'function' ? isProductAvailable(prod.id) : true;
    return `
      <div class="bm-part-chip" style="${!isAvail ? 'border-color:rgba(239,68,68,0.4);background:rgba(239,68,68,0.05)' : ''}">
        <span style="opacity:0.6;font-size:0.7rem;margin-right:4px">${p.label}:</span>
        <span>${prod.name}</span>
        ${!isAvail ? '<span class="slot-stock-badge oos" style="margin-left:6px;font-size:0.58rem;padding:0 5px">Not Available</span>' : ''}
      </div>`;
  }).join('');
}

/** Start benchmark sequence */
async function startBenchmark() {
  if (benchmarkRunning) return;
  benchmarkRunning = true;

  const build = DB.getBuild();

  document.getElementById('bmPreRun').style.display = 'none';
  document.getElementById('bmRunning').style.display = 'block';
  document.getElementById('bmResults').style.display = 'none';

  const progressBar = document.getElementById('bmProgressBar');
  const progressPct = document.getElementById('bmProgressPct');
  const bmCurrentGame = document.getElementById('bmCurrentGame');
  const bmCurrentFPS = document.getElementById('bmCurrentFPS');
  const bmLiveLog = document.getElementById('bmLiveLog');

  bmLiveLog.innerHTML = '';
  progressBar.style.width = '0%';

  const results = [];
  const total = GAMES.length;

  for (let i = 0; i < total; i++) {
    if (!benchmarkRunning) break;

    const game = GAMES[i];
    const pct = Math.round(((i) / total) * 100);

    // Update header
    bmCurrentGame.textContent = `Testing: ${game.name}`;
    progressBar.style.width = pct + '%';
    progressPct.textContent = pct + '%';
    bmCurrentFPS.textContent = '...';

    bmLiveLog.innerHTML += `<div class="bm-log-line loading"> Analyzing ${game.name}...</div>`;
    bmLiveLog.scrollTop = bmLiveLog.scrollHeight;
    await sleep(250 + Math.random() * 200);

    const result = _calculateGameResult(game, build);
    
    // Rapid FPS Counting Animation
    let displayFPS = Math.round(result.fps * 0.2);
    const step = Math.ceil(result.fps / 15);
    while (displayFPS < result.fps) {
      displayFPS = Math.min(displayFPS + step, result.fps);
      bmCurrentFPS.textContent = displayFPS + ' FPS';
      await sleep(25);
    }
    bmCurrentFPS.textContent = result.fps + ' FPS';

    // Log result
    const gradeClass = { S: 'grade-s', A: 'grade-a', B: 'grade-b', C: 'grade-c', D: 'grade-d' }[result.grade];
    bmLiveLog.innerHTML += `
      <div class="bm-log-line done">
        <img class="bm-log-logo" src="${game.logo}" alt="${game.name}"
             onerror="this.style.display='none'">
        ${game.name}
        <span class="bm-log-fps">${result.fps} avg FPS</span>
        <span class="bm-grade ${gradeClass}">${result.grade}</span>
      </div>`;
    bmLiveLog.scrollTop = bmLiveLog.scrollHeight;

    results.push({ game, result });
    await sleep(150);
  }

  // Final progress
  progressBar.style.width = '100%';
  progressPct.textContent = '100%';
  bmCurrentGame.textContent = 'Benchmark Complete!';
  bmCurrentFPS.textContent = '';

  await sleep(600);

  // Show full results
  benchmarkRunning = false;
  renderBenchmarkResults(build, results);
}

/** Render results report */
function renderBenchmarkResults(subject, results) {
  document.getElementById('bmRunning').style.display = 'none';
  document.getElementById('bmResults').style.display = 'block';

  const buildScore = calcBuildScore(subject);
  
  const cpu  = getProduct(subject.CPU);
  const gpu  = getProduct(subject.GPU);
  const ram  = subject.RAM     ? getProduct(subject.RAM)     : null;
  const stor = subject.Storage ? getProduct(subject.Storage) : null;

  //  Overall score banner 
  document.getElementById('bmScoreBanner').innerHTML = `
    <div class="bm-tier-badge" style="color:${buildScore.tier.color};box-shadow:0 0 30px ${buildScore.tier.glow}">
      ${buildScore.tier.label}
    </div>
    <div class="bm-overall-score" style="color:${buildScore.tier.color}">
      ${buildScore.score}<span>/100</span>
    </div>
    <div style="margin: 0.5rem 0 1rem; font-weight: 700; color: var(--text2); font-size: 0.9rem; text-transform: uppercase; letter-spacing: 1px;">
      Target: <span style="color:var(--accent)">${buildScore.gamingTier} Gaming</span>
    </div>
    <div class="bm-bottleneck-note">
      ${buildScore.bottleneck.includes('Balanced')
      ? `<span style="color:var(--green)"> ${buildScore.bottleneck}</span>`
      : `<span style="color:var(--yellow)"> ${buildScore.bottleneck}</span>`}
    </div>
    <div class="bm-component-scores">
      ${_scoreBar('CPU',     buildScore.cpuScore,  cpu?.name  || '—', '#2563eb')}
      ${_scoreBar('GPU',     buildScore.gpuScore,  gpu?.name  || '—', '#7c3aed')}
      ${_scoreBar('RAM',     buildScore.ramScore,  ram?.name  || '—', '#ff6b35')}
      ${_scoreBar('Storage', buildScore.storScore, stor?.name || '—', '#06b6d4')}
    </div>
    
    </div>`;

  //  Per-game results 
  document.getElementById('bmGameResults').innerHTML = results.map(({ game, result }) => {
    const fpsBarWidth = Math.min((result.fps / game.maxFPS) * 100, 100);
    const gradeClass = { S: 'grade-s', A: 'grade-a', B: 'grade-b', C: 'grade-c', D: 'grade-d' }[result.grade];

    // FPS target lines
    const targets = [
      { fps: 60, label: '60', pct: (60 / game.maxFPS) * 100 },
      { fps: 120, label: '120', pct: (120 / game.maxFPS) * 100 },
      { fps: 165, label: '165', pct: (165 / game.maxFPS) * 100 },
    ].filter(t => t.pct <= 105);

    return `
      <div class="bm-game-card">
        <div class="bm-game-header">
          <div class="bm-game-icon">
            <img class="bm-game-logo-img" src="${game.logo}" alt="${game.name}"
                 onerror="this.style.display='none';this.parentElement.innerHTML='<span class=bm-game-icon-fallback>${game.icon}</span>'">
          </div>
          <div class="bm-game-meta">
            <div class="bm-game-name">${game.name}</div>
            <div class="bm-game-genre">${game.genre}</div>
            <div class="bm-game-tags">
              ${game.tags.map(t => `<span class="bm-tag">${t}</span>`).join('')}
            </div>
          </div>
          <div class="bm-game-summary">
            <div class="bm-summary-main">
              <span class="bm-summary-fps" style="color:${game.accent}">${result.fps}</span>
              <span class="bm-summary-unit">AVG FPS</span>
            </div>
            <div class="bm-grade ${gradeClass}">${result.grade}</div>
          </div>
        </div>
        
        <div class="bm-matrix-container">
          <table class="bm-matrix-table">
            <thead>
              <tr>
                <th>PRESET</th>
                <th>1080P</th>
                <th>1440P</th>
                <th>4K</th>
              </tr>
            </thead>
            <tbody>
              ${['Low', 'Med', 'Ultra'].map(set => `
                <tr>
                  <td class="bm-matrix-set">${set}</td>
                  <td class="${result.matrix['1080p'][set] >= 60 ? 'fps-good' : 'fps-low'}">${result.matrix['1080p'][set]}</td>
                  <td class="${result.matrix['1440p'][set] >= 60 ? 'fps-good' : 'fps-low'}">${result.matrix['1440p'][set]}</td>
                  <td class="${result.matrix['4K'][set] >= 60 ? 'fps-good' : 'fps-low'}">${result.matrix['4K'][set]}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="bm-game-footer">
          ${game.rtMultiplier < 1 ? `
            <div class="bm-rt-info">
              <span class="rt-label">RT ON:</span>
              <span class="rt-val">${result.rtFPS} FPS</span>
            </div>` : '<div></div>'}
          <div class="bm-bottleneck-chip ${result.bottleneck === 'Balanced' ? 'bal' : result.bottleneck.toLowerCase()}">
            ${result.bottleneck === 'Balanced' ? 'Balanced' : `${result.bottleneck} Bound`}
          </div>
        </div>
      </div>`;
  }).join('');

  // Animate bars
  requestAnimationFrame(() => {
    document.querySelectorAll('.bm-fps-bar-fill').forEach((bar, i) => {
      setTimeout(() => {
        bar.style.transition = 'width 0.8s cubic-bezier(0.16, 1, 0.3, 1)';
        bar.style.width = bar.dataset.target + '%';
      }, i * 80);
    });
  });

  //  Avg FPS summary 
  const avgFPS = Math.round(results.reduce((s, r) => s + r.result.fps, 0) / results.length);
  document.getElementById('bmAvgFPS').innerHTML = `
    <span style="font-size:2rem;font-weight:700;color:var(--accent)">${avgFPS}</span>
    <span style="color:var(--text2);font-size:0.85rem">avg FPS across all games</span>`;
}

/*  helpers  */
function _scoreBar(label, score, name, color) {
  return `
    <div class="bm-comp-score-row">
      <span class="bm-comp-label">${label}</span>
      <div class="bm-comp-bar-bg">
        <div class="bm-comp-bar-fill" style="width:${score}%;background:${color}"></div>
      </div>
      <span class="bm-comp-val">${score}</span>
      <span class="bm-comp-name">${name}</span>
    </div>`;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}