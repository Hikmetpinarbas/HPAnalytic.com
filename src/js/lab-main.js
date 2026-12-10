import './menu.js';
import './palette.js';
import { initShotMap } from '../charts/shotmap.js';
import { initPassNet } from '../charts/passnet.js';
import { initPitchLayersView } from './viz/pitch-layers-view.js';
import './lig.js';
import './oyuncular.js';
import './kars.js';

const inited = { shotmap: false, passnet: false, saha: false };

function ensureShot() {
  if (inited.shotmap) return;
  inited.shotmap = true;
  initShotMap('shotmap-container', '');
}

function ensurePass() {
  if (inited.passnet) return;
  inited.passnet = true;
  initPassNet('passnet-container', '');
}

function ensureSaha() {
  if (inited.saha) return;
  inited.saha = true;
  const el = document.getElementById('saha-container');
  if (el) initPitchLayersView(el);
}

const tabs = [...document.querySelectorAll('.lab-tab')];
const labTabs = document.querySelector('.lab-tabs');
labTabs?.setAttribute('role', 'tablist');
labTabs?.setAttribute('aria-label', 'Data Lab görünümleri');

function selectTab(tab) {
  const target = tab.dataset.target;
  for (const button of tabs) {
    const selected = button === tab;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    const panel = document.getElementById(button.dataset.target);
    panel?.classList.toggle('active', selected);
    if (panel) panel.hidden = !selected;
  }

  if (target === 'shotmap-container') ensureShot();
  if (target === 'passnet-container') ensurePass();
  if (target === 'saha-container') ensureSaha();
}

tabs.forEach((tab, index) => {
  tab.id = 'lab-tab-' + tab.dataset.target;
  tab.type = 'button';
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', tab.dataset.target);
  const panel = document.getElementById(tab.dataset.target);
  panel?.setAttribute('role', 'tabpanel');
  panel?.setAttribute('aria-labelledby', tab.id);
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', event => {
    const offset = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const next = event.key === 'Home' ? tabs[0]
      : event.key === 'End' ? tabs.at(-1)
      : offset ? tabs[(index + offset + tabs.length) % tabs.length] : null;
    if (!next) return;
    event.preventDefault();
    selectTab(next);
    next.focus();
  });
});

if (tabs.length) selectTab(tabs.find(tab => tab.classList.contains('active')) || tabs[0]);
