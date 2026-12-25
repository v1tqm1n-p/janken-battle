// じゃんけんモンスターバトル サーバー (Node.js のみ・インストール不要)
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const PORT = process.env.PORT || 3000;

const TR = {
  heal:['じこさいせい','ターン終了時 HP+2'], tough:['かたいカラ','受けるダメージ-2'],
  thorn:['トゲトゲ','攻撃されると相手に2ダメージ'], first:['しゅんそく','あいこの時は必ず先に攻撃'],
  drain:['ちゅーちゅー','与えたダメージの半分回復'], lucky:['ラッキー','25%でダメージ2倍'],
  rage:['ぶちギレ','HPが半分以下で+3ダメージ'] };
// mv: [手(g/c/p), 技名, ダメージ]   art: s=体型 c/d=色 e=飾り ey=目 mo=口 st=背景
const MONS = [
 {id:'puni',n:'ぷにまる',hp:30,s:5,t:'heal',mv:[['g','はじけパンチ',5],['c','ちょきちょき',5],['p','ふわふわビンタ',5]],art:{s:'blob',c:'#7be0ff',d:'#ffb3d9',e:[],ey:'r',mo:'sm',st:'pop'}},
 {id:'gao',n:'ガオたん',hp:34,s:7,t:'rage',mv:[['g','がぶがぶ',6],['g','ひっかき',7],['c','たてがみカッター',5]],art:{s:'round',c:'#ffa733',d:'#c96a00',e:['ears','tail'],ey:'r',mo:'gr',st:'pop'}},
 {id:'kame',n:'カメゾー',hp:42,s:2,t:'tough',mv:[['p','ずっしりプレス',7],['p','ひっこみアタック',5],['g','こうらパンチ',4]],art:{s:'blob',c:'#6fcf6f',d:'#3a8f3a',e:['shell'],ey:'s',mo:'sm',st:'pop'}},
 {id:'hari',n:'ハリーナ',hp:32,s:6,t:'thorn',mv:[['c','トゲトゲちょき',6],['c','ハリせんぼん',5],['p','まるまるタックル',6]],art:{s:'round',c:'#c79a6b',d:'#7a4f2a',e:['spikes'],ey:'r',mo:'sm',st:'pop'}},
 {id:'zero',n:'ゼロ丸',hp:26,s:10,t:'first',mv:[['g','かげぬい',6],['c','いあいぎり',8],['c','しゅりけん',6]],art:{s:'tall',c:'#3b3b5c',d:'#ff3d6e',e:['scarf','tail'],ey:'c',mo:'fl',st:'cool'}},
 {id:'vamp',n:'ヴァンぴー',hp:30,s:8,t:'drain',mv:[['c','ムーンクロー',6],['p','ナイトウィング',7],['g','ちゅうちゅう',5]],art:{s:'blob',c:'#7a3fb5',d:'#ff4d6d',e:['wings','ears'],ey:'c',mo:'gr',st:'cool'}},
 {id:'kuro',n:'クローバ',hp:28,s:5,t:'lucky',mv:[['p','はっぱカッター',5],['p','クローバーボム',6],['c','しあわせキック',5]],art:{s:'tall',c:'#8fe36a',d:'#fff176',e:['antenna'],ey:'r',mo:'sm',st:'pop'}},
 {id:'dora',n:'ドラギオン',hp:36,s:6,t:'rage',mv:[['g','ほのおのこぶし',9],['g','だいばくはつ',7],['p','ほのおのブレス',5]],art:{s:'tri',c:'#e8433f',d:'#ffd23f',e:['horns','wings','tail'],ey:'c',mo:'gr',st:'cool'}},
 {id:'ahir',n:'ぽけ〜っとアヒル',hp:38,s:1,t:'lucky',mv:[['g','ぼーっとパンチ',3],['c','よそみつつき',3],['p','ねぼけどっすん',11]],art:{s:'blob',c:'#ffe14d',d:'#ff9f1c',e:[],ey:'d',mo:'op',st:'goofy'}},
 {id:'gole',n:'ゴーレ丸',hp:46,s:1,t:'tough',mv:[['p','ごろごろパー',8],['p','どすんパー',6],['p','きゅうけいパー',5]],art:{s:'box',c:'#b5b5c8',d:'#6b6b80',e:['antenna'],ey:'r',mo:'fl',st:'pop'}},
 {id:'fuwa',n:'ふわりん',hp:24,s:9,t:'drain',mv:[['c','つんつん',5],['p','おどろかし',6],['g','ぞくぞく',5]],art:{s:'tall',c:'#ffffff',d:'#b8f0ff',e:[],ey:'d',mo:'op',st:'goofy'}},
 {id:'robo',n:'ロボ・ガシャン',hp:34,s:4,t:'thorn',mv:[['g','ロケットパンチ',7],['c','ハサミカッター',6],['p','ビームシールド',5]],art:{s:'box',c:'#4aa3ff',d:'#ff9f1c',e:['antenna','crown'],ey:'c',mo:'fl',st:'cool'}},
];
const MM = Object.fromEntries(MONS.map(m => [m.id, m]));
const beat = {g:'c', c:'p', p:'g'};
const rooms = {};
const getRoom = c => rooms[c] || (rooms[c] = {c, ps:[null,null], sp:[], ph:'lobby', last:null, win:null, tn:0, dl:null});

