/* Estudo Bíblico — app de página única, sem dependências além do Leaflet (mapa). */
'use strict';

// ---------- utilidades ----------
const tela = document.getElementById('conteudo');
const cache = new Map();
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icone = (d) => `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONES = {
  voltar: '<path d="M15 5l-7 7 7 7"/>',
  avancar: '<path d="M9 5l7 7-7 7"/>',
  camadas: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  mapa: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  tempo: '<path d="M3 12h18"/><circle cx="7" cy="12" r="2"/><circle cx="14" cy="12" r="2"/><path d="M14 6v4M7 14v4"/>',
  coracao: '<path d="M12 21s-7-4.5-7-11a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 6.5-7 11-7 11z"/>',
  lapis: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  livro: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  credo: '<path d="M7 3h10v18l-5-3-5 3z"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',
  baixo: '<path d="M6 9l6 6 6-6"/>',
};

async function carregar(url) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return r.json();
    }).catch((e) => { cache.delete(url); throw e; }));
  }
  return cache.get(url);
}
const carregarOuNulo = (url) => carregar(url).catch(() => null);

function hojeISO(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ---------- estado salvo no aparelho ----------
const CHAVE = 'estudobiblico:v1';
const PADRAO = { ultimo: { livro: 'John', cap: 1 }, modo: 'texto', dias: [], lidos: {}, notas: {}, marcas: {} };
let estado;
try { estado = { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch { estado = { ...PADRAO }; }
function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch { /* armazenamento indisponível */ } }
function registrarDia() {
  const h = hojeISO();
  if (!estado.dias.includes(h)) { estado.dias.push(h); salvar(); }
}
function sequencia() {
  const dias = new Set(estado.dias);
  const d = new Date();
  if (!dias.has(hojeISO(d))) d.setDate(d.getDate() - 1); // hoje ainda não conta, mas não quebra a sequência
  let n = 0;
  while (dias.has(hojeISO(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ---------- livros e referências ----------
let LIVROS = [];
const livro = (id) => LIVROS.find((l) => l.id === id);
function refTexto(livroId, cap, v) {
  const l = livro(livroId);
  return `${l ? l.abrev : livroId} ${cap}${v ? ':' + v : ''}`;
}
function parseRef(ref) {
  const [l, c, v] = ref.split('.');
  return { livro: l, cap: Number(c), v: Number(v) };
}
async function textoVerso(livroId, cap, v) {
  const b = await carregarOuNulo(`data/biblia/${livroId}.json`);
  return b?.[cap - 1]?.[v - 1] ?? '';
}

const MORF = {
  N: 'substantivo', V: 'verbo', A: 'adjetivo', T: 'artigo', PREP: 'preposição', CONJ: 'conjunção',
  ADV: 'advérbio', P: 'pronome pessoal', R: 'pronome relativo', D: 'pronome demonstrativo',
  I: 'pronome interrogativo', X: 'pronome indefinido', F: 'pronome reflexivo', S: 'pronome possessivo',
  C: 'pronome recíproco', K: 'pronome correlativo', PRT: 'partícula', INJ: 'interjeição', COND: 'conjunção condicional',
};
const TEMPO = { P: 'presente', I: 'imperfeito', F: 'futuro', A: 'aoristo', R: 'perfeito', L: 'mais-que-perfeito' };
const VOZ = { A: 'ativa', M: 'média', P: 'passiva', D: 'média', O: 'passiva', N: 'média/passiva', E: 'média/passiva' };
const MODO = { I: 'indicativo', S: 'subjuntivo', O: 'optativo', M: 'imperativo', N: 'infinitivo', P: 'particípio' };
function descreverMorf(m) {
  if (!m) return '';
  const [cls, info] = m.split('-');
  let txt = MORF[cls] || cls;
  if (cls === 'V' && info) {
    const t = info.match(/^2?([PIFARL])([AMPDONE])([ISOMNP])/);
    if (t) txt += ` · ${TEMPO[t[1]]} ${VOZ[t[2]]} ${MODO[t[3]]}`;
  }
  return txt;
}

const HEB_CLASSE = { N: 'substantivo', V: 'verbo', A: 'adjetivo', R: 'preposição', C: 'conjunção', D: 'advérbio', P: 'pronome', S: 'sufixo', T: 'partícula' };
const HEB_SUB = { Nc: 'substantivo', Np: 'nome próprio', Ng: 'gentílico', Td: 'artigo', To: 'marca de objeto direto', Ti: 'partícula interrogativa', Tn: 'negação', Ta: 'advérbio', Tj: 'interjeição', Pp: 'pronome pessoal', Pd: 'pronome demonstrativo', Pi: 'pronome interrogativo', Pr: 'pronome relativo', Ac: 'numeral', Ao: 'ordinal' };
const HEB_TRONCO = { q: 'Qal', N: 'Nifal', p: 'Piel', P: 'Pual', h: 'Hifil', H: 'Hofal', t: 'Hitpael', o: 'Polel', O: 'Polal', r: 'Hitpolel', Q: 'Qal passivo', l: 'Pilpel', v: 'Hishtafel' };
const HEB_CONJ = { p: 'perfeito', q: 'perfeito consecutivo', i: 'imperfeito', w: 'imperfeito consecutivo (wayyiqtol)', h: 'coortativo', j: 'jussivo', v: 'imperativo', r: 'particípio ativo', s: 'particípio passivo', a: 'infinitivo absoluto', c: 'infinitivo construto' };
function descreverMorfHeb(m) {
  if (!m) return '';
  const lingua = m[0] === 'A' ? 'aramaico · ' : '';
  const segs = m.slice(1).split('/');
  const principal = segs.find((x) => /^[VNA]/.test(x)) || segs[segs.length - 1];
  if (principal[0] === 'V') {
    return `${lingua}verbo · ${HEB_TRONCO[principal[1]] || principal[1]} · ${HEB_CONJ[principal[2]] || ''}`.trim();
  }
  return lingua + (HEB_SUB[principal.slice(0, 2)] || HEB_CLASSE[principal[0]] || principal);
}

// ---------- roteador ----------
let mapaLeaflet = null;
const rotas = {
  '': telaHoje,
  biblia: telaBiblia,
  livros: telaLivros,
  v: telaCamadas,
  estudar: telaEstudar,
  doutrina: telaDoutrina,
  credo: telaCredo,
  mapa: telaMapa,
  eu: telaEu,
};
const ABA_DA_ROTA = { '': 'hoje', biblia: 'biblia', livros: 'biblia', v: 'biblia', estudar: 'estudar', doutrina: 'estudar', credo: 'estudar', mapa: 'mapa', eu: 'eu' };

async function render() {
  const partes = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const nome = partes[0] in rotas ? partes[0] : '';
  document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('ativo', a.dataset.aba === ABA_DA_ROTA[nome]));
  if (mapaLeaflet) { mapaLeaflet.remove(); mapaLeaflet = null; }
  document.body.classList.toggle('tela-larga', nome === '');
  tela.innerHTML = '<div class="carregando">CARREGANDO…</div>';
  try {
    await rotas[nome](...partes.slice(1));
  } catch (e) {
    console.error(e);
    mostrarErro('Esta tela não carregou. Se você está sem internet, abra uma tela que já visitou ou tente de novo quando a conexão voltar.');
  }
  tela.scrollTop = 0;
}

function mostrarErro(msg, acao = render) {
  tela.innerHTML = `<div class="corpo"><div class="erro" role="alert"><p class="texto">${esc(msg)}</p><button class="btn forte" id="tentar">Tentar de novo</button></div></div>`;
  document.getElementById('tentar').onclick = () => acao();
}

// ---------- HOJE ----------
let acabouDeConcluir = false;
function proximoNaoLido(l) {
  const lidos = new Set(estado.lidos[l.id] || []);
  for (let c = 1; c <= l.caps; c++) if (!lidos.has(c)) return c;
  return null;
}

async function telaHoje() {
  const devs = await carregar('data/conteudo/devocionais.json');
  const inicioAno = new Date(new Date().getFullYear(), 0, 0);
  const diaAno = Math.floor((Date.now() - inicioAno) / 864e5);
  const dev = devs[diaAno % devs.length];
  const devAmanha = devs[(diaAno + 1) % devs.length];
  const r = parseRef(dev.ref);
  const rA = parseRef(devAmanha.ref);
  const texto = await textoVerso(r.livro, r.cap, r.v);
  const hora = new Date().getHours();
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const data = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const feitoHoje = estado.dias.includes(hojeISO());
  const seq = sequencia();
  const temHistorico = estado.dias.length || Object.values(estado.lidos).some((a) => a.length);

  // Plano de leitura: escolhido pela pessoa e fixo. Quem já usava o app herda o último livro lido.
  if (!estado.plano && temHistorico) {
    const maisLido = Object.entries(estado.lidos).sort((x, y) => y[1].length - x[1].length)[0];
    estado.plano = maisLido && maisLido[1].length ? maisLido[0] : estado.ultimo.livro;
    salvar();
  }
  const l = estado.plano && livro(estado.plano);

  let plano;
  if (!l) {
    plano = `
    <section class="card plano">
      <h2 class="titulo">Comece pelo Evangelho de João</h2>
      <p class="texto suave">21 capítulos, um por dia. Em três semanas você conhece Jesus pelos olhos do discípulo amado.</p>
      <button class="btn forte" id="comecar-plano">Começar a leitura</button>
    </section>`;
  } else {
    const lidos = (estado.lidos[l.id] || []).length;
    const prox = proximoNaoLido(l);
    const circ = 2 * Math.PI * 48;
    const arco = lidos > 0
      ? `<circle cx="60" cy="60" r="48" fill="none" stroke="#4FE3FF" stroke-width="6" stroke-linecap="round" stroke-dasharray="${Math.max((circ * lidos) / l.caps, 6)} ${circ}" transform="rotate(-90 60 60)"/>`
      : '';
    plano = `
    <section class="card plano linha-plano">
      <div class="anel" role="img" aria-label="${lidos} de ${l.caps} capítulos de ${esc(l.nome)} lidos">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="57" fill="none" stroke="#1C3442" stroke-dasharray="2 5"/>
          <circle cx="60" cy="60" r="48" fill="none" stroke="#12232E" stroke-width="6"/>
          ${arco}
        </svg>
        <div class="anel-centro" aria-hidden="true"><span class="anel-num">${lidos}<small>/${l.caps}</small></span><span class="anel-rotulo">capítulos</span></div>
      </div>
      <div class="plano-info">
        <h2 class="titulo">${esc(l.nome)}</h2>
        <span class="suave" style="font-size:13px">${seq ? `${seq} ${seq === 1 ? 'dia seguido' : 'dias seguidos'} com a Palavra` : 'Leia hoje para começar uma sequência'}</span>
        ${prox
          ? `<a class="btn" href="#/biblia/${l.id}/${prox}">Ler capítulo ${prox}</a>`
          : `<span class="texto" style="color:var(--ciano)">Plano concluído</span>`}
        <a class="link-sutil" href="#/livros/${l.id}">${prox ? 'Trocar plano' : 'Escolher o próximo livro'}</a>
      </div>
    </section>`;
  }

  const primeiraCamada = !estado.usouCamadas;
  const fechamento = feitoHoje ? `
      <div class="dia-completo${acabouDeConcluir ? ' animar' : ''}" role="status">
        <svg class="icone dc-icone" viewBox="0 0 24 24" aria-hidden="true">${ICONES.check}</svg>
        <div>
          <strong>Dia completo</strong>
          <span>${seq} ${seq === 1 ? 'dia seguido' : 'dias seguidos'} com a Palavra</span>
        </div>
      </div>
      <p class="texto suave">Até amanhã. O próximo devocional é “${esc(devAmanha.titulo)}”, em ${esc(refTexto(rA.livro, rA.cap, rA.v))}.</p>
      <button class="link-sutil" id="desfazer-dev">Desfazer</button>`
    : `<button class="btn forte" id="concluir-dev">Concluir devocional de hoje</button>`;
  acabouDeConcluir = false;

  const notas = Object.entries(estado.notas).slice(-3).reverse();
  const blocoNotas = notas.length ? `
    <section class="card notas-recentes">
      <h2 class="titulo" style="font-size:16px">Suas anotações recentes</h2>
      <div class="lista-link">${notas.map(([ref, t]) => { const p = parseRef(ref); return `<a href="#/v/${p.livro}/${p.cap}/${p.v}/notas"><span><span class="ref-link">${esc(refTexto(p.livro, p.cap, p.v))}</span><small>${esc(t.length > 90 ? t.slice(0, 90) + '…' : t)}</small></span>${icone(ICONES.avancar)}</a>`; }).join('')}</div>
    </section>` : '';

  tela.innerHTML = `
  <div class="corpo hoje">
    <div class="hoje-topo">
      <div class="data">${esc(data)}</div>
      <h1 class="titulo">${saudacao}</h1>
    </div>

    <section class="card hud hoje-dev" aria-labelledby="dev-titulo">
      <div class="linha"><span class="rotulo ambar">Devocional de hoje · 5 min</span><span class="rotulo mudo">${esc(refTexto(r.livro, r.cap, r.v))}</span></div>
      <p class="versiculo-destaque escritura">“${esc(texto)}”</p>
      <div class="botoes">
        <a class="btn" href="#/biblia/${r.livro}/${r.cap}/${r.v}">Ler ${esc(refTexto(r.livro, r.cap))}</a>
        <a class="btn" href="#/v/${r.livro}/${r.cap}/${r.v}/original">Cavar mais fundo</a>
      </div>
      ${primeiraCamada ? '<p class="dica">“Cavar mais fundo” abre o hebraico ou grego do versículo, a origem de cada palavra, o contexto, os lugares e a doutrina.</p>' : ''}
      <div class="divisor"></div>
      <h2 class="titulo" id="dev-titulo">${esc(dev.titulo)}</h2>
      <p class="texto">${esc(dev.reflexao)}</p>
      <details class="mais">
        <summary>Pergunta e oração ${icone(ICONES.baixo)}</summary>
        <p class="texto suave"><b>Para pensar:</b> ${esc(dev.pergunta)}</p>
        <p class="texto suave"><b>Oração:</b> ${esc(dev.oracao)}</p>
      </details>
      ${fechamento}
    </section>

    <div class="hoje-plano">${plano}</div>

    <div class="hoje-notas">${blocoNotas}</div>
  </div>`;

  document.getElementById('comecar-plano')?.addEventListener('click', () => {
    estado.plano = 'John'; salvar(); location.hash = '#/biblia/John/1';
  });
  document.getElementById('concluir-dev')?.addEventListener('click', () => { registrarDia(); acabouDeConcluir = true; telaHoje(); });
  document.getElementById('desfazer-dev')?.addEventListener('click', () => {
    estado.dias = estado.dias.filter((d) => d !== hojeISO()); salvar(); telaHoje();
  });
}

// ---------- BÍBLIA (leitor) ----------
let versoSelecionado = null;
async function telaBiblia(livroId, capS, vS) {
  livroId = livroId && livro(livroId) ? livroId : estado.ultimo.livro;
  const l = livro(livroId);
  const cap = Math.min(Math.max(Number(capS) || (livroId === estado.ultimo.livro ? estado.ultimo.cap : 1), 1), l.caps);
  if (vS) versoSelecionado = Number(vS);
  else if (estado.ultimo.livro !== livroId || estado.ultimo.cap !== cap) versoSelecionado = null;
  estado.ultimo = { livro: livroId, cap };
  salvar();

  const biblia = await carregar(`data/biblia/${livroId}.json`);
  const versos = biblia[cap - 1] || [];
  const interlinear = estado.modo === 'interlinear';
  const heb = l.lingua === 'hebraico';
  const original = interlinear ? await carregarOuNulo(`data/original/${livroId}.json`) : null;
  const lido = (estado.lidos[livroId] || []).includes(cap);
  const prev = cap > 1 ? `#/biblia/${livroId}/${cap - 1}` : null;
  const prox = cap < l.caps ? `#/biblia/${livroId}/${cap + 1}` : null;

  const htmlVersos = versos.map((txt, i) => {
    const n = i + 1;
    const ref = `${livroId}.${cap}.${n}`;
    const marca = estado.marcas[ref];
    const sel = n === versoSelecionado;
    const palavras = interlinear && original?.[`${cap}:${n}`];
    return `<div class="verso${sel ? ' selecionado' : ''}${marca ? ' marca-' + marca : ''}" data-v="${n}" id="v${n}" tabindex="0" role="button" aria-pressed="${sel}">
      <span class="num">${n}</span>${esc(txt)}${estado.notas[ref] ? '<span class="tem-nota" title="Tem anotação"></span>' : ''}
      ${palavras ? `<div class="interlinear${heb ? ' heb' : ''}" ${heb ? 'dir="rtl"' : ''}>${palavras.map((p) => `<span class="palavra-int"><span class="gr" lang="${heb ? 'he' : 'grc'}">${esc(p[0])}</span><span class="tr" dir="ltr">${esc(p[1])}</span><span class="gl" dir="ltr">${glosa(p)}</span></span>`).join('')}</div>` : ''}
      ${sel ? acoesVerso(livroId, cap, n) : ''}
    </div>`;
  }).join('');

  tela.innerHTML = `
  <header class="cabeca">
    <div class="linha">
      ${prev ? `<a class="btn-icone" href="${prev}" aria-label="Capítulo anterior">${icone(ICONES.voltar)}</a>` : '<span style="width:44px"></span>'}
      <a class="cabeca-centro" href="#/livros/${livroId}" style="color:inherit">
        <span class="rotulo mudo">${l.t === 'NT' ? 'Novo Testamento' : 'Antigo Testamento'} ▾</span>
        <h1 class="titulo" style="font-size:24px;letter-spacing:1px">${esc(l.nome.toUpperCase())} ${cap}</h1>
      </a>
      ${prox ? `<a class="btn-icone" href="${prox}" aria-label="Próximo capítulo">${icone(ICONES.avancar)}</a>` : '<span style="width:44px"></span>'}
    </div>
    <div class="linha">
      <div class="alternador" role="group" aria-label="Modo de leitura">
        <button data-modo="texto" aria-pressed="${!interlinear}">TEXTO</button>
        <button data-modo="interlinear" aria-pressed="${interlinear}">INTERLINEAR ${heb ? 'HEBRAICO' : 'GREGO'}</button>
      </div>
      <span class="chip" style="cursor:default">BLIVRE</span>
    </div>
  </header>
  <div class="versos">${htmlVersos}</div>
  <div class="fim-cap botoes">
    <button class="btn${lido ? '' : ' forte'}" id="marcar-lido" aria-pressed="${lido}">${lido ? `${icone(ICONES.check)} Capítulo lido` : 'Marcar capítulo como lido'}</button>
    ${prox ? `<a class="btn" href="${prox}">Próximo →</a>` : ''}
  </div>
  <p class="credito">Bíblia Livre (BLIVRE) © 2018 Diego Santos, Mario Sérgio e Marco Teles — CC BY 4.0 BR.${interlinear ? ` ${heb ? 'Hebraico' : 'Grego'}: STEPBible.org (Tyndale House), CC BY 4.0.` : ''}</p>`;

  tela.querySelectorAll('[data-modo]').forEach((b) => b.onclick = () => { estado.modo = b.dataset.modo; salvar(); render(); });
  tela.querySelectorAll('.verso').forEach((el) => {
    const alternar = (ev) => {
      if (ev.target.closest('a, button')) return;
      const n = Number(el.dataset.v);
      versoSelecionado = versoSelecionado === n ? null : n;
      telaBiblia(livroId, String(cap)).then(() => document.getElementById('v' + n)?.scrollIntoView({ block: 'nearest' }));
    };
    el.onclick = alternar;
    el.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alternar(ev); } };
  });
  tela.querySelectorAll('[data-marca]').forEach((b) => b.onclick = () => {
    const ref = b.dataset.ref;
    if (estado.marcas[ref] === b.dataset.marca) delete estado.marcas[ref]; else estado.marcas[ref] = b.dataset.marca;
    salvar(); telaBiblia(livroId, String(cap));
  });
  document.getElementById('marcar-lido').onclick = () => {
    const lista = new Set(estado.lidos[livroId] || []);
    if (lista.has(cap)) lista.delete(cap); else { lista.add(cap); registrarDia(); }
    estado.lidos[livroId] = [...lista].sort((a, b) => a - b);
    salvar(); telaBiblia(livroId, String(cap));
  };
  if (versoSelecionado && vS) document.getElementById('v' + versoSelecionado)?.scrollIntoView({ block: 'center' });
}

