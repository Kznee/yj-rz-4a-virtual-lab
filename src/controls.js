const READING_STORAGE_KEY = 'yj-rz-4a-virtual-lab.readings.v1';
const ROOM_TEMPERATURE = 24.0;
const PREVIOUS_DEMO_DEFAULTS = { upper: 60.0, lower: 42.6 };
export function advanceHeatingDemo(state) {
  if (!state.heating || !state.simulationActive || state.steadyLocked || state.demoTemperatures.upper >= state.setpoint) return;

  state.demoTemperatures.upper = Math.min(state.setpoint, Math.round((state.demoTemperatures.upper + 0.2) * 10) / 10);
  state.demoTick += 1;
  if (state.demoTick % 2 === 0) {
    state.demoTemperatures.lower = Math.round((state.demoTemperatures.lower + 0.1) * 10) / 10;
  }
}

export function isHeatingDemoSteady(state) {
  return state.simulationActive && (state.steadyLocked || state.demoTemperatures.upper >= state.setpoint);
}

function roundTemperature(value) {
  return Math.round(Number(value) * 10) / 10;
}

function validTemperature(value) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return false;
  return Number.isFinite(Number(value)) && Number(value) >= -273.15;
}

function loadSavedReadings() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(READING_STORAGE_KEY) || '{}');
    const temperatures = saved.temperatures ?? {};
    const records = Array.isArray(saved.records) ? saved.records.flatMap(record => {
      if (!record || !['upper', 'lower'].includes(record.measure) || !validTemperature(record.temperature)) return [];
      const parsedDate = Date.parse(record.recordedAt);
      return [{
        measure: record.measure,
        temperature: roundTemperature(record.temperature),
        elapsed: Math.max(0, Math.floor(Number(record.elapsed) || 0)),
        recordedAt: Number.isFinite(parsedDate) ? new Date(parsedDate).toISOString() : new Date().toISOString(),
      }];
    }) : [];
    const restored = {};
    ['upper', 'lower'].forEach(measure => {
      const lastRecord = [...records].reverse().find(record => record.measure === measure);
      const savedValueIsValid = validTemperature(temperatures[measure]);
      const candidate = savedValueIsValid ? temperatures[measure] : lastRecord?.temperature;
      const hasManualValue = saved.manuallyEntered?.[measure] === true
        || Boolean(lastRecord)
        || (savedValueIsValid && roundTemperature(temperatures[measure]) !== PREVIOUS_DEMO_DEFAULTS[measure]);
      const preserve = hasManualValue && validTemperature(candidate);
      restored[measure] = {
        temperature: preserve ? roundTemperature(candidate) : ROOM_TEMPERATURE,
        manuallyEntered: preserve,
      };
    });
    return {
      temperatures: {
        upper: restored.upper.temperature,
        lower: restored.lower.temperature,
      },
      manuallyEntered: {
        upper: restored.upper.manuallyEntered,
        lower: restored.lower.manuallyEntered,
      },
      records,
    };
  } catch {
    return { temperatures: { upper: ROOM_TEMPERATURE, lower: ROOM_TEMPERATURE }, manuallyEntered: { upper: false, lower: false }, records: [] };
  }
}

