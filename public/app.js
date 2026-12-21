/* Chrome 68+ compatible sensor panel client with 3 separate compartments, pure SVG logos & 4 distinct themes. */
(function () {
  var RING_CIRCUMFERENCE = 257.61;
  var HISTORY_LIMIT = 45;

  var state = {
    compartment: 'panel',
    theme: 'amd',
    bg: 'oled',
    accent: 'auto',
    fontScale: 'normal',
    orientation: 'auto',
    cpuHistory: [],
    gpuHistory: []
  };

  var navBar = document.getElementById('nav-bar');
  var showNavBtn = document.getElementById('show-nav-btn');
  var hideNavBtn = document.getElementById('hide-nav-btn');
  var connDot = document.getElementById('conn-dot');
  var lhmPill = document.getElementById('lhm-pill');
  var orientBtn = document.getElementById('orient-btn');
  var fsBtn = document.getElementById('fs-btn');
  var deviceFeedback = document.getElementById('device-feedback');

  function fmt(val, digits) {
    if (val === null || val === undefined || isNaN(val)) return '--';
    return digits ? Number(val).toFixed(digits) : String(Math.round(val));
  }

  function clearEl(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function makeBox(label, value) {
    var box = document.createElement('div');
    box.className = 'd-box';
    var s = document.createElement('span');
    s.textContent = label;
    var st = document.createElement('strong');
    st.textContent = value;
    box.appendChild(s);
    box.appendChild(st);
    return box;
  }

  function makeRow(key, value) {
    var row = document.createElement('div');
    row.className = 'd-row';
    var s = document.createElement('span');
    s.textContent = key;
    var st = document.createElement('strong');
    st.textContent = value;
    row.appendChild(s);
    row.appendChild(st);
    return row;
  }

  function tempStatus(tempC) {
    if (tempC === null || tempC === undefined) return { label: '--', cls: '', color: '' };
    if (tempC >= 82) return { label: 'ALTA', cls: 'is-hot', color: '#ff4d5a' };
    if (tempC >= 68) return { label: 'AQUEC.', cls: 'is-warn', color: '#f5b942' };
    return { label: 'OK', cls: 'is-ok', color: '' };
  }

  function setGauge(ringId, ringTextId, bigTextId, chipId, tempC, fallbackColor) {
    var txt = tempC !== null && tempC !== undefined ? fmt(tempC, 0) : '--';
    document.getElementById(ringTextId).textContent = txt;
    document.getElementById(bigTextId).textContent = txt;

    var info = tempStatus(tempC);
    var chip = document.getElementById(chipId);
    chip.textContent = info.label;
    chip.className = 'state-chip ' + info.cls;

    var ratio = tempC !== null && tempC !== undefined ? Math.max(0, Math.min(1, tempC / 100)) : 0;
    var ring = document.getElementById(ringId);
    ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));
    ring.style.stroke = info.color || fallbackColor;
  }

  function setBar(id, pct) {
    var el = document.getElementById(id);
    var safe = pct !== null && pct !== undefined ? Math.max(0, Math.min(100, pct)) : 0;
    el.style.width = safe + '%';
  }

  function applyBrandLogo(svgUseId, vendor, kind) {
    var useEl = document.getElementById(svgUseId);
    if (!useEl || !useEl.parentNode) return;
    var svgEl = useEl.parentNode;
    var baseCls = svgEl.getAttribute('class').indexOf('logo-svg-sm') !== -1 ? 'logo-svg-sm' : 'logo-svg';

    if (vendor === 'amd') {
      useEl.setAttribute('href', '#brand-amd');
      svgEl.setAttribute('class', baseCls + ' brand-amd-fill');
    } else if (vendor === 'nvidia') {
      useEl.setAttribute('href', '#brand-nvidia');
      svgEl.setAttribute('class', baseCls + ' brand-nvidia-fill');
    } else if (vendor === 'intel') {
      useEl.setAttribute('href', '#brand-intel');
      svgEl.setAttribute('class', baseCls + ' brand-intel-fill');
    } else {
      useEl.setAttribute('href', kind === 'gpu' ? '#brand-nvidia' : '#icon-cpu');
      svgEl.setAttribute('class', baseCls + (kind === 'gpu' ? ' brand-nvidia-fill' : ' brand-cpu-fill'));
    }
  }

  function pushHist(arr, v) {
    if (v === null || v === undefined || isNaN(v)) return;
    arr.push(v);
    if (arr.length > HISTORY_LIMIT) arr.shift();
  }

  function drawSpark(polyId, points) {
    var poly = document.getElementById(polyId);
    if (!points || points.length < 2) {
      poly.setAttribute('points', '');
      return;
    }
    var w = 180;
    var h = 28;
    var pts = [];
    for (var i = 0; i < points.length; i++) {
      var x = (i / (HISTORY_LIMIT - 1)) * w;
      var norm = Math.max(0, Math.min(1, (points[i] - 25) / 70));
      var y = h - 2 - norm * (h - 4);
      pts.push(x.toFixed(1) + ',' + y.toFixed(1));
    }
    poly.setAttribute('points', pts.join(' '));
  }

  function switchCompartment(comp) {
    if (comp !== 'panel' && comp !== 'sensors' && comp !== 'settings') return;
    state.compartment = comp;
    document.body.setAttribute('data-compartment', comp);

    var map = ['panel', 'sensors', 'settings'];
    for (var i = 0; i < map.length; i++) {
      var el = document.getElementById('comp-' + map[i]);
      if (map[i] === comp) el.classList.remove('is-hidden');
      else el.classList.add('is-hidden');
    }
    syncBtns('[data-comp-btn]', comp);
  }

  function syncBtns(selector, val) {
    var attr = selector.replace(/[\[\]]/g, '');
    var els = document.querySelectorAll(selector);
    for (var i = 0; i < els.length; i++) {
      if (els[i].getAttribute(attr) === val) els[i].classList.add('is-active');
      else els[i].classList.remove('is-active');
    }
  }

  function applyUi(ui) {
    if (ui.theme) {
      state.theme = ui.theme;
      document.body.setAttribute('data-theme', ui.theme);
      syncBtns('[data-theme-btn]', ui.theme);
    }
    if (ui.bg) {
      state.bg = ui.bg;
      document.body.setAttribute('data-bg', ui.bg);
      syncBtns('[data-bg-btn]', ui.bg);
    }
    if (ui.accent) {
      state.accent = ui.accent;
      document.body.setAttribute('data-accent', ui.accent);
      syncBtns('[data-accent-btn]', ui.accent);
    }
    if (ui.fontScale) {
      state.fontScale = ui.fontScale;
      document.body.setAttribute('data-scale', ui.fontScale);
      syncBtns('[data-scale-btn]', ui.fontScale);
    }
    if (ui.orientation) {
      state.orientation = ui.orientation;
      document.body.setAttribute('data-orientation', ui.orientation);
      orientBtn.textContent = 'Orientação: ' + (ui.orientation === 'landscape' ? 'Paisagem' : (ui.orientation === 'portrait' ? 'Retrato' : 'Auto'));
    }
    try {
      window.localStorage.setItem('mobile_sensor_v1', JSON.stringify({
        theme: state.theme,
        bg: state.bg,
        accent: state.accent,
        fontScale: state.fontScale,
        orientation: state.orientation
      }));
    } catch (e) {}
  }

  function renderMetrics(data) {
    if (!data) return;
    var cpu = data.cpu || {};
    var gpu = data.gpu || {};
    var ram = data.ram || {};
    var mb = data.motherboard || null;
    var net = data.network || null;

    if (cpu.tempC !== null && cpu.tempC !== undefined) pushHist(state.cpuHistory, cpu.tempC);
    if (gpu.tempC !== null && gpu.tempC !== undefined) pushHist(state.gpuHistory, gpu.tempC);

    lhmPill.textContent = data.lhmConnected ? 'LHM' : 'FB';
    lhmPill.className = data.lhmConnected ? 'conn-pill is-ok' : 'conn-pill is-warn';

    var now = new Date(data.timestamp || Date.now());
    document.getElementById('clock-now').textContent = now.toTimeString().slice(0, 5);

    // COMPARTMENT 1 (MAIN PANEL)
    applyBrandLogo('p-cpu-logo', cpu.vendor, 'cpu');
    applyBrandLogo('s-cpu-logo', cpu.vendor, 'cpu');
    document.getElementById('p-cpu-name').textContent = cpu.name || 'CPU';
    setGauge('p-cpu-ring', 'p-cpu-temp-ring', 'p-cpu-temp-big', 'p-cpu-state', cpu.tempC, 'var(--cpu-col)');
    document.getElementById('p-cpu-load').textContent = fmt(cpu.loadPct, 0) + '%';
    setBar('p-cpu-bar', cpu.loadPct);
    document.getElementById('p-cpu-clock').textContent = (cpu.clockMhz || '--') + ' MHz';
    document.getElementById('p-cpu-power').textContent = (cpu.powerW !== null && cpu.powerW !== undefined ? fmt(cpu.powerW, 1) : '--') + ' W';
    document.getElementById('p-cpu-volt').textContent = (cpu.vcoreV !== null && cpu.vcoreV !== undefined ? fmt(cpu.vcoreV, 2) : '--') + ' V';
    document.getElementById('p-cpu-max').textContent = 'Pico ' + fmt(cpu.tempMaxC, 0) + '°C';
    drawSpark('p-cpu-spark', state.cpuHistory);

    // Mini thread vertical bars (adapts dynamically to any CPU thread count)
    var tStrip = document.getElementById('p-threads-strip');
    clearEl(tStrip);
    var threads = Array.isArray(cpu.threads) ? cpu.threads : [];
    var tCount = Math.min(24, threads.length);
    if (tCount > 0) {
      tStrip.style.gridTemplateColumns = 'repeat(' + tCount + ', 1fr)';
    }
    for (var t = 0; t < tCount; t++) {
      var col = document.createElement('div');
      col.className = 't-col';
      var fill = document.createElement('div');
      fill.className = 't-fill';
      fill.style.height = Math.max(8, Math.min(100, threads[t].loadPct || 0)) + '%';
      col.appendChild(fill);
      tStrip.appendChild(col);
    }

    // GPU on panel
    applyBrandLogo('p-gpu-logo', gpu.vendor, 'gpu');
    applyBrandLogo('s-gpu-logo', gpu.vendor, 'gpu');
    document.getElementById('p-gpu-name').textContent = gpu.name || 'GPU';
    setGauge('p-gpu-ring', 'p-gpu-temp-ring', 'p-gpu-temp-big', 'p-gpu-state', gpu.tempC, 'var(--gpu-col)');
    document.getElementById('p-gpu-load').textContent = fmt(gpu.loadPct, 0) + '%';
    setBar('p-gpu-bar', gpu.loadPct);
    document.getElementById('p-gpu-vram').textContent =
      gpu.vramUsedMb !== null && gpu.vramTotalMb ? (fmt(gpu.vramUsedMb / 1024, 1) + '/' + fmt(gpu.vramTotalMb / 1024, 0) + 'G') : '--';
    setBar('p-gpu-vram-bar', gpu.vramPct);
    document.getElementById('p-gpu-clock').textContent = (gpu.clockMhz || '--') + ' MHz';
    document.getElementById('p-gpu-power').textContent = (gpu.powerW !== null && gpu.powerW !== undefined ? fmt(gpu.powerW, 1) : '--') + ' W';
    document.getElementById('p-gpu-hot').textContent = 'Hot ' + fmt(gpu.hotspotC, 0) + '°C';
    document.getElementById('p-gpu-fan').textContent = 'Fan ' + (gpu.fanRpm ? gpu.fanRpm + 'r' : fmt(gpu.fanPct, 0) + '%');
    drawSpark('p-gpu-spark', state.gpuHistory);

    // RAM on panel
    document.getElementById('p-ram-pct').textContent = fmt(ram.loadPct, 0) + '%';
    setBar('p-ram-bar', ram.loadPct);
    document.getElementById('p-ram-used').textContent = fmt(ram.usedGb, 1) + '/' + fmt(ram.totalGb, 0) + ' GB';
    document.getElementById('p-ram-vram').textContent = ram.virtual ? ('Virt ' + fmt(ram.virtual.usedGb, 0) + 'G') : '';

    // Disks on panel (top 2 physical or logical)
    var disks = Array.isArray(data.disks) ? data.disks : [];
    var dMini = document.getElementById('p-disks-mini');
    clearEl(dMini);
    if (disks.length > 0) {
      document.getElementById('p-disk-temp').textContent = fmt(disks[0].tempC, 0) + '°C';
      for (var d = 0; d < disks.length && d < 2; d++) {
        var pair = document.createElement('div');
        pair.className = 'stat-pair';
        var left = document.createElement('span');
        left.textContent = disks[d].name.slice(0, 14);
        var right = document.createElement('strong');
        right.textContent = fmt(disks[d].tempC, 0) + '° · ' + fmt(disks[d].usedPct, 0) + '%';
        pair.appendChild(left);
        pair.appendChild(right);
        dMini.appendChild(pair);
      }
    } else {
      document.getElementById('p-disk-temp').textContent = '--';
    }

    // Sys on panel
    document.getElementById('p-mb-temp').textContent = 'MB ' + (mb && mb.tempC !== null ? fmt(mb.tempC, 0) : '--') + '°C';
    var fan0 = Array.isArray(data.fans) && data.fans.length > 0 ? data.fans[0].rpm + ' RPM' : '-- RPM';
    document.getElementById('p-fan-cpu').textContent = fan0;
    var vrm = mb && Array.isArray(mb.temps) ? mb.temps.find(function (x) { return /vrm/i.test(x.name); }) : null;
    document.getElementById('p-vrm-temp').textContent = 'VRM ' + (vrm ? fmt(vrm.tempC, 0) : '--') + '°C';
    document.getElementById('p-net-speed').textContent = net ? ('↓' + fmt(net.downMbps, 1) + ' ↑' + fmt(net.upMbps, 1) + 'M') : '--';
    var v12 = mb && Array.isArray(mb.voltages) ? mb.voltages.find(function (x) { return /\+12v/i.test(x.name); }) : null;
    document.getElementById('p-board-12v').textContent = v12 ? ('+12V ' + fmt(v12.valV, 2) + 'V') : '--';

    // COMPARTMENT 2 (DETAILED SENSORS — only populated cleanly)
    document.getElementById('s-cpu-title').textContent = cpu.name || 'CPU';
    var sCpuKpis = document.getElementById('s-cpu-kpis');
    clearEl(sCpuKpis);
    sCpuKpis.appendChild(makeBox('Package', fmt(cpu.powerW, 1) + ' W'));
    sCpuKpis.appendChild(makeBox('Vcore', fmt(cpu.vcoreV, 3) + ' V'));
    sCpuKpis.appendChild(makeBox('SoC', fmt(cpu.socV, 3) + ' V'));
    sCpuKpis.appendChild(makeBox('Bus', fmt(cpu.busSpeedMhz, 1) + ' MHz'));

    var sThreads = document.getElementById('s-cpu-threads');
    clearEl(sThreads);
    for (var st = 0; st < threads.length; st++) {
      sThreads.appendChild(makeBox(threads[st].name, fmt(threads[st].loadPct, 0) + '%'));
    }

    var sCores = document.getElementById('s-cpu-cores');
    clearEl(sCores);
    var cClocks = Array.isArray(cpu.coreClocks) ? cpu.coreClocks : [];
    for (var cc = 0; cc < cClocks.length; cc++) {
      var cpw = cpu.corePowers && cpu.corePowers[cc] ? (' · ' + fmt(cpu.corePowers[cc].watts, 1) + 'W') : '';
      sCores.appendChild(makeBox(cClocks[cc].name, cClocks[cc].mhz + ' MHz' + cpw));
    }

    document.getElementById('s-gpu-title').textContent = gpu.name || 'GPU';
    var sGpuKpis = document.getElementById('s-gpu-kpis');
    clearEl(sGpuKpis);
    sGpuKpis.appendChild(makeBox('Core / HotSpot', fmt(gpu.tempC, 0) + '° / ' + fmt(gpu.hotspotC, 0) + '°C'));
    sGpuKpis.appendChild(makeBox('Core / VRAM Clk', (gpu.clockMhz || '--') + ' / ' + (gpu.memClockMhz || '--')));
    sGpuKpis.appendChild(makeBox('Consumo / TDP', fmt(gpu.powerW, 1) + 'W (' + fmt(gpu.powerPct, 0) + '%)'));
    sGpuKpis.appendChild(makeBox('Voltage / Fan', fmt(gpu.coreVoltageV, 3) + 'V · ' + (gpu.fanRpm || '--') + ' RPM'));
    sGpuKpis.appendChild(makeBox('PCIe Rx / Tx', fmt(gpu.pcieRxMBs, 1) + ' / ' + fmt(gpu.pcieTxMBs, 1) + ' MB/s'));
    sGpuKpis.appendChild(makeBox('MemCtrl / Video', fmt(gpu.memCtrlLoadPct, 0) + '% / ' + fmt(gpu.videoLoadPct, 0) + '%'));

    var sDisks = document.getElementById('s-disks-list');
    clearEl(sDisks);
    for (var sd = 0; sd < disks.length; sd++) {
      var dk = disks[sd];
      var life = dk.lifePct !== null && dk.lifePct !== undefined ? (' · Saúde ' + dk.lifePct + '%') : '';
      sDisks.appendChild(makeRow(dk.name, fmt(dk.tempC, 0) + '°C · ' + fmt(dk.usedPct, 0) + '% · R/W ' + fmt(dk.readMBs, 1) + '/' + fmt(dk.writeMBs, 1) + ' MB/s' + life));
    }
    var vols = Array.isArray(data.volumes) ? data.volumes : [];
    for (var sv = 0; sv < vols.length; sv++) {
      sDisks.appendChild(makeRow(vols[sv].drive + ' ' + vols[sv].label, fmt(vols[sv].usedGb, 0) + ' / ' + fmt(vols[sv].sizeGb, 0) + ' GB (' + fmt(vols[sv].usedPct, 0) + '%)'));
    }

    document.getElementById('s-board-title').textContent = mb && mb.name ? mb.name : 'Placa-Mãe, Fans & Rede';
    var sBoard = document.getElementById('s-board-list');
    clearEl(sBoard);
    if (mb && Array.isArray(mb.temps)) {
      for (var bt = 0; bt < mb.temps.length; bt++) sBoard.appendChild(makeRow('Temp ' + mb.temps[bt].name, fmt(mb.temps[bt].tempC, 1) + ' °C'));
    }
    if (mb && Array.isArray(mb.voltages)) {
      for (var bv = 0; bv < mb.voltages.length; bv++) sBoard.appendChild(makeRow('Volt ' + mb.voltages[bv].name, fmt(mb.voltages[bv].valV, 3) + ' V'));
    }
    if (Array.isArray(data.fans)) {
      for (var sf = 0; sf < data.fans.length; sf++) sBoard.appendChild(makeRow(data.fans[sf].name, data.fans[sf].rpm + ' RPM'));
    }
    if (Array.isArray(data.interfaces)) {
      for (var si = 0; si < data.interfaces.length; si++) {
        var ni = data.interfaces[si];
        sBoard.appendChild(makeRow(ni.name, '↓' + fmt(ni.downMbps, 1) + ' ↑' + fmt(ni.upMbps, 1) + ' Mbps (↓' + fmt(ni.dataDownGb, 1) + 'GB)'));
      }
    }
  }

  function postUi(payload) {
    try {
      fetch('/api/theme', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (e) {}
  }

  function postDevice(payload, label) {
    deviceFeedback.textContent = 'Aplicando ' + label + '...';
    fetch('/api/device', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); }).then(function (j) {
      deviceFeedback.textContent = j.ok ? (label + ' aplicado!') : ('ADB: ' + (j.error || 'desconectado'));
    }).catch(function () {
      deviceFeedback.textContent = 'Falha ao enviar para o PC';
    });
  }

  var compBtns = document.querySelectorAll('[data-comp-btn]');
  for (var cb = 0; cb < compBtns.length; cb++) {
    compBtns[cb].addEventListener('click', function () {
      switchCompartment(this.getAttribute('data-comp-btn'));
    });
  }

  function bindProp(selector, prop) {
    var attr = selector.replace(/[\[\]]/g, '');
    var btns = document.querySelectorAll(selector);
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        var patch = {};
        patch[prop] = this.getAttribute(attr);
        applyUi(patch);
        postUi(patch);
      });
    }
  }

  bindProp('[data-theme-btn]', 'theme');
  bindProp('[data-bg-btn]', 'bg');
  bindProp('[data-accent-btn]', 'accent');
  bindProp('[data-scale-btn]', 'fontScale');

  orientBtn.addEventListener('click', function () {
    var next = state.orientation === 'auto' ? 'landscape' : (state.orientation === 'landscape' ? 'portrait' : 'auto');
    applyUi({ orientation: next });
    postUi({ orientation: next });
  });

  var dBtns = document.querySelectorAll('[data-density-btn]');
  for (var db = 0; db < dBtns.length; db++) {
    dBtns[db].addEventListener('click', function () {
      var raw = this.getAttribute('data-density-btn');
      var val = raw === 'reset' ? 'reset' : Number(raw);
      postDevice({ density: val }, raw === 'reset' ? 'DPI Padrão' : 'DPI ' + val);
    });
  }

  var sBtns = document.querySelectorAll('[data-size-btn]');
  for (var sb = 0; sb < sBtns.length; sb++) {
    sBtns[sb].addEventListener('click', function () {
      var val = this.getAttribute('data-size-btn');
      postDevice({ size: val }, 'Resolução ' + val);
    });
  }

  var bBtns = document.querySelectorAll('[data-bright-btn]');
  for (var bb = 0; bb < bBtns.length; bb++) {
    bBtns[bb].addEventListener('click', function () {
      var val = Number(this.getAttribute('data-bright-btn'));
      postDevice({ brightness: val }, 'Brilho ' + Math.round((val / 255) * 100) + '%');
    });
  }

  fsBtn.addEventListener('click', function () {
    var docEl = document.documentElement;
    var isFs = document.fullscreenElement || document.webkitFullscreenElement;
    if (!isFs) {
      if (docEl.requestFullscreen) docEl.requestFullscreen();
      else if (docEl.webkitRequestFullscreen) docEl.webkitRequestFullscreen();
    } else {
      if (document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    }
  });

  hideNavBtn.addEventListener('click', function () {
    navBar.classList.add('is-hidden');
    document.body.classList.add('nav-hidden');
    showNavBtn.classList.remove('is-hidden');
  });

  showNavBtn.addEventListener('click', function () {
    navBar.classList.remove('is-hidden');
    document.body.classList.remove('nav-hidden');
    showNavBtn.classList.add('is-hidden');
  });

  // Restore saved preferences
  try {
    var saved = window.localStorage.getItem('mobile_sensor_v1');
    if (saved) applyUi(JSON.parse(saved));
  } catch (e) {}

  function connectStream() {
    var es = new EventSource('/api/stream');
    es.addEventListener('metrics', function (ev) {
      connDot.textContent = (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') ? 'USB' : 'LAN';
      connDot.className = 'conn-pill is-ok';
      try {
        renderMetrics(JSON.parse(ev.data));
      } catch (e) {}
    });
    es.addEventListener('ui', function (ev) {
      try {
        applyUi(JSON.parse(ev.data));
      } catch (e) {}
    });
    es.onerror = function () {
      connDot.textContent = 'OFF';
      connDot.className = 'conn-pill is-hot';
    };
  }

  connectStream();
})();