function acoesVerso(livroId, cap, n) {
  const base = `#/v/${livroId}/${cap}/${n}`;
  const ref = `${livroId}.${cap}.${n}`;
  return `<div class="acoes chips">
    <a class="chip ativo" href="${base}/original">Original</a>
    <a class="chip" href="${base}/contexto">Contexto</a>
    <a class="chip" href="${base}/lugares">Lugar</a>
    <a class="chip ambar" href="${base}/doutrina">Doutrina</a>
    <a class="chip" href="${base}/notas" aria-label="Anotar">${icone(ICONES.lapis).replace('class="icone"', 'class="icone" style="width:14px;height:14px"')} Nota</a>
    <button class="chip" data-marca="ambar" data-ref="${ref}" aria-label="Marcar em âmbar"><span class="amostra" style="background:var(--ambar)"></span></button>
    <button class="chip" data-marca="ciano" data-ref="${ref}" aria-label="Marcar em ciano"><span class="amostra" style="background:var(--ciano)"></span></button>
    <button class="chip" data-marca="verde" data-ref="${ref}" aria-label="Marcar em verde"><span class="amostra" style="background:#6EE7A8"></span></button>
  </div>`;
}

// ---------- seletor de livros ----------
async function telaLivros(livroId) {
  const atual = livroId && livro(livroId) ? livroId : estado.ultimo.livro;
  const bloco = (t, titulo) => `
    <span class="rotulo">${titulo}</span>
    <div class="lista-livros">${LIVROS.filter((l) => l.t === t).map((l) => `<button data-livro="${l.id}" class="${l.id === atual ? 'ativo' : ''}">${esc(l.nome)}</button>`).join('')}</div>`;
  const l = livro(atual);
  const lidos = new Set(estado.lidos[atual] || []);
  tela.innerHTML = `
  <div class="corpo">
    <div class="linha"><h1 class="titulo">Escolha o livro</h1><a class="btn-icone" href="#/biblia" aria-label="Voltar">${icone(ICONES.voltar)}</a></div>
    <section class="card hud">
      <span class="rotulo">${esc(l.nome)} · capítulos</span>
      ${estado.plano === atual
        ? '<span class="suave" style="font-size:13px">Este é o seu plano de leitura.</span>'
        : `<button class="btn" id="usar-plano">Usar ${esc(l.nome)} como plano de leitura</button>`}
      <div class="lista-caps">${Array.from({ length: l.caps }, (_, i) => `<a href="#/biblia/${atual}/${i + 1}" class="${lidos.has(i + 1) ? 'lido' : ''}">${i + 1}</a>`).join('')}</div>
    </section>
    ${bloco('OT', 'Antigo Testamento')}
    ${bloco('NT', 'Novo Testamento')}
  </div>`;
  tela.querySelectorAll('[data-livro]').forEach((b) => b.onclick = () => { location.hash = `#/livros/${b.dataset.livro}`; });
  document.getElementById('usar-plano')?.addEventListener('click', () => { estado.plano = atual; salvar(); location.hash = '#/'; });
}

