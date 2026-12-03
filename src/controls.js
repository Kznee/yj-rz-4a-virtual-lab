import {
  ROOM_TEMPERATURE, DEFAULT_DEMO_GAP, heatingDemoTargets,
  advanceHeatingDemo, isHeatingDemoSteady, prepareCooling, advanceCoolingDemo,
} from './temperature-demo.js';
import { drawCoolingChart } from './cooling-chart.js';

const READING_STORAGE_KEY = 'yj-rz-4a-virtual-lab.readings.v1';
const PREVIOUS_DEMO_DEFAULTS = { upper: 60.0, lower: 42.6 };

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
export function connectControls(onSelect = () => {}) {
  const savedReadings = loadSavedReadings();
  let model = null;
  const state = {
    temperatures: savedReadings.temperatures,
    manuallyEntered: savedReadings.manuallyEntered,
    records: savedReadings.records,
    demoTemperatures: { upper: ROOM_TEMPERATURE, lower: ROOM_TEMPERATURE },
    simulationActive: false,
    steadyLocked: false,
    demoGap: DEFAULT_DEMO_GAP,
    cooling: null,
    setpoint: 60,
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
  const timerLabel = $('#timer-label');
  const timerUnit = $('#timer-unit');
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
  const gapInput = $('#demo-gap');
  const gapHint = $('#demo-gap-hint');
  const coolingStep = $('#cooling-step');
  const coolingReset = $('#cooling-reset');
  const coolingStatus = $('#cooling-status');
  const coolingResult = $('#cooling-result');
  const coolingTemperature = $('#cooling-temperature');
  const coolingElapsed = $('#cooling-elapsed');
  const coolingSamples = $('#cooling-samples');
  const emptyCoolingRow = coolingSamples.firstElementChild.cloneNode(true);
  const coolingFigure = $('#cooling-figure');
  const coolingChart = $('#cooling-chart');
  const coolingSection = $('#cooling-demo');
  const demoNext = $('#demo-next');
  const demoGuideStatus = $('#demo-guide-status');
  const demoSteps = [...document.querySelectorAll('[data-demo-step]')];
  const modelConfiguration = $('#model-configuration');
  const explodeButton = $('#explode-button');
  const resetView = $('#reset-view');
  const layers = [...document.querySelectorAll('[data-layer]')];
  const measureButtons = document.querySelectorAll('[data-measure]');
  const manualTimerButtons = document.querySelectorAll('.timer-buttons button');
  const coarseKnob = $('#coarse-knob');
  const fineKnob = $('#fine-knob');
  const stepButtons = document.querySelectorAll('[data-temp-step]');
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

  function canPrepareCooling() {
    return state.heating && isHeatingDemoSteady(state)
      && roundTemperature(state.demoTemperatures.lower - 5) > ROOM_TEMPERATURE;
  }

  function guideStep() {
    const cooling = state.cooling;
    if (cooling?.stage === 'preheat') return {
      phase: 'preheat', label: '预热 A 盘中', message: '样品 B 已取出，C 与 A 接触。等 A 盘升到稳态 T₂ 以上约 6°C。',
    };
    if (cooling?.stage === 'ready') return {
      phase: 'preheat', action: 'cool', label: '关加热、移开 C', message: 'A 盘已预热。移开 C 后，A 盘独立散热。',
    };
    if (cooling) {
      const complete = cooling.stage === 'complete';
      return {
        phase: 'cooling', complete, action: 'review', label: '查看冷却记录',
        message: complete
          ? `已记录 ${cooling.samples.length} 个温度点，降温区间用时 ${cooling.elapsed} 演示秒。`
          : 'A 盘达到计时起点后，网页开始计时，每 30 演示秒取一个温度点。',
      };
    }
    if (!state.heating || state.steadyLocked) return {
      phase: 'warmup', action: 'heat',
      label: state.simulationActive ? '继续升温演示' : '开始升温演示',
      message: 'C 加热，热量穿过样品 B 后传到下盘 A。',
    };
    if (canPrepareCooling()) return {
      phase: 'steady', action: 'prepare', label: '记录稳态并预热 A',
      message: `上盘 T₁ 为 ${state.demoTemperatures.upper.toFixed(1)}°C，下盘 T₂ 为 ${state.demoTemperatures.lower.toFixed(1)}°C，可以记录稳态读数。`,
    };
    if (isHeatingDemoSteady(state)) return {
      phase: 'steady', label: '请调高下盘目标', message: '冷却终点需要高于室温。可以调高上盘设定或缩小演示温差。',
    };
    return {
      phase: 'warmup', label: '等待上下盘稳定', message: '上盘先升温，下盘逐步跟上。两盘稳定后进入下一步。',
    };
  }

  function renderGuide() {
    const step = guideStep();
    const current = demoSteps.findIndex(item => item.dataset.demoStep === step.phase);
    demoSteps.forEach((item, index) => {
      if (index === current && !step.complete) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
      item.classList.toggle('is-done', index < current || Boolean(step.complete));
    });
    demoNext.disabled = !step.action;
    if (demoNext.textContent !== step.label) demoNext.textContent = step.label;
    if (demoGuideStatus.textContent !== step.message) demoGuideStatus.textContent = step.message;
  }

  function renderCooling() {
    const cooling = state.cooling;
    const stage = cooling?.stage;
    coolingStep.disabled = cooling ? stage !== 'ready' : !canPrepareCooling();
    coolingStep.textContent = stage === 'ready' ? '模拟关加热、移开 C' : '模拟取出 B 并预热 A';
    coolingStep.hidden = stage === 'cooling' || stage === 'complete';
    coolingReset.hidden = !cooling;
    coolingResult.hidden = !cooling;
    let message = '先开启加热，等上盘和下盘都稳定。';
    if (cooling) {
      const t2 = cooling.steadyLower.toFixed(1);
      const start = (cooling.steadyLower + 5).toFixed(1);
      const end = (cooling.steadyLower - 5).toFixed(1);
      const range = `已记录稳态 T₁ ${cooling.steadyUpper.toFixed(1)}°C、T₂ ${t2}°C。计时区间为 ${start}°C 至 ${end}°C。`;
      if (stage === 'preheat') message = `${range} 正在预热 A 盘。`;
      else if (stage === 'ready') message = `${range} A 盘已预热，请关加热并移开 C。`;
      else if (stage === 'complete') message = `${range} 已记录整个降温区间。`;
      else if (cooling.elapsed < 0) message = `${range} 等待 A 盘降到计时起点。`;
      else message = `${range} 自然冷却计时中，每 30 演示秒记录一次。`;
      coolingTemperature.textContent = `${state.demoTemperatures.lower.toFixed(1)}°C`;
      coolingElapsed.textContent = cooling.elapsed < 0 ? '待计时' : `${cooling.elapsed} 演示秒`;
      const shown = coolingSamples.querySelectorAll('tr[data-sample]').length;
      if (shown === 0 && cooling.samples.length > 0) coolingSamples.replaceChildren();
      cooling.samples.slice(shown).forEach(sample => {
        const row = coolingSamples.insertRow();
        row.dataset.sample = '';
        row.insertCell().textContent = String(sample.elapsed);
        row.insertCell().textContent = sample.temperature.toFixed(1);
      });
      if (cooling.samples.length !== shown) {
        drawCoolingChart(coolingChart, cooling);
        coolingFigure.hidden = false;
      }
    } else if (state.heating && isHeatingDemoSteady(state)) {
      message = canPrepareCooling()
        ? `稳态 T₂ 为 ${state.demoTemperatures.lower.toFixed(1)}°C，可以开始预热 A 盘。`
        : '该情景的冷却终点需高于室温。请提高上盘设定，或缩小演示稳态温差。';
    }
    if (coolingStatus.textContent !== message) coolingStatus.textContent = message;
  }

  function render(transitionTemperature = false) {
    const elapsed = elapsedSecondsNow();
    const temperature = state.simulationActive ? state.demoTemperatures[state.measure] : state.temperatures[state.measure];
    const demoSteady = !state.cooling && isHeatingDemoSteady(state);
    const stage = state.cooling?.stage;
    const assembly = stage === 'preheat' || stage === 'ready' ? 'contact' : stage ? 'separated' : 'stacked';
    const autoTiming = Boolean(stage);
    const instrumentElapsed = autoTiming ? Math.max(0, state.cooling.elapsed) : elapsed;
    let heatingStatus = '待机';
    if (stage === 'complete') heatingStatus = '冷却演示完成';
    else if (stage === 'cooling') heatingStatus = '自然冷却演示';
    else if (stage) heatingStatus = stage === 'ready' ? '预热完成' : '预热 A 盘';
    else if (state.heating) {
      if (demoSteady) heatingStatus = '稳态保持中';
      else heatingStatus = state.steadyLocked ? '升温演示已暂停' : '升温演示中';
    } else if (state.simulationActive) heatingStatus = '演示已暂停';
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
    temperatureParameter.textContent = state.measure === 'upper' ? 'T₁' : state.cooling ? 'Tₐ' : 'T₂';
    temperatureSource.textContent = state.simulationActive ? '模拟演示' : state.manuallyEntered[state.measure] ? '手动录入' : '演示值';
    readoutNote.textContent = state.simulationActive
      ? `${heatingStatus}。读数按本次教学情景演示，A 盘的冷却计时见下方。`
      : '初始读数为演示值；手动录入后显示你的测量值，网页未连接传感器';
    showMeasuredButton.hidden = !state.simulationActive;
    holdSteadyButton.hidden = !state.heating || Boolean(state.cooling) || demoSteady;
    holdSteadyButton.textContent = state.steadyLocked ? '继续升温演示' : '暂停升温演示';
    gapInput.disabled = Boolean(state.cooling);
    coarseKnob.disabled = gapInput.disabled;
    fineKnob.disabled = gapInput.disabled;
    stepButtons.forEach(button => { button.disabled = gapInput.disabled; });
    const targets = heatingDemoTargets(state.setpoint, state.demoGap);
    gapHint.textContent = `本情景下盘目标 ${targets.lower.toFixed(1)}°C。温差可按样品或实测情况调整。`;
    targetValue.textContent = state.setpoint.toFixed(1);
    setpointValue.textContent = state.setpoint.toFixed(1);
    const timerReading = formatSeconds(instrumentElapsed);
    if (timerValue.textContent !== timerReading) timerValue.textContent = timerReading;
    timerLabel.textContent = autoTiming ? '冷却计时' : '计时显示';
    timerUnit.textContent = autoTiming ? '演示 s' : 's';
    heatState.textContent = heatingStatus;
    heatState.classList.toggle('is-active', state.heating);
    if (autoTiming) {
      timerState.textContent = stage === 'complete' ? '已记录' : state.cooling.elapsed < 0 ? '待计时' : '自动计时';
    } else {
      timerState.textContent = state.timerRunning ? '计时中' : elapsed > 0 ? '已暂停' : '已复位';
    }
    timerState.classList.toggle('is-active', autoTiming ? stage === 'cooling' && state.cooling.elapsed >= 0 : state.timerRunning);
    manualTimerButtons.forEach(button => { button.disabled = autoTiming; });
    measureState.textContent = state.measure === 'upper' ? '上盘测量' : '下盘测量';
    measurePosition.textContent = state.measure === 'upper' ? '当前测量：上盘 C' : '当前测量：下盘 A';
    selectionHint.textContent = `${measurePosition.textContent} · ${temperatureParameter.textContent}`;
    readingEntryLabel.textContent = state.measure === 'upper' ? '录入上盘恒温加热盘 C 温度 T₁' : '录入下盘散热铝盘 A 温度 T₂';
    heatButton.setAttribute('aria-pressed', String(state.heating));
    heatButton.disabled = Boolean(state.cooling);
    heatButtonLabel.textContent = state.heating ? '关闭加热' : '开启加热';
    heatButtonState.textContent = state.simulationActive ? heatingStatus : '当前关闭';
    measureButtons.forEach(button => {
      const active = button.dataset.measure === state.measure;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    modelConfiguration.textContent = {
      stacked: '装配：C → B → A', contact: 'B 已取出 · C 与 A 接触', separated: 'C 已移开 · A 自然冷却',
    }[assembly];
    if (model) {
      model.setAssembly(assembly);
      model.updateModelReadouts({ temperature, elapsed: instrumentElapsed, heating: state.heating, transitionTemperature });
    }
    explodeButton.disabled = !model || autoTiming;
    resetView.disabled = !model;
    layers.forEach(input => { input.disabled = !model || autoTiming; });
    renderCooling();
    renderGuide();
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
    if (state.cooling) return;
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
  stepButtons.forEach(button => {
    button.addEventListener('click', () => {
      const step = Number(button.dataset.tempStep);
      changeSetpoint(step, Math.sign(step) * (Math.abs(step) >= 1 ? 14 : 12));
    });
  });

  heatButton.addEventListener('click', () => {
    state.heating = !state.heating;
    if (state.heating && !state.simulationActive) {
      state.demoTemperatures = { upper: ROOM_TEMPERATURE, lower: ROOM_TEMPERATURE };
      state.steadyLocked = false;
      state.simulationActive = true;
    }
    render();
  });
  function stopDemo() {
    state.heating = false;
    state.simulationActive = false;
    state.steadyLocked = false;
    state.cooling = null;
    coolingSamples.replaceChildren(emptyCoolingRow.cloneNode(true));
    coolingFigure.hidden = true;
  }
  showMeasuredButton.addEventListener('click', () => {
    stopDemo();
    render(true);
  });
  holdSteadyButton.addEventListener('click', () => {
    state.steadyLocked = !state.steadyLocked;
    render(true);
  });
  gapInput.addEventListener('change', () => {
    if (gapInput.validity.valid) state.demoGap = gapInput.valueAsNumber;
    gapInput.value = state.demoGap.toFixed(1);
    render();
  });
  coolingStep.addEventListener('click', () => {
    if (state.cooling?.stage === 'ready') {
      state.heating = false;
      state.cooling.stage = 'cooling';
    } else if (!state.cooling && canPrepareCooling()) {
      state.cooling = prepareCooling(state.demoTemperatures.lower, state.demoTemperatures.upper);
      state.measure = 'lower';
    }
    render(true);
  });
  demoNext.addEventListener('click', () => {
    const { action } = guideStep();
    if (action === 'heat') {
      if (state.heating) holdSteadyButton.click();
      else heatButton.click();
    } else if (action === 'prepare' || action === 'cool') {
      coolingStep.click();
    } else if (action === 'review') {
      coolingSection.focus();
    }
  });
  coolingReset.addEventListener('click', () => {
    stopDemo();
    render(true);
    heatButton.focus();
  });
  measureButtons.forEach(button => {
    button.addEventListener('click', () => {
      const nextMeasure = button.dataset.measure;
      if (nextMeasure === state.measure) return;
      state.measure = nextMeasure;
      render(true);
    });
  });
  readingForm.addEventListener('submit', event => {
    event.preventDefault();
    const temperature = readingInput.valueAsNumber;
    if (!validTemperature(temperature)) {
      readingInput.focus();
      return;
    }
    const measuredTemperature = roundTemperature(temperature);
    stopDemo();
    state.temperatures[state.measure] = measuredTemperature;
    state.manuallyEntered[state.measure] = true;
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

  layers.forEach(input => {
    input.addEventListener('change', () => {
      model?.setLayerVisible(input.dataset.layer, input.checked);
      onSelect(input.dataset.layer);
    });
  });
  explodeButton.addEventListener('click', () => {
    const exploded = explodeButton.getAttribute('aria-pressed') !== 'true';
    explodeButton.setAttribute('aria-pressed', String(exploded));
    explodeButton.innerHTML = exploded ? '<span class="icon">↕</span> 合拢复位' : '<span class="icon">↕</span> 分层拆解';
    model?.setExploded(exploded);
  });
  resetView.addEventListener('click', () => model?.resetView());

  const intervalId = window.setInterval(() => {
    if (state.cooling) advanceCoolingDemo(state.cooling, state.demoTemperatures);
    else advanceHeatingDemo(state);
    render();
  }, 1000);
  if (state.records.length > 0) recordStorageStatus.textContent = `已恢复 ${state.records.length} 条本地记录`;
  renderRecords();
  render();

  return {
    state,
    attachModel(next) {
      model = next;
      render();
    },
    dispose() { window.clearInterval(intervalId); window.clearTimeout(temperatureTransitionTimer); },
  };
}