/** Wire teaching controls, separate measured values, and a clearly labeled illustrative temperature animation. */
export function connectControls(model, onSelect = () => {}) {
  const savedReadings = loadSavedReadings();
  const state = {
    temperatures: savedReadings.temperatures,
    manuallyEntered: savedReadings.manuallyEntered,
    records: savedReadings.records,
    demoTemperatures: { ...savedReadings.temperatures },
    simulationActive: false,
    demoTick: 0,
    steadyLocked: false,
    setpoint: 55,
    heating: false,
    measure: 'lower',
    elapsed: 0,
    timerRunning: false,
  };

  const $ = selector => document.querySelector(selector);
  const tempValue = $('#temperature-value');
  const temperatureSource = $('#temperature-source');
  const readoutNote = $('#readout-note-text');
  const showMeasuredButton = $('#show-measured-temperature');
  const holdSteadyButton = $('#hold-steady-demo');
  const temperatureParameter = $('#temperature-parameter');
  const targetValue = $('#target-readout');
  const setpointValue = $('#setpoint-value');
  const timerValue = $('#timer-value');
  const heatState = $('#heat-state');
  const timerState = $('#timer-state');
  const measureState = $('#measure-state');
  const measurePosition = $('#measure-position');
  const selectionHint = $('#selection-hint');
  const readingEntryLabel = $('#reading-entry-label');
  const readingForm = $('#reading-entry-form');
  const readingInput = $('#reading-input');
  const recordsBody = $('#reading-records');
  const recordCount = $('#record-count');
  const recordStorageStatus = $('#record-storage-status');
  const heatButton = $('#heat-toggle');
  const heatButtonLabel = $('#heat-button-label');
  const heatButtonState = $('#heat-button-state');
  const coarseKnob = $('#coarse-knob');
  const fineKnob = $('#fine-knob');
  let coarseAngle = 0;
  let fineAngle = 0;
  let elapsedBaseMs = 0;
  let timerStartedAt = null;
  let temperatureTransitionTimer = 0;

  function elapsedSecondsNow() {
    const runningMs = timerStartedAt === null ? 0 : performance.now() - timerStartedAt;
    return Math.floor((elapsedBaseMs + runningMs) / 1000);
  }

  function formatSeconds(seconds) {
    return Math.floor(seconds).toString().padStart(4, '0');
  }

  function render(transitionTemperature = false) {
    const elapsed = elapsedSecondsNow();
    const temperature = state.simulationActive ? state.demoTemperatures[state.measure] : state.temperatures[state.measure];
    const demoSteady = isHeatingDemoSteady(state);
    state.elapsed = elapsed;
    window.clearTimeout(temperatureTransitionTimer);
    if (transitionTemperature) {
      tempValue.classList.add('is-changing');
      temperatureTransitionTimer = window.setTimeout(() => {
        tempValue.textContent = temperature.toFixed(1);
        tempValue.classList.remove('is-changing');
      }, 90);
    } else {
      tempValue.textContent = temperature.toFixed(1);
      tempValue.classList.remove('is-changing');
    }
    temperatureParameter.textContent = state.measure === 'upper' ? 'T₁' : 'T₂';
    temperatureSource.textContent = state.simulationActive ? '模拟演示' : state.manuallyEntered[state.measure] ? '手动录入' : '演示值';
    readoutNote.textContent = state.simulationActive
      ? `${state.heating ? (demoSteady ? '已进入稳态演示：当前 T₁、T₂读数保持稳定' : '升温演示中：读数随演示过程变化，可在稳定时锁定当前值') : '加热演示已暂停'}；读数仅作教学演示，不是真实测量或热传导计算。录入实测值可结束模拟。`
      : '初始读数为演示值；手动录入后显示你的测量值，网页未连接传感器';
    showMeasuredButton.hidden = !state.simulationActive;
    holdSteadyButton.hidden = !state.simulationActive || !state.heating || (demoSteady && !state.steadyLocked);
    holdSteadyButton.textContent = state.steadyLocked ? '继续动态演示' : '读数稳定时保持';
    targetValue.textContent = state.setpoint.toFixed(1);
    setpointValue.textContent = state.setpoint.toFixed(1);
    timerValue.textContent = formatSeconds(elapsed);
    heatState.textContent = state.heating ? (demoSteady ? '稳态演示中' : '升温模拟中') : state.simulationActive ? '演示已暂停' : '待机';
    heatState.classList.toggle('is-active', state.heating);
    timerState.textContent = state.timerRunning ? '计时中' : elapsed > 0 ? '已暂停' : '已复位';
    timerState.classList.toggle('is-active', state.timerRunning);
    measureState.textContent = state.measure === 'upper' ? '上盘测量' : '下盘测量';
    measurePosition.textContent = state.measure === 'upper' ? '当前测量：上盘 C' : '当前测量：下盘 A';
    selectionHint.textContent = state.measure === 'upper' ? '当前测量：上盘 C · T₁' : '当前测量：下盘 A · T₂';
    readingEntryLabel.textContent = state.measure === 'upper' ? '录入上盘恒温加热盘 C 温度 T₁' : '录入下盘散热铝盘 A 温度 T₂';
    heatButton.setAttribute('aria-pressed', String(state.heating));
    heatButtonLabel.textContent = state.heating ? '关闭加热' : '开启加热';
    heatButtonState.textContent = state.heating ? (demoSteady ? '稳态保持中' : '升温演示中') : state.simulationActive ? '模拟已暂停' : '当前关闭';
    document.querySelectorAll('[data-measure]').forEach(button => {
      const active = button.dataset.measure === state.measure;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    model.updateModelReadouts({ temperature, elapsed, heating: state.heating, transitionTemperature });
  }

  function saveReadings() {
    try {
      window.localStorage.setItem(READING_STORAGE_KEY, JSON.stringify({
        temperatures: state.temperatures,
        manuallyEntered: state.manuallyEntered,
        records: state.records,
      }));
      recordStorageStatus.textContent = '记录保存在当前浏览器';
    } catch {
      recordStorageStatus.textContent = '浏览器无法保存；关闭页面后记录可能丢失';
    }
  }

  function renderRecords() {
    recordsBody.replaceChildren();
    recordCount.textContent = `${state.records.length} 条记录${state.records.length > 10 ? ' · 最近 10 条显示' : ''}`;
    const records = state.records.slice(-10).reverse();
    if (records.length === 0) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 5;
      cell.className = 'empty-records';
      cell.textContent = '尚无记录。输入读数后点击“记录读数”。';
      row.append(cell);
      recordsBody.append(row);
      return;
    }
    records.forEach(record => {
      const row = document.createElement('tr');
      const values = [
        new Date(record.recordedAt).toLocaleString('zh-CN', { hour12: false }),
        `${formatSeconds(record.elapsed)} s`,
        record.measure === 'upper' ? '上盘 C' : '下盘 A',
        record.measure === 'upper' ? 'T₁' : 'T₂',
        `${record.temperature.toFixed(1)} °C`,
      ];
      values.forEach((value, index) => {
        const cell = document.createElement('td');
        cell.textContent = value;
        if (index === 4) cell.className = 'record-temperature';
        row.append(cell);
      });
      recordsBody.append(row);
    });
  }

  function changeSetpoint(delta, angleDelta) {
    state.setpoint = Math.min(80, Math.max(20, Math.round((state.setpoint + delta) * 10) / 10));
    if (angleDelta && Math.abs(delta) >= 1) coarseAngle += Math.sign(delta) * angleDelta;
    else if (angleDelta) fineAngle += Math.sign(delta) * angleDelta;
    coarseKnob.style.setProperty('--knob-angle', `${coarseAngle}deg`);
    fineKnob.style.setProperty('--knob-angle', `${fineAngle}deg`);
    render();
  }

  function makeRotaryControl(button, step, angleStep) {
    let startY = 0;
    let lastSteps = 0;
    let dragged = false;
    let suppressClick = false;
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      startY = event.clientY;
      lastSteps = 0;
      dragged = false;
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointermove', event => {
      if (!button.hasPointerCapture(event.pointerId)) return;
      const totalSteps = Math.trunc((startY - event.clientY) / 14);
      if (totalSteps !== lastSteps) {
        dragged = true;
        changeSetpoint((totalSteps - lastSteps) * step, (totalSteps - lastSteps) * angleStep);
        lastSteps = totalSteps;
      }
    });
    button.addEventListener('pointerup', event => {
      if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
      if (dragged) {
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 0);
      }
    });
    button.addEventListener('click', () => {
      if (suppressClick) return;
      changeSetpoint(step, angleStep);
    });
  }

  makeRotaryControl(coarseKnob, 1, 14);
  makeRotaryControl(fineKnob, 0.1, 12);
  document.querySelectorAll('[data-temp-step]').forEach(button => {
    button.addEventListener('click', () => {
      const step = Number(button.dataset.tempStep);
      changeSetpoint(step, Math.sign(step) * (Math.abs(step) >= 1 ? 14 : 12));
    });
  });

  heatButton.addEventListener('click', () => {
    state.heating = !state.heating;
    if (state.heating && !state.simulationActive) {
      state.demoTemperatures = { ...state.temperatures };
      state.demoTick = 0;
      state.steadyLocked = false;
      state.simulationActive = true;
    }
    render();
  });
  showMeasuredButton.addEventListener('click', () => {
    state.heating = false;
    state.simulationActive = false;
    state.steadyLocked = false;
    state.demoTemperatures = { ...state.temperatures };
    render(true);
  });
  holdSteadyButton.addEventListener('click', () => {
    state.steadyLocked = !state.steadyLocked;
    render(true);
  });
  document.querySelectorAll('[data-measure]').forEach(button => {
    button.addEventListener('click', () => {
      const nextMeasure = button.dataset.measure;
      if (nextMeasure === state.measure) return;
      state.measure = nextMeasure;
      render(true);
    });
  });
  readingForm.addEventListener('submit', event => {
    event.preventDefault();
    const temperature = Number(readingInput.value);
    if (!validTemperature(temperature)) {
      readingInput.focus();
      return;
    }
    const measuredTemperature = roundTemperature(temperature);
    state.heating = false;
    state.simulationActive = false;
    state.steadyLocked = false;
    state.temperatures[state.measure] = measuredTemperature;
    state.manuallyEntered[state.measure] = true;
    state.demoTemperatures = { ...state.temperatures };
    state.records.push({
      measure: state.measure,
      temperature: measuredTemperature,
      elapsed: elapsedSecondsNow(),
      recordedAt: new Date().toISOString(),
    });
    saveReadings();
    render(true);
    renderRecords();
    readingInput.value = '';
  });
  $('#clear-records').addEventListener('click', () => {
    state.records = [];
    saveReadings();
    renderRecords();
  });
  $('#timer-start').addEventListener('click', () => {
    if (timerStartedAt === null) {
      timerStartedAt = performance.now();
      state.timerRunning = true;
      render();
    }
  });
  $('#timer-pause').addEventListener('click', () => {
    if (timerStartedAt !== null) elapsedBaseMs += performance.now() - timerStartedAt;
    timerStartedAt = null;
    state.timerRunning = false;
    render();
  });
  $('#timer-reset').addEventListener('click', () => {
    elapsedBaseMs = 0;
    timerStartedAt = null;
    state.elapsed = 0;
    state.timerRunning = false;
    render();
  });

  document.querySelectorAll('[data-layer]').forEach(input => {
    input.addEventListener('change', () => {
      model.partGroups[input.dataset.layer].visible = input.checked;
      onSelect(input.dataset.layer);
    });
  });
  const explodeButton = $('#explode-button');
  explodeButton.addEventListener('click', () => {
    const exploded = explodeButton.getAttribute('aria-pressed') !== 'true';
    explodeButton.setAttribute('aria-pressed', String(exploded));
    explodeButton.innerHTML = exploded ? '<span class="icon">↕</span> 合拢复位' : '<span class="icon">↕</span> 分层拆解';
    model.setExploded(exploded);
  });
  $('#reset-view').addEventListener('click', () => model.resetView());

  const intervalId = window.setInterval(() => {
    // UI-only trend: readings change during warm-up, then hold; no physical result is calculated.
    advanceHeatingDemo(state);
    render();
  }, 1000);
  if (state.records.length > 0) recordStorageStatus.textContent = `已恢复 ${state.records.length} 条本地记录`;
  renderRecords();
  render();

  return {
    state,
    dispose() { window.clearInterval(intervalId); window.clearTimeout(temperatureTransitionTimer); },
  };
}
