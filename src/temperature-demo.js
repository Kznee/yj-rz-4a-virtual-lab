export const ROOM_TEMPERATURE = 24;
export const DEFAULT_DEMO_GAP = 5;

// These authored values illustrate the sequence and the recording interval.
export const SAMPLE_INTERVAL = 30;
const COOLING_STEP = 10;
const COOLING_OFFSETS = [5, 2.4, 0.1, -1.9, -3.6, -5];
export const COOLING_DURATION = (COOLING_OFFSETS.length - 1) * SAMPLE_INTERVAL;

function roundReading(value) {
  return Math.round(value * 10) / 10;
}

function stepTo(current, target, step) {
  if (Math.abs(target - current) <= step) return target;
  return roundReading(current + Math.sign(target - current) * step);
}

export function heatingDemoTargets(setpoint, gap) {
  return {
    upper: Math.max(ROOM_TEMPERATURE, setpoint),
    lower: roundReading(Math.max(ROOM_TEMPERATURE, setpoint - gap)),
  };
}

export function advanceHeatingDemo(state) {
  if (!state.heating || !state.simulationActive || state.steadyLocked) return;
  const targets = heatingDemoTargets(state.setpoint, state.demoGap);
  const readings = state.demoTemperatures;
  readings.upper = stepTo(readings.upper, targets.upper, 2);
  readings.lower = stepTo(readings.lower, targets.lower, 1);
}

export function isHeatingDemoSteady(state) {
  const targets = heatingDemoTargets(state.setpoint, state.demoGap);
  return state.simulationActive
    && state.demoTemperatures.upper === targets.upper
    && state.demoTemperatures.lower === targets.lower;
}

export function prepareCooling(steadyLower, steadyUpper) {
  return { stage: 'preheat', steadyLower, steadyUpper, elapsed: -COOLING_STEP, samples: [] };
}

export function advanceCoolingDemo(cooling, readings) {
  if (cooling.stage === 'preheat') {
    const preheatTarget = roundReading(cooling.steadyLower + 6);
    const heaterTarget = Math.max(readings.upper, roundReading(preheatTarget + 2));
    readings.upper = stepTo(readings.upper, heaterTarget, 2);
    readings.lower = stepTo(readings.lower, preheatTarget, 1);
    if (readings.lower === preheatTarget) cooling.stage = 'ready';
    return;
  }

  if (cooling.stage !== 'cooling') return;
  cooling.elapsed = Math.min(COOLING_DURATION, cooling.elapsed + COOLING_STEP);
  const position = cooling.elapsed / SAMPLE_INTERVAL;
  const index = Math.floor(position);
  const from = COOLING_OFFSETS[index];
  const to = COOLING_OFFSETS[index + 1] ?? from;
  readings.lower = roundReading(cooling.steadyLower + from + (to - from) * (position - index));
  if (cooling.elapsed % SAMPLE_INTERVAL === 0) {
    cooling.samples.push({ elapsed: cooling.elapsed, temperature: readings.lower });
  }
  if (cooling.elapsed === COOLING_DURATION) cooling.stage = 'complete';
}
