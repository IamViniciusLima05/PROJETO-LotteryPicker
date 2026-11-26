/* LotteryPicker — gera jogos aleatórios (crypto.getRandomValues), salva e confere acertos */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const banco = {
  ler(k, padrao) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? padrao; } catch { return padrao; } },
  salvar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem storage */ } }
};

// regras de cada loteria: total de números no volante, quantos são sorteados, mínimo/máximo por aposta e faixas premiadas
const LOTERIAS = {
  mega: { nome: 'Mega-Sena', total: 60, sorteia: 6, min: 6, max: 15, premia: [4, 5, 6], cor: '#209869', claro: '#e3f4ec', inicio: 1 },
  lotofacil: { nome: 'Lotofácil', total: 25, sorteia: 15, min: 15, max: 20, premia: [11, 12, 13, 14, 15], cor: '#930089', claro: '#f6e3f4', inicio: 1 },
  quina: { nome: 'Quina', total: 80, sorteia: 5, min: 5, max: 15, premia: [2, 3, 4, 5], cor: '#260085', claro: '#e9e4f7', inicio: 1 }
};
let lot = banco.ler('lp_lot', 'mega');
let fixos = new Set(), excluidos = new Set(), gerados = [];
let salvos = banco.ler('lp_salvos', []);

// número aleatório seguro entre 0 e n-1
function aleatorio(n) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; }
const dois = (n) => String(n).padStart(2, '0');

/* ---------- Geração ---------- */
function gerarJogo(cfg, qtd, equilibrar) {
  for (let tentativa = 0; tentativa < 200; tentativa++) {
    const jogo = new Set([...fixos].slice(0, qtd));
    const disponiveis = Array.from({ length: cfg.total }, (_, i) => i + cfg.inicio).filter((n) => !excluidos.has(n) && !jogo.has(n));
    while (jogo.size < qtd && disponiveis.length) jogo.add(disponiveis.splice(aleatorio(disponiveis.length), 1)[0]);
    const lista = [...jogo].sort((a, b) => a - b);
    if (!equilibrar) return lista;
    // aceita só jogos com pares/ímpares perto da metade (muito comum nos sorteios)
    const pares = lista.filter((n) => n % 2 === 0).length;
    if (Math.abs(pares - qtd / 2) <= Math.max(1, Math.round(qtd * 0.15))) return lista;
  }
  return null;
}
$('#gerar').addEventListener('click', () => {
  const cfg = LOTERIAS[lot], qtd = +$('#qtd-nums').value, n = Math.min(50, Math.max(1, +$('#qtd-jogos').value || 1));
  if (cfg.total - excluidos.size < qtd) { toast('Você excluiu números demais para esse jogo'); return; }
  if (fixos.size > qtd) { toast(`Você fixou ${fixos.size} números, mas o jogo tem ${qtd}`); return; }
  gerados = [];
  const vistos = new Set();
  for (let i = 0; i < n * 5 && gerados.length < n; i++) {
    const j = gerarJogo(cfg, qtd, $('#equilibrar').checked);
    if (j && !vistos.has(j.join())) { vistos.add(j.join()); gerados.push(j); }
  }
  desenharGerados(true);
  if (gerados.length < n) toast(`Só deu para gerar ${gerados.length} jogos diferentes com essas escolhas`);
});