// ---------- CAMADAS de um versículo ----------
let palavraSelecionada = {};
async function telaCamadas(livroId, capS, vS, aba = 'original') {
  const l = livro(livroId);
  if (!l) { location.hash = '#/biblia'; return; }
  const cap = Number(capS), v = Number(vS);
  const ref = `${livroId}.${cap}.${v}`;
  if (!estado.usouCamadas) { estado.usouCamadas = true; salvar(); }
  const texto = await textoVerso(livroId, cap, v);
  const abas = [['original', 'Original'], ['contexto', 'Contexto'], ['lugares', 'Lugares'], ['doutrina', 'Doutrina'], ['notas', 'Notas']];
  const conteudo = {
    original: camadaOriginal, contexto: camadaContexto, lugares: camadaLugares, doutrina: camadaDoutrina, notas: camadaNotas,
  }[aba] || camadaOriginal;

  tela.innerHTML = `
  <header class="cabeca">
    <div class="linha" style="justify-content:flex-start">
      <a class="btn-icone" href="#/biblia/${livroId}/${cap}/${v}" aria-label="Voltar ao texto">${icone(ICONES.voltar)}</a>
      <div style="min-width:0">
        <span class="rotulo">Análise · ${esc(refTexto(livroId, cap, v))}</span>
        <p class="texto escritura" style="margin-top:4px">${esc(texto)}</p>
      </div>
    </div>
    <nav class="abas" aria-label="Camadas">${abas.map(([id, nome]) => `<a href="#/v/${livroId}/${cap}/${v}/${id}" class="${id === aba ? 'ativo' : ''}" ${id === aba ? 'aria-current="page"' : ''}>${nome}</a>`).join('')}</nav>
  </header>
  <div class="corpo" id="camada"></div>`;
  await conteudo(document.getElementById('camada'), { l, livroId, cap, v, ref });
}

