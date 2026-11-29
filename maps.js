/* Minecraften - mappe e votazione. CC0 1.0.
 * Caricato prima dell'applicazione principale da config.js.
 * La scelta viene salvata in localStorage e sincronizzata via Supabase RPC.
 */
(function () {
  'use strict';

  const MAPS = Object.freeze({
    vulcano: {
      id: 'vulcano', name: 'Isola Vulcanica', icon: '🌋', description: 'La mappa classica: centro pericoloso e risorse bilanciate.',
      theme: 'lava', centerRadius: 380, islandRadius: 250, bridgeWidth: 90, resourceMultiplier: 1
    },
    ghiacciaio: {
      id: 'ghiacciaio', name: 'Ghiacciaio', icon: '❄️', description: 'Ponti più larghi e risorse leggermente più lente: partite più tattiche.',
      theme: 'ice', centerRadius: 350, islandRadius: 275, bridgeWidth: 108, resourceMultiplier: .9, cars: 2
    },
    deserto: {
      id: 'deserto', name: 'Deserto delle Rovine', icon: '🏜️', description: 'Isole più piccole e raccolta rapida: partite aggressive.',
      theme: 'desert', centerRadius: 315, islandRadius: 225, bridgeWidth: 78, resourceMultiplier: 1.15, cars: 4
    },
    foresta: {
      id: 'foresta', name: 'Foresta Sospesa', icon: '🌲', description: 'Isole grandi e molti ostacoli naturali per imboscate.',
      theme: 'forest', centerRadius: 410, islandRadius: 290, bridgeWidth: 84, resourceMultiplier: 1
    }
  });

  const fallback = 'vulcano';
  const valid = id => Object.prototype.hasOwnProperty.call(MAPS, id) ? id : fallback;
  const getSelected = () => valid(localStorage.getItem('mk_map') || fallback);
  const setSelected = id => { const v = valid(id); localStorage.setItem('mk_map', v); return v; };

  function esc(value) {
    return String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  }

  function ensureStyle() {
    if (document.getElementById('mkMapStyle')) return;
    const style = document.createElement('style'); style.id = 'mkMapStyle';
    style.textContent = '#mkMapVote{margin:12px 0;text-align:left;background:rgba(255,255,255,.06);border-radius:10px;padding:10px}#mkMapVote h4{margin:0 0 7px;color:#ffd84d}#mkMapOptions{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}.mk-map{font:inherit;color:#fff;text-align:left;background:#1a2a55;border:2px solid #3b57a8;border-radius:8px;padding:7px;cursor:pointer}.mk-map.sel{border-color:#7dff7d;background:#244a3a}.mk-map small{display:block;opacity:.72;margin-top:3px}.mk-votes{float:right;color:#ffd84d;font-weight:700}@media(max-width:600px){#mkMapOptions{grid-template-columns:1fr}}';
    document.head.appendChild(style);
  }

  function render(votes) {
    const root = document.getElementById('mkMapVote'); if (!root) return;
    const counts = votes || {};
    root.innerHTML = '<h4>🗺️ Vota la mappa <span class="mk-votes">' + esc(MAPS[getSelected()].name) + '</span></h4><div id="mkMapOptions">' + Object.values(MAPS).map(m => '<button type="button" class="mk-map ' + (m.id === getSelected() ? 'sel' : '') + '" data-map="' + m.id + '">' + m.icon + ' <b>' + esc(m.name) + '</b><span class="mk-votes">' + (counts[m.id] || 0) + '</span><small>' + esc(m.description) + '</small></button>').join('') + '</div>';
    root.querySelectorAll('[data-map]').forEach(button => button.addEventListener('click', () => vote(button.dataset.map)));
  }

  async function vote(mapId) {
    const id = setSelected(mapId); render();
    const net = window.MK_NET;
    if (!net || !net.sb || !net.party || !net.user) return;
    const result = await net.sb.rpc('minecraften_vote_map', { p_party: net.party.id, p_map: id });
    if (result.error) { if (window.MK_MAP_MESSAGE) window.MK_MAP_MESSAGE(result.error.message); return; }
    render(result.data && result.data.votes ? result.data.votes : result.data || {});
  }

  function mount() {
    ensureStyle();
    const party = document.getElementById('onParty'); if (!party || document.getElementById('mkMapVote')) return;
    const root = document.createElement('section'); root.id = 'mkMapVote'; party.insertBefore(root, party.querySelector('#pMembers'));
    render();
  }

  window.MKMaps = Object.freeze({ maps: MAPS, valid, getSelected, setSelected, vote, render, mount });
  document.addEventListener('DOMContentLoaded', mount);
})();
