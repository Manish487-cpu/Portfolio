/* =========================================================
   Manish Chandra — Interactive 3D Data Analyst Portfolio
   Pure Zero-Dependency Perspective 3D Engine + UI Logic
   ========================================================= */

(() => {
  'use strict';

  /* ---------- Motion Preference State ---------- */
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let motionEnabled = !prefersReduced;

  const motionToggle = document.getElementById('motion-toggle');
  const motionLabel = document.getElementById('motion-label');
  const syncMotionUI = () => {
    if (!motionToggle || !motionLabel) return;
    motionToggle.setAttribute('aria-pressed', String(motionEnabled));
    motionLabel.textContent = motionEnabled ? '3D Motion: ON' : '3D Motion: OFF';
  };
  syncMotionUI();

  if (motionToggle) {
    motionToggle.addEventListener('click', () => {
      motionEnabled = !motionEnabled;
      syncMotionUI();
      if (!motionEnabled) {
        document.querySelectorAll('.tilt-card').forEach((card) => {
          card.style.transform = '';
        });
      }
    });
  }

  /* ---------- Header Scroll & Mobile Menu ---------- */
  const header = document.getElementById('site-header');
  const navToggle = document.getElementById('nav-toggle');
  const navMenu = document.getElementById('nav-menu');

  window.addEventListener('scroll', () => {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 24);
  }, { passive: true });

  if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
      const open = navMenu.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    navMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        navMenu.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---------- Dynamic Year ---------- */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- Typed Role Rotator ---------- */
  const roleEl = document.getElementById('typed-role');
  const roles = [
    'Aspiring Data Analyst',
    'Machine Learning Builder',
    'Power BI & SQL Developer',
    'B.E. CSE · Panjab University'
  ];
  let roleIdx = 0;
  let charIdx = roles[0].length;
  let deleting = false;

  const tickRole = () => {
    if (!roleEl) return;
    if (!motionEnabled) {
      roleEl.textContent = roles[0];
      setTimeout(tickRole, 600);
      return;
    }
    const current = roles[roleIdx];
    if (!deleting) {
      charIdx++;
      roleEl.textContent = current.slice(0, charIdx);
      if (charIdx >= current.length) {
        deleting = true;
        setTimeout(tickRole, 1750);
        return;
      }
      setTimeout(tickRole, 58);
    } else {
      charIdx--;
      roleEl.textContent = current.slice(0, charIdx);
      if (charIdx <= 0) {
        deleting = false;
        roleIdx = (roleIdx + 1) % roles.length;
        setTimeout(tickRole, 260);
        return;
      }
      setTimeout(tickRole, 32);
    }
  };
  setTimeout(tickRole, 1400);

  /* ---------- Animated Stat Counters ---------- */
  const animateCounters = () => {
    document.querySelectorAll('[data-count]').forEach((el) => {
      const target = Number(el.dataset.count);
      const suffix = el.dataset.suffix || '';
      if (!motionEnabled) {
        el.textContent = `${target}${suffix}`;
        return;
      }
      const duration = 1100;
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = `${Math.round(target * eased)}${suffix}`;
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  };
  animateCounters();

  /* ---------- 3D Background Scene Engine ---------- */
  const canvas = document.getElementById('scene3d');
  const ctx = canvas ? canvas.getContext('2d') : null;

  let activeScene = 'sphere'; // 'sphere' | 'grid' | 'bars'
  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const resizeMain = () => {
    if (!canvas || !ctx) return;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resizeMain();
  window.addEventListener('resize', resizeMain);

  // Build reusable 3D geometries
  const SPHERE_COUNT = 120;
  const spherePts = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < SPHERE_COUNT; i++) {
    const y = 1 - (i / (SPHERE_COUNT - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    spherePts.push({
      x: Math.cos(theta) * r * 240,
      y: y * 240,
      z: Math.sin(theta) * r * 240,
      phase: i * 0.37,
      amber: i % 9 === 0
    });
  }

  // Ambient starfield / data dust (symmetric around origin)
  const dust = Array.from({ length: 110 }, (_, i) => ({
    x: Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 1600 - 800,
    y: Math.abs((Math.sin(i * 78.233) * 19582.345) % 1) * 1100 - 550,
    z: ((i * 73) % 1200) - 400,
    r: (i % 3 === 0) ? 1.9 : 1.2
  }));

  // 3D Telemetry Bar Monoliths (7x7 matrix)
  const bars = [];
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -3; gz <= 3; gz++) {
      bars.push({
        gx,
        gz,
        seed: (gx * 1.7 + gz * 2.3),
        amber: (Math.abs(gx) + Math.abs(gz)) % 4 === 0
      });
    }
  }

  // Camera state with orbit drag + mouse parallax + scroll choreography
  const cam = {
    rotX: 0.24,
    rotY: 0,
    targetRotX: 0.24,
    targetRotY: 0,
    mouseX: 0,
    mouseY: 0,
    dragX: 0,
    dragY: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    scrollPct: 0
  };

  window.addEventListener('pointermove', (e) => {
    cam.mouseX = (e.clientX / Math.max(1, width) - 0.5) * 2;
    cam.mouseY = (e.clientY / Math.max(1, height) - 0.5) * 2;
    if (cam.dragging) {
      const dx = e.clientX - cam.lastX;
      const dy = e.clientY - cam.lastY;
      cam.dragY += dx * 0.0055;
      cam.dragX = Math.max(-1.05, Math.min(1.05, cam.dragX + dy * 0.0045));
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
    }
  }, { passive: true });

  // Allow dragging anywhere on empty background to orbit 3D scene
  document.addEventListener('pointerdown', (e) => {
    const t = e.target;
    if (
      t instanceof Element &&
      t.closest('a, button, input, textarea, select, dialog, .tilt-card, #skill-sphere, .glass-panel, .scene-switcher, header')
    ) {
      return;
    }
    cam.dragging = true;
    cam.lastX = e.clientX;
    cam.lastY = e.clientY;
  });
  window.addEventListener('pointerup', () => {
    cam.dragging = false;
  });

  window.addEventListener('scroll', () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    cam.scrollPct = window.scrollY / maxScroll;
  }, { passive: true });

  // Scene switcher buttons
  document.querySelectorAll('.scene-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeScene = btn.dataset.scene || 'sphere';
      document.querySelectorAll('.scene-pill').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
    });
  });

  const project3D = (x, y, z, rx, ry, cx, cy, fov = 680, zOffset = 720) => {
    // Rotate Y
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;

    // Rotate X
    const cosX = Math.cos(rx);
    const sinX = Math.sin(rx);
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    const depth = z2 + zOffset;
    if (depth < 40) return null;
    const scale = fov / depth;
    return {
      x: cx + x1 * scale,
      y: cy + y2 * scale,
      z: z2,
      scale
    };
  };

  let t = 0;
  const drawBackgroundScene = () => {
    if (!ctx) return;
    if (motionEnabled) t += 0.008;

    ctx.clearRect(0, 0, width, height);

    // Smooth camera orientation blending
    const autoY = motionEnabled ? t * 0.42 : 0;
    cam.targetRotY = autoY + cam.dragY + cam.mouseX * 0.35 + cam.scrollPct * 1.4;
    cam.targetRotX = 0.22 + cam.dragX - cam.mouseY * 0.2 + cam.scrollPct * 0.38;
    cam.rotY += (cam.targetRotY - cam.rotY) * 0.05;
    cam.rotX += (cam.targetRotX - cam.rotX) * 0.05;

    // Shift focal point between headline and HUD card on desktop hero
    const cx = width > 960 ? width * 0.56 - cam.scrollPct * width * 0.08 : width * 0.5;
    const cy = height * 0.48;

    // 1. Ambient 3D starfield / data dust
    dust.forEach((p) => {
      const zShift = ((p.z + (motionEnabled ? t * 40 : 0)) % 1200 + 1200) % 1200 - 400;
      const proj = project3D(p.x, p.y, zShift, cam.rotX * 0.3, cam.rotY * 0.25, width * 0.5, height * 0.5, 650, 760);
      if (!proj) return;
      const alpha = Math.max(0.05, Math.min(0.42, proj.scale * 0.38));
      ctx.fillStyle = `rgba(148, 210, 238, ${alpha})`;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, p.r * Math.min(1.5, proj.scale), 0, Math.PI * 2);
      ctx.fill();
    });

    if (activeScene === 'sphere') {
      // Orbiting telemetry rings
      [295, 345].forEach((radius, idx) => {
        ctx.beginPath();
        const segs = 72;
        const tilt = idx === 0 ? 0.42 : -0.58;
        let started = false;
        for (let i = 0; i <= segs; i++) {
          const ang = (i / segs) * Math.PI * 2;
          const rx = Math.cos(ang) * radius;
          const rz = Math.sin(ang) * radius;
          const ry = Math.sin(ang * (idx === 0 ? 1 : 2)) * radius * tilt * 0.45;
          const pr = project3D(rx, ry, rz, cam.rotX, cam.rotY + (idx === 0 ? 0 : t * 0.5), cx, cy, 700, 740);
          if (!pr) continue;
          if (!started) { ctx.moveTo(pr.x, pr.y); started = true; }
          else ctx.lineTo(pr.x, pr.y);
        }
        ctx.strokeStyle = idx === 0 ? 'rgba(34, 211, 238, 0.24)' : 'rgba(245, 158, 11, 0.20)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });

      // Project sphere nodes
      const projected = [];
      for (let i = 0; i < spherePts.length; i++) {
        const p = spherePts[i];
        const pulse = motionEnabled ? 1 + Math.sin(t * 2.4 + p.phase) * 0.055 : 1;
        const pr = project3D(p.x * pulse, p.y * pulse, p.z * pulse, cam.rotX, cam.rotY, cx, cy, 700, 740);
        if (pr) projected.push({ ...pr, amber: p.amber, idx: i });
      }

      // Connect nearby neighbors
      for (let i = 0; i < projected.length; i++) {
        const a = projected[i];
        for (let j = i + 1; j < projected.length; j++) {
          const b = projected[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 4900) {
            const alpha = (1 - distSq / 4900) * 0.26 * Math.min(1, (a.scale + b.scale) * 0.45);
            ctx.strokeStyle = (a.amber || b.amber)
              ? `rgba(245, 158, 11, ${alpha * 0.85})`
              : `rgba(34, 211, 238, ${alpha})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Depth-sorted nodes
      projected.sort((a, b) => b.z - a.z);
      for (const n of projected) {
        const radius = Math.max(1.2, n.scale * (n.amber ? 3.5 : 2.3));
        const alpha = Math.max(0.18, Math.min(0.95, n.scale * 0.88));
        ctx.fillStyle = n.amber
          ? `rgba(245, 158, 11, ${alpha})`
          : `rgba(34, 211, 238, ${alpha})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (activeScene === 'grid') {
      // 3D undulating neural wave surface
      const cols = 20;
      const rows = 14;
      const step = 48;
      const grid = [];

      for (let r = 0; r < rows; r++) {
        const rowArr = [];
        for (let c = 0; c < cols; c++) {
          const wx = (c - cols / 2) * step;
          const wz = (r - rows / 2) * step;
          const wy = 110 + Math.sin(c * 0.5 + t * 2.2) * 34 + Math.cos(r * 0.55 + t * 1.8) * 30;
          const pr = project3D(wx, wy, wz, cam.rotX + 0.32, cam.rotY * 0.45, width * 0.5, height * 0.54, 720, 740);
          rowArr.push(pr);
        }
        grid.push(rowArr);
      }

      ctx.lineWidth = 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p = grid[r][c];
          if (!p) continue;
          const right = c + 1 < cols ? grid[r][c + 1] : null;
          const down = r + 1 < rows ? grid[r + 1][c] : null;
          const alpha = Math.max(0.08, Math.min(0.45, p.scale * 0.35));
          ctx.strokeStyle = `rgba(34, 211, 238, ${alpha})`;
          if (right) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(right.x, right.y);
            ctx.stroke();
          }
          if (down) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(down.x, down.y);
            ctx.stroke();
          }
          if ((r + c) % 4 === 0) {
            ctx.fillStyle = (r % 3 === 0) ? `rgba(245, 158, 11, ${alpha * 1.5})` : `rgba(34, 211, 238, ${alpha * 1.6})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(1.2, p.scale * 2.2), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else {
      // 3D animated telemetry bar matrix
      const sorted = bars.map((b) => {
        const bx = b.gx * 58;
        const bz = b.gz * 58;
        const h = 40 + (Math.sin(b.seed + t * 2.1) * 0.5 + 0.5) * 185;
        const base = project3D(bx, 130, bz, cam.rotX + 0.25, cam.rotY * 0.7, cx, cy, 740, 760);
        const top = project3D(bx, 130 - h, bz, cam.rotX + 0.25, cam.rotY * 0.7, cx, cy, 740, 760);
        return { base, top, amber: b.amber, z: base ? base.z : 9999 };
      }).filter((b) => b.base && b.top).sort((a, b) => b.z - a.z);

      for (const b of sorted) {
        const w = Math.max(4, b.base.scale * 13);
        const alpha = Math.max(0.18, Math.min(0.82, b.base.scale * 0.65));
        const grad = ctx.createLinearGradient(b.top.x, b.top.y, b.base.x, b.base.y);
        if (b.amber) {
          grad.addColorStop(0, `rgba(245, 158, 11, ${alpha})`);
          grad.addColorStop(1, `rgba(245, 158, 11, 0.06)`);
        } else {
          grad.addColorStop(0, `rgba(34, 211, 238, ${alpha})`);
          grad.addColorStop(1, `rgba(34, 211, 238, 0.06)`);
        }
        ctx.strokeStyle = grad;
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.base.x, b.base.y);
        ctx.lineTo(b.top.x, b.top.y);
        ctx.stroke();

        // Glowing cap
        ctx.fillStyle = b.amber ? `rgba(253, 224, 71, ${alpha})` : `rgba(186, 244, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(b.top.x, b.top.y, w * 0.38, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    requestAnimationFrame(drawBackgroundScene);
  };
  drawBackgroundScene();

  /* ---------- Interactive 3D Skill Constellation ---------- */
  const skillCanvas = document.getElementById('skill-sphere');
  const sCtx = skillCanvas ? skillCanvas.getContext('2d') : null;
  const readoutTag = document.querySelector('.readout-tag');
  const readoutName = document.getElementById('readout-name');
  const readoutDesc = document.getElementById('readout-desc');

  const skills = [
    { name: 'Python', cat: 'dev', desc: 'Core language for analytics, automation, ML & web apps' },
    { name: 'SQL', cat: 'dev', desc: 'Querying, joins, CTEs, and relational analytics' },
    { name: 'MySQL', cat: 'dev', desc: 'Relational database design & management' },
    { name: 'SQLite', cat: 'dev', desc: 'Star-schema warehouses & app persistence' },
    { name: 'C / C++', cat: 'dev', desc: 'Data structures, algorithms, and systems basics' },
    { name: 'Flask', cat: 'dev', desc: 'Web apps serving LoanPredict AI & Visa Analysis Maker' },
    { name: 'FastAPI', cat: 'dev', desc: 'High-speed ML inference API for FairMargin' },
    { name: 'Pandas', cat: 'ml', desc: 'Data cleaning, wrangling, feature engineering & EDA' },
    { name: 'NumPy', cat: 'ml', desc: 'Numerical computing & vectorized operations' },
    { name: 'Polars', cat: 'ml', desc: 'Fast columnar data pipelines for FairMargin' },
    { name: 'Scikit-learn', cat: 'ml', desc: 'Classification, regression, evaluation & calibration' },
    { name: 'CatBoost', cat: 'ml', desc: 'Multi-quantile gradient boosting for pricing' },
    { name: 'SciPy', cat: 'ml', desc: 'Chi-Square & Mann-Whitney U hypothesis testing' },
    { name: 'SHAP', cat: 'ml', desc: 'TreeExplainer feature attribution & transparency' },
    { name: 'TensorFlow', cat: 'ml', desc: 'Foundational deep learning workflows (Basic)' },
    { name: 'Power BI', cat: 'analytics', desc: 'Interactive dashboards & retail KPI storytelling' },
    { name: 'Excel', cat: 'analytics', desc: 'Structured spreadsheets, pivot analysis & reporting' },
    { name: 'Matplotlib', cat: 'analytics', desc: 'Custom statistical plots & visual exploration' },
    { name: 'Seaborn', cat: 'analytics', desc: 'Distribution plots, heatmaps & EDA graphics' },
    { name: 'Statistics', cat: 'analytics', desc: 'Applied stats, survival curves & error slicing' }
  ];

  const skillNodes = skills.map((s, i) => {
    const y = 1 - (i / (skills.length - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i * 1.1;
    return {
      ...s,
      x: Math.cos(theta) * r * 126,
      y: y * 126,
      z: Math.sin(theta) * r * 126,
      sx: 0,
      sy: 0,
      scale: 1
    };
  });

  let skillFilter = 'all';
  let sRotX = 0.25;
  let sRotY = 0;
  let sVelX = 0;
  let sVelY = 0.004;
  let sDragging = false;
  let sLastX = 0;
  let sLastY = 0;
  let sPointerX = -999;
  let sPointerY = -999;
  let hoveredSkill = null;

  const resizeSkillCanvas = () => {
    if (!skillCanvas || !sCtx) return;
    const rect = skillCanvas.getBoundingClientRect();
    skillCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
    skillCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
    sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resizeSkillCanvas();
  window.addEventListener('resize', resizeSkillCanvas);

  if (skillCanvas) {
    skillCanvas.addEventListener('pointerdown', (e) => {
      sDragging = true;
      sLastX = e.clientX;
      sLastY = e.clientY;
    });
    window.addEventListener('pointerup', () => { sDragging = false; });
    skillCanvas.addEventListener('pointermove', (e) => {
      const rect = skillCanvas.getBoundingClientRect();
      sPointerX = e.clientX - rect.left;
      sPointerY = e.clientY - rect.top;
      if (sDragging) {
        const dx = e.clientX - sLastX;
        const dy = e.clientY - sLastY;
        sVelY = dx * 0.007;
        sVelX = dy * 0.007;
        sRotY += sVelY;
        sRotX = Math.max(-1.2, Math.min(1.2, sRotX + sVelX));
        sLastX = e.clientX;
        sLastY = e.clientY;
      }
    });
    skillCanvas.addEventListener('pointerleave', () => {
      sPointerX = -999;
      sPointerY = -999;
    });
    skillCanvas.addEventListener('click', () => {
      if (hoveredSkill && readoutName && readoutDesc && readoutTag) {
        readoutTag.textContent = hoveredSkill.cat.toUpperCase();
        readoutName.textContent = hoveredSkill.name;
        readoutDesc.textContent = hoveredSkill.desc;
      }
    });
  }

  const drawSkillSphere = () => {
    if (!skillCanvas || !sCtx) return;
    const rect = skillCanvas.getBoundingClientRect();
    const sw = rect.width;
    const sh = rect.height;
    if (sw === 0 || sh === 0) {
      requestAnimationFrame(drawSkillSphere);
      return;
    }

    if (!sDragging && motionEnabled) {
      sRotY += 0.0045 + sVelY * 0.25;
      sRotX = Math.max(-1.1, Math.min(1.1, sRotX + sVelX * 0.25));
      sVelX *= 0.94;
      sVelY *= 0.94;
    }

    sCtx.clearRect(0, 0, sw, sh);
    const cx = sw * 0.5;
    const cy = sh * 0.5;
    const rad = Math.min(sw, sh) * 0.36;

    // Subtle wireframe rings
    sCtx.strokeStyle = 'rgba(34, 211, 238, 0.1)';
    sCtx.lineWidth = 1;
    sCtx.beginPath();
    sCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    sCtx.stroke();

    const projected = skillNodes.map((n) => {
      const pr = project3D(
        n.x * (rad / 126),
        n.y * (rad / 126),
        n.z * (rad / 126),
        sRotX,
        sRotY,
        cx,
        cy,
        420,
        360
      );
      return pr ? { node: n, ...pr } : null;
    }).filter(Boolean).sort((a, b) => b.z - a.z);

    // Find hovered node (front-most near pointer)
    let newHover = null;
    let bestDist = 36;
    for (let i = projected.length - 1; i >= 0; i--) {
      const p = projected[i];
      const d = Math.hypot(sPointerX - p.x, sPointerY - p.y);
      if (d < bestDist) {
        bestDist = d;
        newHover = p.node;
      }
    }
    if (newHover !== hoveredSkill) {
      hoveredSkill = newHover;
      if (hoveredSkill && readoutName && readoutDesc && readoutTag) {
        readoutTag.textContent = hoveredSkill.cat === 'ml' ? 'ML & DATA' : hoveredSkill.cat === 'analytics' ? 'ANALYTICS & BI' : 'CODE & DB';
        readoutName.textContent = hoveredSkill.name;
        readoutDesc.textContent = hoveredSkill.desc;
      }
    }

    // Draw nodes
    for (const p of projected) {
      const matches = skillFilter === 'all' || p.node.cat === skillFilter;
      const isHover = hoveredSkill === p.node;
      const depthAlpha = Math.max(0.24, Math.min(1, (p.scale - 0.5) * 1.1));
      const alpha = matches ? depthAlpha : depthAlpha * 0.2;
      const fontSize = Math.round(10 + p.scale * 5 + (isHover ? 3 : 0));

      sCtx.font = `${isHover ? 700 : 500} ${fontSize}px "JetBrains Mono", monospace`;
      sCtx.textAlign = 'center';
      sCtx.textBaseline = 'middle';

      const color = isHover
        ? `rgba(253, 224, 71, 1)`
        : p.node.cat === 'analytics'
          ? `rgba(245, 158, 11, ${alpha})`
          : p.node.cat === 'ml'
            ? `rgba(34, 211, 238, ${alpha})`
            : `rgba(226, 232, 240, ${alpha})`;

      if (isHover) {
        sCtx.fillStyle = 'rgba(245, 158, 11, 0.16)';
        sCtx.beginPath();
        sCtx.arc(p.x, p.y, 26, 0, Math.PI * 2);
        sCtx.fill();
      }

      sCtx.fillStyle = color;
      sCtx.fillText(p.node.name, p.x, p.y);
    }

    requestAnimationFrame(drawSkillSphere);
  };
  drawSkillSphere();

  // Skill filter buttons
  document.querySelectorAll('[data-skill-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      skillFilter = btn.dataset.skillFilter || 'all';
      document.querySelectorAll('[data-skill-filter]').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      document.querySelectorAll('.skill-group').forEach((grp) => {
        const match = skillFilter === 'all' || grp.dataset.group === skillFilter;
        grp.classList.toggle('is-dimmed', !match);
        grp.classList.toggle('is-highlighted', skillFilter !== 'all' && match);
      });
      if (readoutTag && readoutName && readoutDesc) {
        readoutTag.textContent = skillFilter === 'all' ? 'ALL DOMAINS' : skillFilter.toUpperCase();
        readoutName.textContent = btn.textContent;
        readoutDesc.textContent = 'Drag the 3D sphere or hover any highlighted skill node';
      }
    });
  });

  /* ---------- CSS 3D Tilt + Dynamic Specular Glare ---------- */
  document.querySelectorAll('.tilt-card').forEach((card) => {
    const maxTilt = Number(card.dataset.tiltMax) || 8;
    card.addEventListener('pointermove', (e) => {
      if (!motionEnabled || window.matchMedia('(hover: none)').matches) return;
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rotY = (px - 0.5) * maxTilt * 2;
      const rotX = (0.5 - py) * maxTilt * 2;
      card.style.transform = `perspective(1000px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateZ(6px)`;
      card.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  });

  /* ---------- Project Filtering ---------- */
  document.querySelectorAll('[data-project-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.projectFilter || 'all';
      document.querySelectorAll('[data-project-filter]').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      document.querySelectorAll('.project-card').forEach((card) => {
        const cats = (card.dataset.category || '').split(' ');
        const show = filter === 'all' || cats.includes(filter);
        card.classList.toggle('is-hidden', !show);
      });
    });
  });

  /* ---------- Project Case-Study Modal ---------- */
  const projectData = {
    loanpredict: {
      badge: 'ML Web App',
      title: 'LoanPredict AI — Loan Approval Prediction System',
      summary: 'An end-to-end Flask and Scikit-learn web application that evaluates applicant credit risk, estimates default probability, provides plain-language explanations, tracks per-user prediction history in SQLite, and generates downloadable PDF reports.',
      meta: [
        { label: 'Dataset', value: '45,000 records' },
        { label: 'Model', value: 'RandomForestClassifier' },
        { label: 'Features', value: '19 engineered' },
        { label: 'Storage', value: 'SQLite + ReportLab' }
      ],
      highlights: [
        'Trained RandomForestClassifier on loan_data.csv (14 raw columns) with engineered loan-to-income ratio and one-hot encoding aligned to feature_names.pkl.',
        'Classifies applicants into Low (<30%), Medium (30–60%), and High (≥60%) default risk tiers with automated approval/rejection decisions.',
        'Includes Flask-Login authentication with hashed passwords, per-user history table, and an interactive trend analytics dashboard.',
        'Generates styled, downloadable A4 PDF assessment reports (loan_report.pdf) using ReportLab.'
      ],
      tags: ['Python', 'Flask', 'Flask-Login', 'Pandas', 'NumPy', 'Scikit-learn', 'Joblib', 'SQLite', 'ReportLab', 'Gunicorn']
    },
    'visa-maker': {
      badge: 'Analytics + ML',
      title: 'Visa Analysis Maker',
      summary: 'An advanced Data Analyst decision-support web application combining a 4-stage SQLite star-schema pipeline, leakage-free temporal ML evaluation, statistical hypothesis testing, Kaplan-Meier survival curves, and batch CSV scoring.',
      meta: [
        { label: 'Dataset', value: '12,000 records' },
        { label: 'Window', value: '2022–2026 Temporal' },
        { label: 'Stats', value: 'Chi-Square & MWU' },
        { label: 'Exports', value: 'PDF + Batch CSV' }
      ],
      highlights: [
        'Unified 4-stage pipeline: Ingestion & Audit → SQLite Star-Schema ETL → Temporal ML Training (Train ≤2024, Val 2025, Test 2026) → Survival & Cohort Analytics.',
        'Evaluates ROC-AUC, PR-AUC, F1, Brier score, and slice-based error analysis alongside Kaplan-Meier curves for right-censored pending cases.',
        'Interactive Case Maker provides calibrated approval probabilities, What-If counterfactual gains, and peer-cohort benchmarking.',
        'Batch CSV scorer processes bulk applications with KPI summaries and downloadable scored CSV results.'
      ],
      tags: ['Python', 'Flask', 'Scikit-learn', 'SciPy', 'SQLite Star-Schema', 'Kaplan-Meier', 'ReportLab', 'HTML/CSS/JS']
    },
    blinkit: {
      badge: 'BI Dashboard',
      title: 'Blinkit Sales Data Analysis',
      summary: 'Exploratory data analysis and Power BI reporting project uncovering key revenue drivers, item demand patterns, and outlet performance across the Blinkit retail dataset.',
      meta: [
        { label: 'Focus', value: 'Retail Sales EDA' },
        { label: 'BI Tool', value: 'Power BI + Excel' },
        { label: 'Analysis', value: 'Category & Outlet' },
        { label: 'Visuals', value: 'Dynamic Dashboards' }
      ],
      highlights: [
        'Cleaned and transformed raw transactional data by resolving missing values, duplicate entries, and categorical inconsistencies.',
        'Analyzed sales distribution across product categories, outlet sizes, location tiers, and item visibility metrics.',
        'Built clear visual explorations in Python (Matplotlib & Seaborn) paired with interactive Power BI dashboards for stakeholder insights.'
      ],
      tags: ['Python', 'Pandas', 'NumPy', 'Matplotlib', 'Seaborn', 'Power BI', 'Microsoft Excel', 'EDA']
    },
    fairmargin: {
      badge: 'FastAPI + SHAP',
      title: 'FairMargin — Car Price Analysis & Predictor',
      summary: 'Full-stack used-car pricing and profit-optimization studio combining Polars, CatBoost multi-quantile regression, and SHAP explanations behind a FastAPI backend and Chart.js frontend.',
      meta: [
        { label: 'Pipeline', value: 'Polars + CatBoost' },
        { label: 'Explainability', value: 'SHAP TreeExplainer' },
        { label: 'Backend', value: 'FastAPI + Uvicorn' },
        { label: 'Frontend', value: 'Chart.js Waterfall' }
      ],
      highlights: [
        'Trains a CatBoostRegressor using MultiQuantile (alpha=0.5, 0.75) to estimate fair market price alongside profit margin guidance.',
        'Computes local SHAP feature attributions visualized as floating waterfall charts and global price driver bar charts.',
        'Exposes documented REST endpoints (/metadata, /predict, /health) via FastAPI with CORS support.'
      ],
      tags: ['Python', 'Polars', 'CatBoost', 'SHAP', 'FastAPI', 'Uvicorn', 'Chart.js', 'HTML/CSS/JS']
    },
    'visa-gui': {
      badge: 'Desktop ML',
      title: 'Visa Travel Eligibility Checker',
      summary: 'Desktop machine learning classification application with an intuitive Tkinter GUI to predict applicant visa and travel eligibility from demographic and financial inputs.',
      meta: [
        { label: 'Interface', value: 'Tkinter Desktop GUI' },
        { label: 'Models', value: 'LR, DT, Random Forest' },
        { label: 'Metrics', value: 'Precision, Recall, F1' },
        { label: 'Pipeline', value: 'Impute, Encode, Scale' }
      ],
      highlights: [
        'Executed missing value imputation, categorical encoding, and feature scaling for clean model training.',
        'Evaluated Logistic Regression, Decision Trees, and Random Forest using Precision, Recall, and F1-Score.',
        'Designed an accessible GUI enabling real-time input entry and instant eligibility prediction display.'
      ],
      tags: ['Python', 'Pandas', 'Scikit-learn', 'Machine Learning', 'Tkinter']
    }
  };

  const dialog = document.getElementById('project-dialog');
  const dBadge = document.getElementById('dialog-badge');
  const dTitle = document.getElementById('dialog-title');
  const dSummary = document.getElementById('dialog-summary');
  const dMeta = document.getElementById('dialog-meta');
  const dHighlights = document.getElementById('dialog-highlights');
  const dTags = document.getElementById('dialog-tags');

  const openProject = (key) => {
    const data = projectData[key];
    if (!data || !dialog) return;
    dBadge.textContent = data.badge;
    dTitle.textContent = data.title;
    dSummary.textContent = data.summary;

    dMeta.innerHTML = data.meta.map((m) =>
      `<div class="dialog-meta-box"><span>${m.label}</span><strong>${m.value}</strong></div>`
    ).join('');

    dHighlights.innerHTML = data.highlights.map((h) => `<li>${h}</li>`).join('');
    dTags.innerHTML = data.tags.map((tag) => `<span>${tag}</span>`).join('');

    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  };

  document.querySelectorAll('.project-card').forEach((card) => {
    card.addEventListener('click', () => openProject(card.dataset.project));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openProject(card.dataset.project);
      }
    });
  });

  const closeDialog = () => {
    if (dialog && dialog.open) dialog.close();
  };
  document.getElementById('dialog-close')?.addEventListener('click', closeDialog);
  document.getElementById('dialog-done')?.addEventListener('click', closeDialog);

  // Light-dismiss fallback for browsers without closedby="any"
  if (dialog) {
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) closeDialog();
    });
  }

  /* ---------- Copy Email Toast ---------- */
  const toast = document.getElementById('toast');
  let toastTimer = null;
  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 2400);
  };

  document.getElementById('copy-email')?.addEventListener('click', async (e) => {
    const value = e.currentTarget.dataset.copy;
    try {
      await navigator.clipboard.writeText(value);
      showToast('Copied Manishchandra324@gmail.com');
    } catch {
      showToast('Email: Manishchandra324@gmail.com');
    }
  });

  /* ---------- Contact Form Mailto Builder ---------- */
  document.getElementById('contact-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const message = form.message.value.trim();
    const subject = encodeURIComponent(`Portfolio Inquiry from ${name}`);
    const body = encodeURIComponent(`Hi Manish,\n\n${message}\n\nFrom: ${name}\nReply-to: ${email}`);
    window.location.href = `mailto:Manishchandra324@gmail.com?subject=${subject}&body=${body}`;
    showToast('Opening your email client…');
  });
})();