const glosa = (p) => p[5] ? esc(p[5]) : `<i title="sem tradução em português ainda">${esc(p[4])}</i>`;
const chaveLexico = (s) => `data/lexico/${s[0].toLowerCase()}${Math.floor(Number(s.slice(1)) / 500)}.json`;
async function verbete(s) {
  if (!s) return null;
  return (await carregarOuNulo(chaveLexico(s)))?.[s] || null;
}

async function camadaOriginal(alvo, { l, livroId, cap, v, ref }) {
  const heb = l.lingua === 'hebraico';
  const original = await carregar(`data/original/${livroId}.json`);
  const palavras = original[`${cap}:${v}`] || [];
  if (!palavras.length) { alvo.innerHTML = '<div class="vazio">Sem dados do texto original para este versículo.</div>'; return; }
  let idx = palavraSelecionada[ref];
  if (idx == null) {
    idx = palavras.findIndex((p) => (heb ? /\b(V|Nc|A)/.test(p[3]) : /^(N|V|A)-/.test(p[3])));
    if (idx < 0) idx = 0;
  }
  const p = palavras[idx];
  const lex = await verbete(p[2]);
  const ocorrencias = Object.entries(original).filter(([, ps]) => ps.some((x) => x[2] === p[2])).map(([c]) => c);
  const lang = heb ? 'he' : 'grc';

  alvo.innerHTML = `
    <section>
      <span class="rotulo mudo">Toque numa palavra · ${heb ? 'hebraico, lê-se da direita para a esquerda' : 'grego'}</span>
      <div class="palavras${heb ? ' heb' : ''}" ${heb ? 'dir="rtl"' : ''} style="margin-top:10px">${palavras.map((w, i) => `<button class="palavra${i === idx ? ' ativo' : ''}" data-i="${i}" aria-pressed="${i === idx}"><span class="gr" lang="${lang}">${esc(w[0])}</span><span class="tr" dir="ltr">${esc(w[1])}</span><span class="gl" dir="ltr">${glosa(w)}</span></button>`).join('')}</div>
    </section>
    <section class="card hud">
      <div class="lema">
        <div class="lema-circulo${heb ? ' heb' : ''}" lang="${lang}" style="${(lex?.l || p[0]).length > 6 ? 'font-size:18px' : ''}">${esc(lex?.l || p[0])}</div>
        <div style="display:flex;flex-direction:column;gap:4px;min-width:0">
          <span class="titulo" style="font-size:24px">${esc(lex?.t || p[1])}</span>
          <span class="rotulo ambar">Strong ${esc(p[2])}</span>
          <span class="mudo" style="font-size:13px">${esc(heb ? descreverMorfHeb(p[3]) : descreverMorf(p[3]))}</span>
        </div>
      </div>
      <div>
        <span class="rotulo mudo">Significado</span>
        <p class="titulo" style="font-size:20px;margin-top:4px;color:var(--ciano)">${esc(lex?.p || p[5] || lex?.g || p[4])}</p>
        <p class="mudo" style="font-size:12px;margin:4px 0 0">Neste versículo (tradução em inglês do STEPBible): ${esc(p[4])}</p>
      </div>
      <div class="grade-2">
        <div class="dado"><b>${lex?.n ?? '—'}×</b><span>no ${heb ? 'Antigo' : 'Novo'} Testamento</span></div>
        <div class="dado"><b>${ocorrencias.length}</b><span>versículos em ${esc(l.nome)}</span></div>
      </div>
    </section>
    <section class="card ambar" id="etimologia"><span class="rotulo ambar">Etimologia</span><div class="carregando" style="padding:12px">CARREGANDO…</div></section>
    ${lex?.d ? `<section class="card"><span class="rotulo mudo">Léxico (${heb ? 'BDB resumido' : 'Abbott-Smith'}, em inglês)</span><p class="definicao">${esc(lex.d)}</p></section>` : ''}
    <section class="card">
      <span class="rotulo">Onde mais aparece em ${esc(l.nome)}</span>
      <div class="chips">${ocorrencias.slice(0, 40).map((c) => { const [cc, vv] = c.split(':'); return `<a class="chip" href="#/v/${livroId}/${cc}/${vv}/original">${cc}:${vv}</a>`; }).join('')}${ocorrencias.length > 40 ? `<span class="mudo" style="font-size:12px;align-self:center">+${ocorrencias.length - 40}</span>` : ''}</div>
    </section>
    <p class="credito" style="padding:0">${heb ? 'Hebraico (Texto Massorético de Leningrado)' : 'Grego (Textus Receptus)'}, morfologia e léxico: STEPBible.org / Tyndale House, CC BY 4.0. Etimologia: Strong's, via OpenScriptures. Glosas em português: este projeto.</p>`;
  alvo.querySelectorAll('.palavra').forEach((b) => b.onclick = () => { palavraSelecionada[ref] = Number(b.dataset.i); camadaOriginal(alvo, { l, livroId, cap, v, ref }); });
  document.getElementById('etimologia').innerHTML = `<span class="rotulo ambar">Etimologia</span>${await htmlEtimologia(p[2], lex)}`;
}

