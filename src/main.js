import { connectControls } from './controls.js';
import { componentInfo, defaultInfo } from './content.js';

const root = document.querySelector('#three-root');
const errorNotice = document.querySelector('#model-error');

function showComponent(partId) {
  const info = componentInfo[partId] ?? defaultInfo;
  const isMaterial = ['A', 'B', 'C'].includes(partId);
  document.querySelector('#info-number').textContent = info.number;
  document.querySelector('#info-section-label').textContent = isMaterial ? 'MATERIAL GUIDE' : 'COMPONENT GUIDE';
  document.querySelector('#info-kicker').textContent = info.kicker;
  document.querySelector('#info-title').textContent = info.title;
  document.querySelector('#info-description').textContent = info.description;
  document.querySelector('#info-material-status').textContent = isMaterial ? info.materialStatus : '结构部件';
  document.querySelector('#info-material').textContent = isMaterial ? info.material : '此部件不属于 A / B / C 材料层';
  const facts = document.querySelector('#info-facts');
  facts.replaceChildren(...(info.facts ?? []).map(text => {
    const item = document.createElement('span');
    item.textContent = text;
    return item;
  }));
  document.querySelectorAll('[data-material-tab]').forEach(tab => {
    const active = tab.dataset.materialTab === partId;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('.layer-toggle').forEach(layer => {
    const input = layer.querySelector('[data-layer]');
    layer.classList.toggle('is-selected', isMaterial && input?.dataset.layer === partId);
  });
  document.querySelectorAll('[data-part-callout]').forEach(label => {
    label.classList.toggle('active', isMaterial && label.dataset.partCallout === partId);
  });
}

document.querySelectorAll('[data-material-tab]').forEach(tab => {
  tab.addEventListener('click', () => showComponent(tab.dataset.materialTab));
});
document.querySelectorAll('[data-part-callout]').forEach(label => {
  label.addEventListener('click', () => showComponent(label.dataset.partCallout));
});
showComponent('A');

const controls = connectControls(showComponent);
let model;

async function loadInstrument() {
  try {
    const [THREE, { createInstrument }] = await Promise.all([
      import('three'),
      import('./instrument.js'),
    ]);
    model = createInstrument(THREE, root, showComponent);
    controls.attachModel(model);
  } catch (error) {
    console.error('Unable to create the Three.js instrument model.', error);
    errorNotice.hidden = false;
  }
}

loadInstrument();
window.addEventListener('pagehide', event => {
  if (event.persisted) return;
  controls.dispose();
  model?.dispose();
});
