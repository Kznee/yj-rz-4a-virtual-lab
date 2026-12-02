/** Wire the teaching controls to independent upper/lower demo readouts; this is not a heat-transfer solver. */
export function connectControls(model, onSelect = () => {}) {
  const state = {
    temperatures: { upper: 60.0, lower: 42.6 },
    setpoint: 60,
    heating: false,
    measure: 'lower',
    elapsed: 0,
    timerRunning: false,
  };

  const $ = selector => document.querySelector(selector);
  const tempValue = $('#temperature-value');
  const targetValue = $('#target-readout');
  const setpointValue = $('#setpoint-value');
  const timerValue = $('#timer-value');
  const heatState = $('#heat-state');
  const timerState = $('#timer-state');
  const measureState = $('#measure-state');
  const measurePosition = $('#measure-position');
  const measureParameter = $('#measure-parameter');
  const selectionHint = $('#selection-hint');
  const heatButton = $('#heat-toggle');
  const heatButtonLabel = $('#heat-button-label');
  const heatButtonState = $('#heat-button-state');
  const coarseKnob = $('#coarse-knob');
  const fineKnob = $('#fine-knob');
  let coarseAngle = 0;
  let fineAngle = 0;
  let elapsedBaseMs = 0;
  let timerStartedAt = null;
  let switchAnimationTimer = null;

  function elapsedSecondsNow() {
    const runningMs = timerStartedAt === null ? 0 : performance.now() - timerStartedAt;
    return Math.floor((elapsedBaseMs + runningMs) / 1000);
  }

  function formatSeconds(seconds) {
    return Math.floor(seconds).toString().padStart(4, '0');
  }

  function activeTemperature() {
    return state.temperatures[state.measure];
  }

  function render() {
    const elapsed = elapsedSecondsNow();
    state.elapsed = elapsed;
    tempValue.textContent = activeTemperature().toFixed(1);
    targetValue.textContent = state.setpoint.toFixed(1);
    setpointValue.textContent = state.setpoint.toFixed(1);
    timerValue.textContent = formatSeconds(elapsed);
    heatState.textContent = state.heating ? '加热演示中' : '待机';
    heatState.classList.toggle('is-active', state.heating);
    timerState.textContent = state.timerRunning ? '计时中' : elapsed > 0 ? '已暂停' : '已复位';
    timerState.classList.toggle('is-active', state.timerRunning);
    const isUpper = state.measure === 'upper';
    measureState.textContent = isUpper ? '上盘测量' : '下盘测量';
    measurePosition.textContent = isUpper ? '当前测量：上盘 C' : '当前测量：下盘 A';
    measureParameter.textContent = isUpper ? 'T₁' : 'T₂';
    selectionHint.textContent = isUpper ? '当前测量：恒温加热盘 C（T₁）' : '当前测量：散热铝盘 A（T₂）';
    heatButton.setAttribute('aria-pressed', String(state.heating));
    heatButtonLabel.textContent = state.heating ? '关闭加热' : '开启加热';
    heatButtonState.textContent = state.heating ? '演示状态：开启' : '当前关闭';
    document.querySelectorAll('[data-measure]').forEach(button => {
      const active = button.dataset.measure === state.measure;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    model.updateModelReadouts({ temperature: activeTemperature(), elapsed, heating: state.heating });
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

  heatButton.addEventListener('click', () => { state.heating = !state.heating; render(); });
  document.querySelectorAll('[data-measure]').forEach(button => {
    button.addEventListener('click', () => {
      const nextMeasure = button.dataset.measure;
      if (nextMeasure === state.measure) return;
      state.measure = nextMeasure;
      tempValue.classList.add('is-switching');
      if (switchAnimationTimer !== null) window.clearTimeout(switchAnimationTimer);
      window.requestAnimationFrame(() => {
        render();
        switchAnimationTimer = window.setTimeout(() => {
          tempValue.classList.remove('is-switching');
          switchAnimationTimer = null;
        }, 170);
      });
    });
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
    // Only the upper plate's display follows the heater setpoint in this UI demo.
    // The lower plate keeps its own independent demo value; no heat-transfer solver is implied.
    if (state.heating && state.temperatures.upper < state.setpoint) {
      state.temperatures.upper = Math.min(state.setpoint, Math.round((state.temperatures.upper + 0.2) * 10) / 10);
    }
    render();
  }, 1000);
  render();

  return {
    state,
    dispose() {
      window.clearInterval(intervalId);
      if (switchAnimationTimer !== null) window.clearTimeout(switchAnimationTimer);
    },
  };
}