// Segue a cadeia de raízes (até 4 níveis) e mostra de onde a palavra vem.
async function htmlEtimologia(strong, lex) {
  if (!lex) return '<p class="texto mudo">Sem dados de etimologia para esta palavra.</p>';
  const nivel = async (s, v, prof, visitados) => {
    visitados.add(s);
    const raizes = (v.r || []).filter((r) => !visitados.has(r));
    const filhos = prof < 4 ? await Promise.all(raizes.map(async (r) => [r, await verbete(r)])) : [];
    const heb = s[0] === 'H';
    let html = `<li><div class="etim-item">
      <span class="etim-lema" lang="${heb ? 'he' : 'grc'}">${esc(v.l)}</span>
      <span><b>${esc(v.t)}</b> · <span class="suave">${esc(v.p || v.g || '')}</span> <span class="ref-link mudo">${s}</span></span>
      ${v.e ? `<small class="etim-tipo">${esc(v.e)}</small>` : ''}
    </div>`;
    const validos = filhos.filter(([, fv]) => fv);
    if (validos.length) {
      const partes = [];
      for (const [r, fv] of validos) partes.push(await nivel(r, fv, prof + 1, visitados));
      html += `<ul class="etim-raizes">${partes.join('')}</ul>`;
    }
    return html + '</li>';
  };
  const arvore = await nivel(strong, lex, 0, new Set());
  return `<ul class="etim">${arvore}</ul>
    ${lex.o ? `<p class="mudo" style="font-size:12px;margin:0">Strong (inglês): ${esc(lex.o)}</p>` : ''}`;
}

