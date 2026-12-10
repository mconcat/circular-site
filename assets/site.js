// circular.app — install copy, 650 ms press-and-hold, 2-actor live loop preview, and 5-cut journal replay.
(() => {
  const status = document.getElementById('copy-status');
  function bindCopy(cmdId, btnId) {
    const command = document.getElementById(cmdId);
    const copy = document.getElementById(btnId);
    if (!command || !copy) return;
    const label = copy.querySelector('span');
    let timer = 0;
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      clearTimeout(timer);
      let ok = false;
      try {
        if (!navigator.clipboard || !window.isSecureContext) throw new Error('insecure');
        await navigator.clipboard.writeText(command.textContent);
        ok = true;
      } catch {
        const range = document.createRange();
        range.selectNodeContents(command);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        try { ok = document.execCommand('copy'); } catch { /* left selected for manual copy */ }
      }
      label.textContent = ok ? 'Copied' : 'Selected';
      if (status) status.textContent = ok ? 'Install command copied.' : 'Command selected.';
      timer = setTimeout(() => { label.textContent = 'Copy'; }, 2200);
    });
  }
  bindCopy('install-command', 'copy');
  bindCopy('install-command-bottom', 'copy-bottom');

  function bindHold(button, onComplete) {
    if (!button) return;
    let timer = 0;
    const start = () => {
      if (timer || button.disabled || button.classList.contains('done')) return;
      button.style.setProperty('--opw', `${button.clientWidth}px`);
      button.classList.add('holding');
      timer = setTimeout(() => {
        timer = 0;
        button.classList.remove('holding');
        button.classList.add('done');
        setTimeout(() => { button.classList.remove('done'); onComplete(); }, 160);
      }, 650);
    };
    const cancel = () => {
      if (!timer) return;
      clearTimeout(timer);
      timer = 0;
      button.classList.remove('holding');
    };
    button.addEventListener('pointerdown', e => {
      if (e.button) return;
      e.preventDefault();
      try { button.setPointerCapture(e.pointerId); } catch {}
      start();
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) {
      button.addEventListener(ev, cancel);
    }
    button.addEventListener('keydown', e => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) start();
    });
    button.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') cancel(); });
    button.addEventListener('click', e => e.preventDefault());
  }

  const stage = document.getElementById('stage');
  const svg = document.getElementById('wires');
  if (stage && svg && svg.createSVGPoint) {
    const NS = 'http://www.w3.org/2000/svg';
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const COLORS = { pass: '#49c488', block: '#ec5a4a', req: '#8796f2', moved: '#5dc1df', mute: '#5d6470' };

    const winProbe = document.getElementById('win-probe');
    const winCoder = document.getElementById('win-coder');
    const plateProbe = document.getElementById('plate-probe');
    const plateCoder = document.getElementById('plate-coder');
    const filterChip = document.getElementById('filter-chip');
    const backChip = document.getElementById('back-chip');
    const spikeBtn = document.getElementById('spike-btn');
    const filterBtn = document.getElementById('filter-btn');
    const filterState = document.getElementById('filter-state');
    const sayEl = document.getElementById('preview-say');
    const pulsesLayer = document.getElementById('pulses');

    const fwdPath = document.getElementById('w-forward');
    const fwdHead = document.getElementById('w-forward-head');
    const fwdWall = document.getElementById('w-forward-wall');
    const backPath = document.getElementById('w-back');
    const backHead = document.getElementById('w-back-head');

    spikeBtn.hidden = false;
    filterBtn.hidden = false;

    const geom = { fwdLen: 0, backLen: 0, filterDist: 0 };
    const flights = [];

    const relBox = (el, base) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height, r: r.right - base.left, b: r.bottom - base.top };
    };

    function arrowAt(headEl, wallEl, x, y, nx, ny) {
      const tx = -nx, ty = -ny, px = -ty, py = tx;
      const tipX = x + nx * 3, tipY = y + ny * 3;
      const bx = tipX - tx * 8, by = tipY - ty * 8;
      headEl.setAttribute('d', `M${tipX} ${tipY} L${bx + px * 4} ${by + py * 4} L${bx - px * 4} ${by - py * 4} Z`);
      if (wallEl) {
        const wx = x + nx * 1.3, wy = y + ny * 1.3;
        wallEl.setAttribute('x1', wx + px * 7);
        wallEl.setAttribute('y1', wy + py * 7);
        wallEl.setAttribute('x2', wx - px * 7);
        wallEl.setAttribute('y2', wy - py * 7);
      }
    }

    function layout() {
      const s = stage.getBoundingClientRect();
      if (s.width < 20) return;
      svg.setAttribute('viewBox', `0 0 ${s.width} ${s.height}`);
      const a = relBox(winProbe.querySelector('.frame'), s);
      const b = relBox(winCoder.querySelector('.frame'), s);
      const horizontal = b.x > a.r + 30;

      if (horizontal) {
        const yMid = Math.round((Math.max(a.y, b.y) + Math.min(a.b, b.b)) / 2) + 0.5;
        const x1 = a.r + 3, x2 = b.x;
        fwdPath.setAttribute('d', `M${x1} ${yMid} H${x2}`);
        arrowAt(fwdHead, fwdWall, x2, yMid, -1, 0);

        const yBot = Math.round(Math.max(a.b, b.b) + 24) + 0.5;
        const rx1 = Math.round(b.x + b.w * 0.32) + 0.5, rx2 = Math.round(a.x + a.w * 0.55) + 0.5;
        backPath.setAttribute('d', `M${rx1} ${b.b + 2} V${yBot} H${rx2} V${a.b + 1}`);
        arrowAt(backHead, null, rx2, a.b, 0, 1);
        backChip.style.display = '';
      } else {
        const xMid = Math.round(a.x + a.w * 0.68) + 0.5;
        fwdPath.setAttribute('d', `M${xMid} ${a.b + 3} V${b.y}`);
        arrowAt(fwdHead, fwdWall, xMid, b.y, 0, -1);

        const gx = Math.round(Math.max(a.r, b.r) + 14) + 0.5;
        const y0 = Math.round(b.y + 40) + 0.5, y1 = Math.round(a.y + a.h * 0.5) + 0.5;
        backPath.setAttribute('d', `M${b.r + 2} ${y0} H${gx} V${y1} H${a.r + 1}`);
        arrowAt(backHead, null, a.r, y1, 1, 0);
        backChip.style.display = 'none';
      }

      geom.fwdLen = fwdPath.getTotalLength();
      geom.backLen = backPath.getTotalLength();
      geom.filterDist = horizontal ? geom.fwdLen * 0.5 : Math.max(24, geom.fwdLen * 0.44);

      const fp = fwdPath.getPointAtLength(geom.filterDist);
      filterChip.style.left = `${Math.round(fp.x)}px`;
      filterChip.style.top = `${Math.round(fp.y)}px`;

      if (backChip.style.display !== 'none') {
        const bp = backPath.getPointAtLength(geom.backLen * 0.5);
        backChip.style.left = `${Math.round(bp.x)}px`;
        backChip.style.top = `${Math.round(bp.y)}px`;
      }
    }

    const S = {
      filterOn: true,
      spiked: false,
      coderState: 'idle',
      probeSeq: 6,
      coderSeq: 6,
      history: [{ seq: 3, ms: 44 }, { seq: 4, ms: 39 }, { seq: 5, ms: 42 }, { seq: 6, ms: 38 }],
      autoSpiked: false,
    };

    const probeMs = document.getElementById('probe-ms');
    const probeSt = document.getElementById('probe-st');
    const probeNote = document.getElementById('probe-note');
    const probeSeal = document.getElementById('probe-seal');
    const ledger = document.getElementById('probe-ledger');
    const termLines = document.getElementById('term-lines');
    const approveBar = document.getElementById('approve-bar');
    const coderSt = document.getElementById('coder-st');

    function setSay(html, tone) {
      sayEl.innerHTML = html;
      if (tone) sayEl.dataset.tone = tone;
      else delete sayEl.dataset.tone;
    }

    function setCoderPlate(tone, text) {
      if (tone) plateCoder.dataset.tone = tone;
      else delete plateCoder.dataset.tone;
      coderSt.textContent = text;
    }

    function pushBand(kind, seq, colorKey) {
      const tk = document.getElementById(`tk-${kind}`);
      const nEl = document.getElementById(`n-${kind}`);
      const tick = document.createElement('i');
      if (!reduceMotion.matches && seq !== null) tick.className = 'land';
      tick.style.background = COLORS[colorKey];
      tk.append(tick);
      while (tk.children.length > 22) tk.firstElementChild.remove();
      if (seq !== null) nEl.textContent = `#${seq}`;
    }

    function drawLedger() {
      const rows = S.history.slice(-4);
      ledger.replaceChildren(...rows.map((r, i) => {
        const li = document.createElement('li');
        if (i === rows.length - 1) li.classList.add('now');
        if (r.ms >= 300) li.classList.add('slow');
        const s = document.createElement('span');
        s.className = 's';
        s.textContent = `#${r.seq}`;
        const v = document.createElement('span');
        v.className = 'v';
        v.textContent = `${r.ms} ms`;
        li.append(s, v);
        return li;
      }));
    }

    function addTermLine(cls, text, badge) {
      const li = document.createElement('li');
      if (cls) li.className = cls;
      if (badge) {
        const w = document.createElement('span');
        w.className = 'who';
        w.textContent = badge;
        li.append(w);
      }
      const span = document.createElement('span');
      span.textContent = text;
      li.append(span);
      termLines.append(li);
      const maxRows = window.innerWidth <= 680 ? 3 : 4;
      while (termLines.children.length > maxRows) termLines.firstElementChild.remove();
    }

    function showStamp(text, x, y) {
      const el = document.createElement('span');
      el.className = 'stamp';
      el.textContent = text;
      el.style.left = `${Math.round(x)}px`;
      el.style.top = `${Math.round(y - 22)}px`;
      stage.append(el);
      setTimeout(() => el.remove(), 1200);
    }

    function sendPulse(pathEl, totalLen, role, opts = {}) {
      if (reduceMotion.matches || totalLen < 4) {
        if (opts.stopAt != null) opts.onStop?.();
        else opts.onLand?.();
        return;
      }
      const g = document.createElementNS(NS, 'g');
      const core = document.createElementNS(NS, 'rect');
      core.setAttribute('x', '-3');
      core.setAttribute('y', '-3');
      core.setAttribute('width', '6');
      core.setAttribute('height', '6');
      const paint = key => core.setAttribute('fill', COLORS[key]);
      paint(role);
      g.append(core);
      pulsesLayer.append(g);
      flights.push({
        pathEl,
        len: opts.stopAt ?? totalLen,
        pos: 0,
        speed: totalLen / 720,
        role,
        paint,
        switchDist: opts.switchDist ?? null,
        switchRole: opts.switchRole ?? null,
        g,
        stopped: opts.stopAt != null,
        onStop: opts.onStop,
        onLand: opts.onLand,
      });
    }

    function setProbe(ms) {
      const slow = ms >= 300;
      winProbe.classList.toggle('slow', slow);
      if (slow) plateProbe.dataset.plate = 'failed';
      else delete plateProbe.dataset.plate;
      probeSt.textContent = slow ? 'slow' : '';
      probeMs.textContent = String(ms);
      probeSeal.dataset.k = slow ? 'block' : 'pass';
      probeSeal.textContent = slow ? 'SLOW' : '200 OK';
      probeNote.textContent = slow ? 'over 300 ms' : 'under 300 ms';
    }

    function runMeasurement(forcedMs) {
      S.probeSeq++;
      const ms = forcedMs ?? (S.spiked ? 842 : 34 + Math.floor(Math.random() * 14));
      const slow = ms >= 300;
      setProbe(ms);
      S.history.push({ seq: S.probeSeq, ms });
      if (S.history.length > 8) S.history.shift();
      drawLedger();
      pushBand('probe', S.probeSeq, slow ? 'block' : 'pass');

      const passes = !S.filterOn || slow;
      const startRole = slow ? 'block' : 'pass';

      if (passes) {
        sendPulse(fwdPath, geom.fwdLen, startRole, {
          switchDist: geom.filterDist,
          switchRole: 'req',
          onLand: () => {
            fwdWall.style.stroke = COLORS.req;
            setTimeout(() => { fwdWall.style.stroke = ''; }, 380);
            wakeCoder(ms);
          },
        });
      } else {
        sendPulse(fwdPath, geom.fwdLen, startRole, {
          stopAt: Math.max(8, geom.filterDist - 18),
          onStop: () => {
            S.coderSeq++;
            pushBand('coder', S.coderSeq, 'mute');
            const pt = fwdPath.getPointAtLength(geom.filterDist);
            showStamp('filtered', pt.x, pt.y);
          },
        });
      }
    }

    function wakeCoder(ms) {
      S.coderSeq++;
      pushBand('coder', S.coderSeq, 'req');
      if (S.coderState !== 'idle') return;

      S.coderState = 'working';
      setCoderPlate('req', `turn #${S.coderSeq}`);

      if (ms >= 300) {
        setSay(`<code>${ms} ms</code> passed the wire filter and woke <code>coder</code>. Hold <b>Approve</b> to apply its fix.`, 'block');
        addTermLine('turn', `${ms} ms — fix slow /api/products in shop.mjs`, `turn #${S.coderSeq}`);
        setTimeout(() => {
          addTermLine('hum', 'Proposed edit: cache catalog in shop.mjs');
          S.coderState = 'waiting';
          setCoderPlate('hum', 'approval');
          setSay(`<code>coder</code> wants to write <code>shop.mjs</code>. Press and hold <b>Hold to approve</b>.`, 'hum');
          approveBar.hidden = false;
          layout();
        }, 540);
      } else {
        setSay(`Filter bypassed — even a healthy <code>${ms} ms</code> check woke <code>coder</code>.`, 'req');
        addTermLine('turn', `check answered in ${ms} ms`, `turn #${S.coderSeq}`);
        setTimeout(() => {
          addTermLine('dim', `${ms} ms is healthy; nothing to change.`);
          S.coderState = 'idle';
          setCoderPlate(null, '');
          sendPulse(backPath, geom.backLen, 'moved', {});
        }, 640);
      }
    }

    bindHold(document.getElementById('hold-approve'), () => {
      if (S.coderState !== 'waiting') return;
      approveBar.hidden = true;
      S.spiked = false;
      S.coderState = 'idle';
      setCoderPlate(null, '');
      addTermLine('ok', 'Approved · patched shop.mjs');
      setSay(`Approved. <code>coder.result</code> triggers a fresh check — back down to <code>38 ms</code>.`, 'pass');
      layout();
      sendPulse(backPath, geom.backLen, 'moved', {
        onLand: () => runMeasurement(38),
      });
    });

    function setFilter(on) {
      S.filterOn = on;
      filterChip.setAttribute('aria-pressed', String(on));
      filterBtn.setAttribute('aria-pressed', String(on));
      filterState.textContent = on ? 'on' : 'bypassed';
      setSay(on
        ? `Filter restored (<code>took_ms &gt;= 300</code>). Healthy checks stop at the wire again.`
        : `Filter bypassed. Watch the next healthy check pass straight through and wake <code>coder</code>.`);
    }
    filterChip.addEventListener('click', () => setFilter(!S.filterOn));
    filterBtn.addEventListener('click', () => setFilter(!S.filterOn));

    spikeBtn.addEventListener('click', () => {
      S.spiked = true;
      S.autoSpiked = true;
      nextTickAt = elapsed + 2600;
      runMeasurement(842);
    });

    let raf = 0, lastTs = 0, elapsed = 0, nextTickAt = 1600, onScreen = false;
    function step(ts) {
      raf = 0;
      const dt = lastTs ? Math.min(64, ts - lastTs) : 16;
      lastTs = ts;
      elapsed += dt;

      if (!S.autoSpiked && elapsed >= 3800 && S.coderState === 'idle') {
        S.autoSpiked = true;
        S.spiked = true;
        nextTickAt = elapsed + 2600;
        runMeasurement(842);
      } else if (elapsed >= nextTickAt) {
        nextTickAt = elapsed + 2400;
        if (S.coderState === 'idle') runMeasurement();
      }

      let chipBusy = null;
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i];
        f.pos += dt * f.speed;
        if (f.switchDist !== null && f.pos >= f.switchDist && f.role !== f.switchRole) {
          f.role = f.switchRole;
          f.paint(f.role);
        }
        if (f.pathEl === fwdPath && Math.abs(f.pos - geom.filterDist) < 28) chipBusy = f.role;
        if (f.pos >= f.len) {
          flights.splice(i, 1);
          f.g.remove();
          if (f.stopped) f.onStop?.();
          else f.onLand?.();
          continue;
        }
        const pt = f.pathEl.getPointAtLength(f.pos);
        f.g.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
      }
      filterChip.classList.toggle('busy', !!chipBusy);
      if (chipBusy) filterChip.style.setProperty('--busy', COLORS[chipBusy]);
      fwdPath.classList.toggle('hot', flights.some(f => f.pathEl === fwdPath));

      if (onScreen && !document.hidden) raf = requestAnimationFrame(step);
    }

    function syncLoop() {
      if (onScreen && !document.hidden && !raf) {
        lastTs = 0;
        raf = requestAnimationFrame(step);
      } else if ((!onScreen || document.hidden) && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }

    for (let i = 0; i < 6; i++) {
      pushBand('probe', null, 'pass');
      pushBand('coder', null, 'mute');
    }
    drawLedger();
    layout();
    new ResizeObserver(layout).observe(stage);
    document.fonts?.ready.then(layout);
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; syncLoop(); }, { threshold: 0.15 }).observe(stage);
    document.addEventListener('visibilitychange', syncLoop);
  }

  const CUTS = [
    {
      payload: '{"call":"products","code":200,"took_ms":38}  →  stopped at filter',
      summary: 'Recorded at coder’s inlet; the healthy reading never woke the agent.',
    },
    {
      payload: '{"call":"products","code":200,"took_ms":842}  →  passed filter (842 >= 300)',
      summary: 'Recorded at coder’s inlet before entering its mailbox.',
    },
    {
      payload: 'coder.turn #8  →  "Fix the slow product list in shop.mjs."',
      summary: 'Mapped prompt woke claude in its standing PTY session.',
    },
    {
      payload: 'approval.decided = Approved  →  patched shop.mjs',
      summary: 'Human approval recorded; coder.result triggered an immediate re-check.',
    },
    {
      payload: '{"call":"products","code":200,"took_ms":38}  →  recovered',
      summary: 'Replaying any cut folds these records without calling the model again.',
    },
  ];
  const cutLabel = document.getElementById('cut-label');
  const cutPayload = document.getElementById('cut-payload');
  const cutSummary = document.getElementById('cut-summary');
  const cutBtns = [...document.querySelectorAll('.cut-bar [data-cut]')];
  function selectCut(btn, focus) {
    const idx = Number(btn.dataset.cut);
    const cut = CUTS[idx];
    if (!cut) return;
    cutBtns.forEach(b => {
      const on = b === btn;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    cutLabel.textContent = `Cut ${idx + 1} / ${CUTS.length}`;
    cutPayload.textContent = cut.payload;
    cutSummary.textContent = cut.summary;
    if (focus) btn.focus();
  }
  cutBtns.forEach((btn, i) => {
    btn.addEventListener('click', () => selectCut(btn, false));
    btn.addEventListener('keydown', e => {
      let j = null;
      if (e.key === 'ArrowRight') j = (i + 1) % cutBtns.length;
      else if (e.key === 'ArrowLeft') j = (i - 1 + cutBtns.length) % cutBtns.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = cutBtns.length - 1;
      if (j === null) return;
      e.preventDefault();
      selectCut(cutBtns[j], true);
    });
  });
})();