/* ---------- Desenho ---------- */
const resultado = () => new Set(($('#resultado').value.match(/\d+/g) || []).map(Number));
function bolas(nums, marcarFixos, sorteio) {
  return `<div class="bolas">${nums.map((n) => `<span class="bola ${sorteio?.has(n) ? 'acerto' : marcarFixos && fixos.has(n) ? 'fixo' : ''}">${dois(n)}</span>`).join('')}</div>`;
}
function desenharGerados(anim) {
  $('#jogos').innerHTML = gerados.map((j, i) => `<li class="jogo ${anim ? 'novo' : ''}" style="animation-delay:${i * 60}ms" data-i="${i}">
    <div class="jogo__topo"><span>Jogo ${i + 1} · ${j.length} números · ${j.filter((n) => n % 2 === 0).length} pares</span>
    <span class="jogo__acoes"><button data-copiar>Copiar</button><button class="salvar" data-salvar>☆ Salvar</button></span></div>${bolas(j, true)}</li>`).join('');
}
function desenharSalvos() {
  const s = resultado(), cfg = LOTERIAS[lot];
  const meus = salvos.filter((x) => x.lot === lot);
  $('#n-salvos').textContent = meus.length;
  $('#salvos').innerHTML = meus.length ? meus.map((x) => {
    const ac = s.size ? x.nums.filter((n) => s.has(n)).length : null;
    const premio = ac !== null && cfg.premia.includes(ac);
    return `<li class="jogo ${premio ? 'premiado' : ''}" data-id="${x.id}"><div class="jogo__topo"><span>${new Date(x.data).toLocaleDateString('pt-BR')}${ac !== null ? ` · <span class="acertos">${ac} ${ac === 1 ? 'acerto' : 'acertos'}${premio ? ' 🏆' : ''}</span>` : ''}</span>
      <span class="jogo__acoes"><button data-copiar>Copiar</button><button data-tirar>✕</button></span></div>${bolas(x.nums, false, s.size ? s : null)}</li>`;
  }).join('') : '<li class="vazio">Salve jogos gerados para conferir depois.</li>';
}
function desenharVolante() {
  const cfg = LOTERIAS[lot];
  $('#volante').innerHTML = Array.from({ length: cfg.total }, (_, i) => i + cfg.inicio).map((n) => `<button data-n="${n}" class="${fixos.has(n) ? 'fixo' : excluidos.has(n) ? 'excluido' : ''}" aria-label="${n}${fixos.has(n) ? ' fixado' : excluidos.has(n) ? ' excluído' : ''}">${dois(n)}</button>`).join('');
}
function trocarLoteria(id) {
  lot = id; banco.salvar('lp_lot', lot); fixos.clear(); excluidos.clear(); gerados = [];
  const cfg = LOTERIAS[lot];
  document.documentElement.style.setProperty('--cor', cfg.cor); document.documentElement.style.setProperty('--cor-claro', cfg.claro);
  $$('[data-lot]').forEach((b) => b.setAttribute('aria-selected', b.dataset.lot === lot));
  $('#qtd-nums').innerHTML = Array.from({ length: cfg.max - cfg.min + 1 }, (_, i) => cfg.min + i).map((n) => `<option value="${n}">${n} números${n === cfg.min ? ' (aposta simples)' : ''}</option>`).join('');
  $('#resultado').placeholder = `Ex.: ${Array.from({ length: cfg.sorteia }, (_, i) => dois(Math.round(((i + 1) * cfg.total) / (cfg.sorteia + 1)))).join(' ')}`;
  $('#resultado').value = '';
  desenharVolante(); desenharGerados(); desenharSalvos();
  document.title = `LotteryPicker | ${cfg.nome}`;
}
$('#loterias').innerHTML = Object.entries(LOTERIAS).map(([id, l]) => `<button role="tab" data-lot="${id}">${l.nome}</button>`).join('');
$('#loterias').addEventListener('click', (e) => { const b = e.target.closest('[data-lot]'); if (b) trocarLoteria(b.dataset.lot); });

/* ---------- Ações ---------- */
$('#volante').addEventListener('click', (e) => {
  const b = e.target.closest('[data-n]'); if (!b) return;
  const n = +b.dataset.n;
  if (fixos.has(n)) { fixos.delete(n); excluidos.add(n); }
  else if (excluidos.has(n)) excluidos.delete(n);
  else { if (fixos.size >= +$('#qtd-nums').value) { toast('Já fixou o máximo para esse jogo'); return; } fixos.add(n); }
  desenharVolante();
});
$('#limpar-volante').addEventListener('click', () => { fixos.clear(); excluidos.clear(); desenharVolante(); });
async function copiar(nums) { try { await navigator.clipboard.writeText(`${LOTERIAS[lot].nome}: ${nums.map(dois).join(' - ')}`); toast('Jogo copiado'); } catch { toast('Não foi possível copiar'); } }
$('#jogos').addEventListener('click', (e) => {
  const li = e.target.closest('.jogo'); if (!li) return;
  const j = gerados[+li.dataset.i];
  if (e.target.closest('[data-copiar]')) copiar(j);
  if (e.target.closest('[data-salvar]')) {
    if (salvos.some((x) => x.lot === lot && x.nums.join() === j.join())) { toast('Esse jogo já está salvo'); return; }
    salvos.unshift({ id: Date.now() + Math.random(), lot, nums: j, data: Date.now() }); banco.salvar('lp_salvos', salvos);
    e.target.textContent = '★ Salvo'; desenharSalvos();
  }
});
$('#salvos').addEventListener('click', (e) => {
  const li = e.target.closest('.jogo'); if (!li) return;
  const x = salvos.find((s) => String(s.id) === li.dataset.id);
  if (e.target.closest('[data-copiar]')) copiar(x.nums);
  if (e.target.closest('[data-tirar]')) { salvos = salvos.filter((s) => s !== x); banco.salvar('lp_salvos', salvos); desenharSalvos(); }
});
$('#resultado').addEventListener('input', desenharSalvos);
$('#limpar-salvos').addEventListener('click', (e) => {
  if (e.target.textContent !== 'Confirmar?') { e.target.textContent = 'Confirmar?'; setTimeout(() => { e.target.textContent = 'Apagar todos'; }, 3000); return; }
  salvos = salvos.filter((s) => s.lot !== lot); banco.salvar('lp_salvos', salvos); e.target.textContent = 'Apagar todos'; desenharSalvos();
});
$('#qtd-nums').addEventListener('change', () => { gerados = []; desenharGerados(); });

let tt;
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 2200); }

trocarLoteria(LOTERIAS[lot] ? lot : 'mega');
$('#gerar').click();