async function camadaContexto(alvo, { l, livroId, cap }) {
  const ctx = (await carregar('data/conteudo/contexto.json'))[livroId];
  if (!ctx) {
    alvo.innerHTML = `<div class="vazio">O contexto de ${esc(l.nome)} ainda não foi escrito. Por enquanto há contexto completo para o Evangelho de João.</div>`;
    return;
  }
  const notaCap = ctx.capitulos?.[cap];
  alvo.innerHTML = `
    ${notaCap ? `<section class="card hud"><span class="rotulo">Por trás do capítulo ${cap}</span><p class="texto">${esc(notaCap)}</p></section>` : ''}
    <section class="card">
      <span class="rotulo">Ficha do livro · ${esc(l.nome)}</span>
      <div class="lista-link">
        <div class="item"><span><span class="rotulo mudo">Autor</span><small>${esc(ctx.autor)}</small></span></div>
        <div class="item"><span><span class="rotulo mudo">Data</span><small>${esc(ctx.data)}</small></span></div>
        <div class="item"><span><span class="rotulo mudo">Onde</span><small>${esc(ctx.local)}</small></span></div>
        <div class="item"><span><span class="rotulo mudo">Para quem</span><small>${esc(ctx.destinatarios)}</small></span></div>
        <div class="item" style="border:0"><span><span class="rotulo mudo">Propósito</span><small>${esc(ctx.proposito)}</small></span></div>
      </div>
    </section>
    <section class="card">
      <span class="rotulo">Estrutura</span>
      <ol class="texto" style="padding-left:20px;margin:0">${ctx.estrutura.map((e) => `<li>${esc(e)}</li>`).join('')}</ol>
      <div class="chips">${ctx.temas.map((t) => `<span class="chip" style="cursor:default">${esc(t)}</span>`).join('')}</div>
    </section>`;
}

async function camadaLugares(alvo, { livroId, cap, v }) {
  const lugares = (await carregarOuNulo(`data/lugares/${livroId}.json`)) || [];
  const noVerso = lugares.filter((p) => p.v.includes(`${cap}:${v}`));
  const noCap = lugares.filter((p) => !noVerso.includes(p) && p.v.some((x) => x.startsWith(cap + ':')));
  const item = (p) => `<a href="#/mapa/${livroId}/${cap}/${p.id}"><span>${esc(p.nome)}<small>${p.v.filter((x) => x.startsWith(cap + ':')).map((x) => refTexto(livroId, ...x.split(':'))).join(', ')}</small></span><span class="selo ${p.conf}">${p.conf}</span></a>`;
  alvo.innerHTML = `
    <section class="card hud">
      <span class="rotulo">Neste versículo</span>
      ${noVerso.length ? `<div class="lista-link">${noVerso.map(item).join('')}</div>` : '<p class="texto mudo">Nenhum lugar citado neste versículo.</p>'}
    </section>
    ${noCap.length ? `<section class="card"><span class="rotulo">No capítulo ${cap}</span><div class="lista-link">${noCap.map(item).join('')}</div></section>` : ''}
    <a class="btn forte" href="#/mapa/${livroId}/${cap}">${icone(ICONES.mapa)} Abrir mapa do capítulo</a>
    <p class="credito" style="padding:0">Localizações: OpenBible.info, CC BY 4.0. "Confiança" indica o quanto os estudiosos concordam sobre o local.</p>`;
}

async function camadaDoutrina(alvo, { ref }) {
  const { doutrinas, credos } = await carregar('data/conteudo/doutrinas.json');
  const ds = doutrinas.filter((d) => d.versos.includes(ref));
  const arts = credos.flatMap((c) => c.artigos.filter((a) => a.versos.includes(ref)).map((a) => ({ c, a })));
  alvo.innerHTML = `
    <section class="card ambar">
      <span class="rotulo ambar">Doutrinas ligadas</span>
      ${ds.length ? `<div class="lista-link">${ds.map((d) => `<a href="#/doutrina/${d.id}"><span><span class="titulo" style="font-size:16px">${esc(d.nome)}</span><small>${esc(d.categoria)}</small></span><span class="seta">→</span></a>`).join('')}</div>` : '<p class="texto mudo">Nenhuma doutrina cadastrada usa este versículo como texto-base ainda.</p>'}
    </section>
    ${arts.length ? `<section class="card"><span class="rotulo">Nos credos da igreja</span><div class="lista-link">${arts.map(({ c, a }) => `<a href="#/credo/${c.id}"><span>${esc(a.texto)}<small>${esc(c.nome)} (${esc(c.data)})</small></span><span class="seta">→</span></a>`).join('')}</div></section>` : ''}
    <a class="btn" href="#/estudar">Ver todas as doutrinas</a>`;
}