const send = (res, o) => res.write('data:' + JSON.stringify(o) + '\n\n');
const pv = (r, p, self) => ({name:p.name, on:!!p.res, team:(self || r.ph !== 'pick') ? p.team : null, act:p.act, ult:p.ult, ready:p.ready});
const view = (r, i) => ({left:r.dl ? Math.max(0, Math.ceil((r.dl - Date.now()) / 1000)) : null, code:r.c, me:i, ph:r.ph, last:r.last, win:r.win, ps:r.ps.map((p, k) => p && pv(r, p, k === i))});
const bc = r => { r.ps.forEach((p, i) => p && p.res && send(p.res, view(r, i))); r.sp.forEach(s => send(s.res, view(r, -1))); };
const cur = p => p.team[p.act];

function atk(r, i, mult, L) {
  const A = r.ps[i], D = r.ps[1 - i], ca = cur(A), cd = cur(D), am = MM[ca.id], dm = MM[cd.id];
  const mv = am.mv[A.ch.mv]; let d = mv[2];
  if (A.ch.ult) { d *= 2; L.push(`🔥 ${A.name}の必殺! ダメージ2倍!`); }
  if (am.t === 'rage' && ca.hp * 2 <= am.hp) { d += 3; L.push('ぶちギレ発動! +3'); }
  if (am.t === 'lucky' && Math.random() < .25) { d *= 2; L.push('ラッキー!! ダメージ2倍'); }
  d = Math.ceil(d * mult);
  if (dm.t === 'tough') d = Math.max(1, d - 2);
  cd.hp = Math.max(0, cd.hp - d);
  L.push(`${am.n}の「${mv[1]}」! ${dm.n}に${d}ダメージ`);
  if (am.t === 'drain') { const h = Math.floor(d / 2); ca.hp = Math.min(am.hp, ca.hp + h); if (h) L.push(`${am.n}は${h}回復`); }
  if (dm.t === 'thorn') { ca.hp = Math.max(0, ca.hp - 2); L.push(`トゲで${am.n}に2ダメージ`); }
}

function resolve(r) {
  const L = [];
  r.ps.forEach(p => { cur(p).last = p.ch.sw == null ? p.ch.mv : null; }); // 連続使用禁止の記録
  r.ps.forEach(p => { if (p.ch.ult) p.ult = false; });
  const hs = r.ps.map(p => p.ch.sw != null ? 'x' : MM[cur(p).id].mv[p.ch.mv][0]);
  r.ps.forEach(p => { if (p.ch.sw != null) { p.act = p.ch.sw; L.push(`${p.name}は${MM[cur(p).id].n}に交代!`); } });
  if (hs[0] === 'x' && hs[1] === 'x') {}
  else if (hs[0] === 'x') atk(r, 1, .5, L);
  else if (hs[1] === 'x') atk(r, 0, .5, L);
  else if (hs[0] === hs[1]) {
    const sp = r.ps.map(p => MM[cur(p).id].s + (MM[cur(p).id].t === 'first' ? 100 : 0));
    if (sp[0] === sp[1]) L.push('あいこ! 素早さも同じでにらみ合い…');
    else { L.push('あいこ! 素早さで先手!'); atk(r, sp[0] > sp[1] ? 0 : 1, 1, L); }
  } else { const w = beat[hs[0]] === hs[1] ? 0 : 1; L.push(`${r.ps[w].name}の勝ち!`); atk(r, w, 1, L); }
  r.ps.forEach(p => { const c = cur(p), m = MM[c.id]; if (c.hp > 0 && m.t === 'heal') c.hp = Math.min(m.hp, c.hp + 2); });
  r.last = {n:++r.tn, hs, lines:L};
  const dead = r.ps.map(p => p.team.filter(c => c.hp <= 0).length >= 2);
  r.ps.forEach(p => p.ch = null);
  if (dead[0] || dead[1]) { r.ph = 'over'; r.win = dead[0] && dead[1] ? 2 : dead[0] ? 1 : 0; r.ps.forEach(p => p.ready = false); }
  else {
    const need = r.ps.map(p => cur(p).hp <= 0);
    r.ph = need.some(x => x) ? 'replace' : 'battle';
    r.ps.forEach((p, i) => p.ready = r.ph === 'replace' && !need[i]);
  }
}

