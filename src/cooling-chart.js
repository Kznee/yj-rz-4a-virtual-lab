import { COOLING_DURATION, SAMPLE_INTERVAL } from './temperature-demo.js';

const svgNamespace = 'http://www.w3.org/2000/svg';
const plot = { left: 46, top: 21, right: 417, bottom: 154 };

function svgElement(tag, attributes, text) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text !== undefined) element.textContent = text;
  return element;
}

/** Draw only the temperatures that have already been sampled. */
export function drawCoolingChart(svg, { steadyLower, samples }) {
  const x = seconds => plot.left + (plot.right - plot.left) * seconds / COOLING_DURATION;
  const y = temperature => plot.top + (plot.bottom - plot.top) * (steadyLower + 5 - temperature) / 10;
  const elements = [];
  for (const offset of [5, 0, -5]) {
    const temperature = steadyLower + offset;
    const row = y(temperature);
    elements.push(svgElement('line', {
      x1: plot.left, y1: row, x2: plot.right, y2: row,
      class: offset === 0 ? 'cooling-chart-reference' : 'cooling-chart-grid',
    }));
    elements.push(svgElement('text', { x: plot.left - 8, y: row + 4, 'text-anchor': 'end' }, temperature.toFixed(1)));
  }
  for (let seconds = 0; seconds <= COOLING_DURATION; seconds += SAMPLE_INTERVAL) {
    elements.push(svgElement('text', { x: x(seconds), y: plot.bottom + 17, 'text-anchor': 'middle' }, seconds));
  }
  elements.push(svgElement('text', { x: plot.left, y: 12 }, '温度 / °C'));
  elements.push(svgElement('text', { x: plot.right, y: 190, 'text-anchor': 'end' }, '演示时间 / s'));
  elements.push(svgElement('path', {
    class: 'cooling-chart-line',
    d: samples.map((sample, index) => `${index === 0 ? 'M' : 'L'} ${x(sample.elapsed)} ${y(sample.temperature)}`).join(' '),
  }));
  for (const { elapsed, temperature } of samples) {
    const point = svgElement('circle', { cx: x(elapsed), cy: y(temperature), r: 4, class: 'cooling-chart-point' });
    point.append(svgElement('title', {}, `${elapsed} s · ${temperature.toFixed(1)} °C`));
    elements.push(point);
  }
  svg.replaceChildren(...elements);
}