async function camadaNotas(alvo, { ref, livroId, cap, v }) {
  alvo.innerHTML = `
    <section class="card hud">
      <label class="rotulo" for="nota">Minha anotação · ${esc(refTexto(livroId, cap, v))}</label>
      <textarea id="nota" placeholder="O que Deus falou com você neste versículo?">${esc(estado.notas[ref] || '')}</textarea>
      <span class="mudo" style="font-size:12px" id="nota-status">Salvo automaticamente neste aparelho.</span>
    </section>`;
  const ta = document.getElementById('nota');
  let t;
  ta.oninput = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      const val = ta.value.trim();
      if (val) estado.notas[ref] = val; else delete estado.notas[ref];
      salvar();
      document.getElementById('nota-status').textContent = 'Salvo';
    }, 400);
  };
}

// ---------- ESTUDAR ----------
async function telaEstudar() {
  const { doutrinas, credos } = await carregar('data/conteudo/doutrinas.json');
  tela.innerHTML = `
  <div class="corpo">
    <div><span class="rotulo">Teologia</span><h1 class="titulo">Estudar</h1></div>
    <section class="card hud">
      <span class="rotulo">Doutrinas</span>
      <div class="lista-link">${doutrinas.map((d) => `<a href="#/doutrina/${d.id}"><span><span class="titulo" style="font-size:17px">${esc(d.nome)}</span><small>${esc(d.categoria)} · ${d.versos.length} textos-base</small></span><span class="seta">→</span></a>`).join('')}</div>
    </section>
    <section class="card">
      <span class="rotulo ambar">Credos</span>
      <div class="lista-link">${credos.map((c) => `<a href="#/credo/${c.id}"><span><span class="titulo" style="font-size:17px">${esc(c.nome)}</span><small>${esc(c.data)}</small></span><span class="seta">→</span></a>`).join('')}</div>
    </section>
    <div class="vazio">Em breve: soteriologia, eclesiologia, escatologia, linha do tempo e cursos de hermenêutica.</div>
  </div>`;
}

async function listaVersos(refs) {
  const itens = await Promise.all(refs.map(async (r) => {
    const p = parseRef(r);
    if (!livro(p.livro)) return '';
    const t = await textoVerso(p.livro, p.cap, p.v);
    return `<a href="#/biblia/${p.livro}/${p.cap}/${p.v}"><span><span class="ref-link">${esc(refTexto(p.livro, p.cap, p.v))}</span><small>${esc(t)}</small></span><span class="seta">→</span></a>`;
  }));
  return `<div class="lista-link">${itens.join('')}</div>`;
}

async function telaDoutrina(id) {
  const { doutrinas } = await carregar('data/conteudo/doutrinas.json');
  const d = doutrinas.find((x) => x.id === id);
  if (!d) { location.hash = '#/estudar'; return; }
  tela.innerHTML = `
  <div class="corpo">
    <div class="linha" style="justify-content:flex-start">
      <a class="btn-icone" href="#/estudar" aria-label="Voltar">${icone(ICONES.voltar)}</a>
      <div><span class="rotulo ambar">${esc(d.categoria)}</span><h1 class="titulo">${esc(d.nome)}</h1></div>
    </div>
    <section class="card hud"><p class="texto">${esc(d.resumo)}</p></section>
    <section class="card"><span class="rotulo">Pontos-chave</span><ul class="texto" style="padding-left:18px;margin:0;display:flex;flex-direction:column;gap:8px">${d.pontos.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></section>
    <section class="card"><span class="rotulo">Textos-base</span><div id="versos-d"><div class="carregando">CARREGANDO…</div></div></section>
    <section class="card ambar"><span class="rotulo ambar">Como as tradições veem</span><div class="lista-link">${d.posicoes.map((p) => `<div class="item"><span><b style="font-size:14px">${esc(p.tradicao)}</b><small>${esc(p.resumo)}</small></span></div>`).join('')}</div></section>
  </div>`;
  document.getElementById('versos-d').innerHTML = await listaVersos(d.versos);
}

async function telaCredo(id) {
  const { credos } = await carregar('data/conteudo/doutrinas.json');
  const c = credos.find((x) => x.id === id) || credos[0];
  tela.innerHTML = `
  <div class="corpo">
    <div class="linha" style="justify-content:flex-start">
      <a class="btn-icone" href="#/estudar" aria-label="Voltar">${icone(ICONES.voltar)}</a>
      <div><span class="rotulo ambar">${esc(c.data)}</span><h1 class="titulo">${esc(c.nome)}</h1></div>
    </div>
    <div class="chips">${credos.map((x) => `<a class="chip${x.id === c.id ? ' ativo' : ''}" href="#/credo/${x.id}">${esc(x.nome)}</a>`).join('')}</div>
    ${c.artigos.map((a) => `<section class="card"><p class="texto" style="font-size:16px">${esc(a.texto)}</p><div class="chips">${a.versos.map((r) => { const p = parseRef(r); return `<a class="chip" href="#/biblia/${p.livro}/${p.cap}/${p.v}">${esc(refTexto(p.livro, p.cap, p.v))}</a>`; }).join('')}</div></section>`).join('')}
    <p class="credito" style="padding:0">Tradução livre para o português de textos antigos em domínio público.</p>
  </div>`;
}