function act0(r, i, a) {
  const p = r.ps[i]; if (!p) return;
  const both = () => r.ps[0] && r.ps[1] && r.ps[0].ready && r.ps[1].ready;
  if (r.ph === 'pick' && a.t === 'pick' && !p.ready) {
    const ids = a.ids;
    if (!Array.isArray(ids) || ids.length !== 3 || new Set(ids).size !== 3 || !ids.every(x => MM[x])) return;
    p.team = ids.map(id => ({id, hp:MM[id].hp})); p.act = 0; p.ready = true;
    if (both()) { r.ph = 'battle'; r.ps.forEach(q => { q.ready = false; q.ult = true; }); }
  } else if (r.ph === 'battle' && a.t === 'move' && !p.ready) {
    const ch = {mv:null, sw:null, ult:false};
    if (a.sw != null) { const c = p.team[a.sw]; if (!c || c.hp <= 0 || a.sw === p.act) return; ch.sw = a.sw; }
    else { if (![0, 1, 2].includes(a.mv) || cur(p).last === a.mv) return; ch.mv = a.mv; ch.ult = !!a.ult && p.ult; }
    p.ch = ch; p.ready = true;
    if (both()) resolve(r);
  } else if (r.ph === 'replace' && a.t === 'rep' && !p.ready && cur(p).hp <= 0) {
    const c = p.team[a.i]; if (!c || c.hp <= 0) return;
    p.act = a.i; p.ready = true;
    if (both()) { r.ph = 'battle'; r.ps.forEach(q => q.ready = false); }
  } else if (r.ph === 'over' && a.t === 'again' && !p.ready) {
    p.ready = true;
    if (both()) { r.ph = 'pick'; r.win = null; r.last = null; r.ps.forEach(q => { q.ready = false; q.team = null; q.ult = true; }); }
  }
}

const TS = +process.env.TSCALE || 1;
const key = r => r.ph + ':' + (r.last ? r.last.n : 0) + ':' + r.win;
function arm(r) {
  clearTimeout(r.timer);
  const sec = {pick:60, battle:30, replace:30}[r.ph];
  if (!sec) { r.dl = null; return; }
  r.dl = Date.now() + sec * 1000 * TS;
  r.timer = setTimeout(() => expire(r), sec * 1000 * TS);
}
function expire(r) {
  const k = key(r);
  for (let i = 0; i < 2; i++) {
    const p = r.ps[i]; if (!p || p.ready || key(r) !== k) continue;
    if (r.ph === 'pick') act(r, i, {t:'pick', ids:MONS.map(m => m.id).sort(() => Math.random() - .5).slice(0, 3)});
    else if (r.ph === 'battle') { const ok = [0, 1, 2].filter(x => x !== cur(p).last); act(r, i, {t:'move', mv:ok[Math.floor(Math.random() * ok.length)]}); }
    else if (r.ph === 'replace' && cur(p).hp <= 0) act(r, i, {t:'rep', i:p.team.findIndex(c => c.hp > 0)});
  }
}
function act(r, i, a) {
  const k = key(r); act0(r, i, a);
  if (key(r) !== k) arm(r);
  bc(r);
}

const mime = {'.html':'text/html;charset=utf-8', '.js':'text/javascript', '.css':'text/css'};
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/ev') {
    const r = getRoom((u.searchParams.get('r') || '0000').slice(0, 8)), id = u.searchParams.get('id'), name = (u.searchParams.get('n') || 'ななし').slice(0, 10);
    res.writeHead(200, {'Content-Type':'text/event-stream', 'Cache-Control':'no-cache', Connection:'keep-alive'});
    let i = r.ps.findIndex(p => p && p.id === id);
    if (i < 0) i = r.ps.findIndex(p => !p);
    if (i >= 0) {
      const p = r.ps[i] || (r.ps[i] = {id, name, team:null, act:0, ult:true, ready:false, ch:null});
      p.res = res; p.name = name; p.id = id;
      if (r.ps[0] && r.ps[1] && r.ph === 'lobby') { r.ph = 'pick'; arm(r); }
    } else r.sp.push({res});
    const ping = setInterval(() => res.write(':\n\n'), 15000);
    req.on('close', () => { clearInterval(ping); if (i >= 0) r.ps[i].res = null; else r.sp = r.sp.filter(s => s.res !== res); bc(r); });
    bc(r);
  } else if (u.pathname === '/act' && req.method === 'POST') {
    let b = ''; req.on('data', d => b += d); req.on('end', () => {
      try { const j = JSON.parse(b), r = rooms[j.r]; if (r) act(r, r.ps.findIndex(p => p && p.id === j.id), j.a); } catch (e) {}
      res.end('ok');
    });
  } else if (u.pathname === '/m') {
    res.writeHead(200, {'Content-Type':'application/json'}); res.end(JSON.stringify({MONS, TR}));
  } else {
    res.writeHead(200, {'Content-Type':mime['.html']}); res.end(fs.readFileSync(path.join(__dirname, 'public', 'index.html')));
  }
}).listen(PORT, '0.0.0.0', () => {
  console.log('\n🎮 じゃんけんモンスターバトル 起動!\n同じWi-Fiのスマホで、次のどれかを開いてください:');
  Object.values(os.networkInterfaces()).flat().filter(n => n.family === 'IPv4' && !n.internal).forEach(n => console.log(`  http://${n.address}:${PORT}`));
  console.log(`  (このPC: http://localhost:${PORT})\n`);
});
