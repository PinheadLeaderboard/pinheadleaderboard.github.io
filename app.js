// Set only after the public API allows GET from this site's origin.
const api = '';
const el = id => document.getElementById(id);
const variant = row => [row.table,row.version,row.rules].join(' / ');
let scores = [];

function render() {
  const params = new URLSearchParams(location.search);
  const player = params.get('player');
  const profile = !!player && scores.some(row => row.player === player);
  el('section').textContent = profile ? 'PLAYER PROFILE' : 'GLOBAL STANDINGS';
  el('heading').textContent = profile ? player : 'Leaderboard';
  el('board').hidden = profile || !scores.length;
  el('back').hidden = !profile;
  el('who').textContent = profile ? 'Table / Version / Rules' : 'Player';
  el('rank').textContent = profile ? 'Best' : 'Rank';
  const selected = scores.filter(row => profile ? row.player === player : variant(row) === el('board').value);
  el('rows').replaceChildren();
  let rank = 0;
  selected.forEach((row,i) => {
    if (!i || row.score !== selected[i-1].score) rank = i+1;
    const line = document.createElement('div');
    line.className = 'row';
    const number = document.createElement('span');
    number.textContent = profile ? 'PB' : '#' + rank;
    const link = document.createElement('a');
    link.textContent = profile ? variant(row) : row.player;
    link.href = '?' + (profile ? 'board=' : 'player=') + encodeURIComponent(link.textContent) + '#scores';
    const points = document.createElement('strong');
    points.textContent = BigInt(row.score).toLocaleString('en-US');
    line.append(number,link,points);
    el('rows').append(line);
  });
  el('message').hidden = selected.length > 0;
  el('message').textContent = 'No scores submitted yet.';
}

async function load() {
  el('reload').disabled = true;
  try {
    const response = await fetch(api + '/api/v1/boards',{credentials:'omit',cache:'no-store'});
    if (!response.ok) throw Error();
    const data = await response.json();
    if (!Array.isArray(data) || data.some(row => typeof row.score !== 'string' ||
        !/^\d{1,19}$/.test(row.score) || BigInt(row.score)>9223372036854775807n ||
        ![row.table,row.version,row.rules,row.player].every(s=>typeof s==='string' && /^[\w.-]{1,96}$/.test(s)))) throw Error();
    scores = data;
    const board = el('board');
    const current = board.value || new URLSearchParams(location.search).get('board');
    board.replaceChildren(...Array.from(new Set(scores.map(variant)),v=>new Option(v,v,false,v===current)));
    render();
  } catch {
    el('message').hidden = false;
    el('message').textContent = 'Could not refresh standings. Previous scores may be out of date.';
  } finally { el('reload').disabled = false; }
}
el('back').href = './#scores';
if (api) {
  el('reload').hidden = false;
  el('reload').onclick = load;
  setInterval(()=>{if(!document.hidden && !el("reload").disabled) load();},30000);
  el('board').onchange = render;
  el('message').textContent = 'Loading standings…';
  load();
}