// ---------- MAPA ----------
async function telaMapa(livroId, capS, lugarId) {
  livroId = livroId && livro(livroId) ? livroId : estado.ultimo.livro;
  const l = livro(livroId);
  const cap = Number(capS) || (livroId === estado.ultimo.livro ? estado.ultimo.cap : 1);
  const todos = (await carregarOuNulo(`data/lugares/${livroId}.json`)) || [];
  let lugares = todos.filter((p) => p.v.some((x) => x.startsWith(cap + ':')));
  const doLivro = !lugares.length;
  if (doLivro) lugares = todos;
  const sel = lugares.find((p) => p.id === lugarId) || lugares[0];

  tela.innerHTML = `
  <div class="corpo">
    <div class="linha">
      <div><span class="rotulo">Lugares · ${esc(l.nome)} ${cap}</span><h1 class="titulo">Mapa</h1></div>
      <div class="botoes" style="gap:8px">
        ${cap > 1 ? `<a class="btn-icone" href="#/mapa/${livroId}/${cap - 1}" aria-label="Capítulo anterior">${icone(ICONES.voltar)}</a>` : ''}
        ${cap < l.caps ? `<a class="btn-icone" href="#/mapa/${livroId}/${cap + 1}" aria-label="Próximo capítulo">${icone(ICONES.avancar)}</a>` : ''}
      </div>
    </div>
    <div id="mapa" class="hud" role="region" aria-label="Mapa"></div>
    ${!todos.length ? `<div class="vazio">${esc(l.nome)} não cita lugares identificáveis.</div>` : `
    ${doLivro ? `<p class="mudo" style="font-size:13px;margin:0">O capítulo ${cap} não cita lugares; mostrando todos os de ${esc(l.nome)}.</p>` : ''}
    <div class="chips">${lugares.slice(0, 30).map((p) => `<a class="chip${p === sel ? ' ativo' : ''}" href="#/mapa/${livroId}/${cap}/${p.id}">${esc(p.nome)}</a>`).join('')}</div>
    ${sel ? `<section class="card">
      <div class="linha"><h2 class="titulo">${esc(sel.nome)}</h2><span class="selo ${sel.conf}">Confiança ${sel.conf}</span></div>
      <span class="rotulo mudo">Aparece em ${esc(l.nome)}</span>
      <div class="chips">${sel.v.slice(0, 30).map((x) => { const [c, v] = x.split(':'); return `<a class="chip" href="#/biblia/${livroId}/${c}/${v}">${esc(refTexto(livroId, c, v))}</a>`; }).join('')}</div>
    </section>` : ''}`}
    <p class="credito" style="padding:0">Localizações: OpenBible.info (CC BY 4.0). Mapa: © OpenStreetMap, © CARTO.</p>
  </div>`;

  if (!todos.length) return;
  if (!window.L) {
    document.getElementById('mapa').innerHTML = '<div class="vazio" style="border:0;margin-top:140px">Mapa indisponível sem internet.</div>';
    return;
  }
  mapaLeaflet = L.map('mapa', { zoomControl: true, attributionControl: true });
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 18, subdomains: 'abcd',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  }).addTo(mapaLeaflet);
  const pontos = [];
  lugares.forEach((p) => {
    const ativo = p === sel;
    const m = L.marker([p.lat, p.lng], {
      icon: L.divIcon({ className: '', html: `<div class="marcador${ativo ? ' ativo' : ''}"></div>`, iconSize: [14, 14], iconAnchor: [7, 7] }),
      title: p.nome, keyboard: true,
    }).addTo(mapaLeaflet);
    m.bindTooltip(esc(p.nome), { permanent: true, direction: 'right', offset: [8, 0], className: 'marcador-rotulo' });
    m.on('click', () => { location.hash = `#/mapa/${livroId}/${cap}/${p.id}`; });
    pontos.push([p.lat, p.lng]);
  });
  if (lugarId && sel) mapaLeaflet.setView([sel.lat, sel.lng], 10);
  else if (pontos.length === 1) mapaLeaflet.setView(pontos[0], 9);
  else mapaLeaflet.fitBounds(pontos, { padding: [40, 40], maxZoom: 10 });
}

// ---------- EU ----------
async function telaEu() {
  const notas = Object.entries(estado.notas);
  const totalLidos = Object.values(estado.lidos).reduce((s, a) => s + a.length, 0);
  tela.innerHTML = `
  <div class="corpo">
    <div><span class="rotulo">Seu caminho</span><h1 class="titulo">Eu</h1></div>
    <div class="grade-2">
      <div class="dado"><b>${sequencia()}</b><span>dias seguidos</span></div>
      <div class="dado"><b>${estado.dias.length}</b><span>dias com a Palavra</span></div>
      <div class="dado"><b>${totalLidos}</b><span>capítulos lidos</span></div>
      <div class="dado"><b>${Object.keys(estado.marcas).length}</b><span>versículos marcados</span></div>
    </div>
    <section class="card hud">
      <span class="rotulo">Minhas anotações</span>
      ${notas.length ? `<div class="lista-link">${notas.map(([r, t]) => { const p = parseRef(r); return `<a href="#/v/${p.livro}/${p.cap}/${p.v}/notas"><span><span class="ref-link">${esc(refTexto(p.livro, p.cap, p.v))}</span><small>${esc(t.length > 120 ? t.slice(0, 120) + '…' : t)}</small></span><span class="seta">→</span></a>`; }).join('')}</div>` : '<p class="texto mudo">Ainda não há anotações. Toque num versículo e escolha "Nota".</p>'}
    </section>
    <section class="card">
      <span class="rotulo">Backup</span>
      <p class="texto mudo" style="font-size:13px">Seus dados ficam só neste aparelho. Exporte um arquivo para guardar ou levar para outro aparelho.</p>
      <div class="botoes">
        <button class="btn" id="exportar">Exportar</button>
        <label class="btn" for="importar" style="cursor:pointer">Importar</label>
        <input type="file" id="importar" accept="application/json" hidden>
      </div>
    </section>
    <section class="card">
      <span class="rotulo mudo">Fontes e créditos</span>
      <p class="definicao">Texto bíblico: Bíblia Livre (BLIVRE) © 2018 Diego Santos, Mario Sérgio e Marco Teles, CC BY 4.0 BR. Hebraico, grego, morfologia e léxicos: STEPBible.org / Tyndale House, Cambridge, CC BY 4.0. Etimologia: Strong's (domínio público), via OpenScriptures. Lugares: OpenBible.info, CC BY 4.0. Mapa: OpenStreetMap e CARTO.</p>
    </section>
  </div>`;
  document.getElementById('exportar').onclick = () => {
    const blob = new Blob([JSON.stringify(estado, null, 1)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `estudo-biblico-${hojeISO()}.json` });
    a.click(); URL.revokeObjectURL(a.href);
  };
  document.getElementById('importar').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const dados = JSON.parse(await f.text());
      if (typeof dados !== 'object' || !dados) throw new Error();
      estado = { ...PADRAO, ...dados };
      salvar(); render();
    } catch { alertaSimples('Arquivo inválido.'); }
  };
}
function alertaSimples(msg) {
  const el = document.createElement('div');
  el.className = 'vazio';
  el.textContent = msg;
  tela.querySelector('.corpo')?.prepend(el);
}

// ---------- início ----------
(async function iniciar() {
  try {
    LIVROS = await carregar('data/livros.json');
  } catch {
    mostrarErro('O app não conseguiu carregar a lista de livros. Verifique a internet e tente de novo.', () => location.reload());
    return;
  }
  window.addEventListener('hashchange', render);
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
