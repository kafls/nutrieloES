/* Nutrielo - protótipo ligado ao Supabase (tabelas em schema.sql) */
const DEMO = true; // false = o código de retirada só vale dentro da janela de horário
const app = document.getElementById('app'), db = supabaseClient;
const hoje = () => new Date().toLocaleDateString('sv'), agora = () => new Date().toTimeString().slice(0, 5);
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = d => d.split('-').reverse().join('/'), hm = t => (t || '').slice(0, 5), bt = s => new Date(s).toLocaleString('pt-BR'), dia = s => new Date(s).toLocaleDateString('sv');
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const cpfOk = s => { if (s.length != 11 || /^(\d)\1+$/.test(s)) return false; const f = n => { let t = 0; for (let i = 0; i < n; i++) t += s[i] * (n + 1 - i); return (t * 10 % 11) % 10 }; return f(9) == s[9] && f(10) == s[10] };
const cnpjOk = s => { if (s.length != 14 || /^(\d)\1+$/.test(s)) return false; const f = n => { let t = 0, p = n - 7; for (let i = 0; i < n; i++) { t += s[i] * p--; if (p < 2) p = 9 } const r = t % 11; return r < 2 ? 0 : 11 - r }; return f(12) == s[12] && f(13) == s[13] };
const img = f => new Promise(ok => { const r = new FileReader(); r.onload = () => { const i = new Image(); i.onload = () => { const k = Math.min(1, 400 / i.width), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .7)) }; i.onerror = () => ok(null); i.src = r.result }; r.readAsDataURL(f) });

let D = { us: [], of: [], rs: [], dc: [], av: [], nt: [], dn: [] }, last = Date.now();
const S = { u: null, v: null, aba: 'login', fs: '', q: '', cat: '', bai: '', val: '', ord: 'val', de: '', ate: '', err: '', db: '' };
const U = id => D.us.find(u => u.id == id), O = id => D.of.find(o => o.id == id), R = id => D.rs.find(r => r.id == id);
const isRec = u => u.perfil == 'familia' || u.perfil == 'ong';
const pub = u => { if (u.perfil != 'familia') return u.nome; const p = (u.responsavel || u.nome).trim().split(/\s+/); return p.length > 1 ? p[0] + ' ' + p.at(-1)[0] + '.' : p[0] }; // RNFR-11.3
const nt = (uid, msg) => db.from('notificacao').insert({ usuario_id: uid, mensagem: msg });
const hist = (oid, t) => db.from('oferta_hist').insert({ oferta_id: oid, mudanca: t });
const aud = (a, alvo, m) => db.from('auditoria').insert({ admin_id: S.u.id, acao: a, alvo_id: alvo, motivo: m || null });
const faltaMin = h => { const [a, b] = h.split(':'); const d = new Date(); d.setHours(a, b, 0, 0); return (d - Date.now()) / 6e4 };
const alvo = a => { const d = D.dc.find(x => x.id == a.doacao_id), r = R(d.reserva_id), o = O(r.oferta_id); return a.avaliador_id == o.doador_id ? r.receptor_id : o.doador_id };
function media(uid) { const n = D.av.filter(a => alvo(a) == uid).map(a => a.nota); return n.length ? '★ ' + (n.reduce((a, b) => a + b) / n.length).toFixed(1) : 'sem avaliações' }

async function load() {
  const T = [['usuario', 'id,perfil,nome,documento,responsavel,integrantes,telefone,endereco,bairro,email,status,motivo_rejeicao,comprovante_nome'], ['oferta', '*'], ['reserva', '*'], ['doacao', '*'], ['avaliacao', '*'], ['notificacao', '*'], ['denuncia', '*']];
  const r = await Promise.all(T.map(([t, c]) => db.from(t).select(c).order('id')));
  const bad = r.find(x => x.error); S.db = bad ? 'Erro no banco: ' + bad.error.message : '';
  [D.us, D.of, D.rs, D.dc, D.av, D.nt, D.dn] = r.map(x => x.data || []);
}
async function expirar() { // RF-05: expira pela validade ou pelo fim da janela
  let ch = false; const h = hoje(), a = agora();
  for (const o of D.of) if (['Disponível', 'Reservada'].includes(o.status) && (o.validade < h || (o.validade == h && hm(o.janela_fim) < a))) {
    ch = true; await db.from('oferta').update({ status: 'Expirada' }).eq('id', o.id); hist(o.id, 'Expirada automaticamente');
    for (const r of D.rs.filter(r => r.oferta_id == o.id && r.status == 'ativa')) { await db.from('reserva').update({ status: 'cancelada' }).eq('id', r.id); await nt(r.receptor_id, `A oferta "${o.nome}" expirou e sua reserva foi cancelada.`) }
  } return ch
}
async function refresh() { await load(); if (await expirar()) await load(); if (S.u) S.u = U(S.u.id) || null; render() }

const NAV = { doador: [['oferta', 'Nova oferta'], ['minhas', 'Minhas ofertas'], ['hist', 'Histórico']], rec: [['busca', 'Buscar alimentos'], ['res', 'Minhas reservas'], ['hist', 'Histórico']], admin: [['fila', 'Cadastros'], ['den', 'Denúncias'], ['ind', 'Indicadores']] };
const C = (t, b) => `<section class="card"><h2>${t}</h2>${b}</section>`;
const F = (l, n, x = '') => `<label>${l}<input name="${n}" ${x}></label>`;
function sel(n, ops, v = '') { return `<select name="${n}">${ops.map(o => `<option ${o == v ? 'selected' : ''}>${o}</option>`).join('')}</select>` }
const opts = (l, v) => l.map(c => `<option ${c == v ? 'selected' : ''} value="${c}">${c || 'Todas'}</option>`).join('');
const CATS = ['Hortifrúti', 'Panificação', 'Refeição preparada', 'Não perecível'];

function auth() {
  if (S.aba == 'termos') return C('Termos de uso e privacidade', `<p>Protótipo acadêmico. Os dados informados são usados apenas para conectar doadores e receptores de alimentos, conforme a LGPD (Lei nº 13.709/2018), e podem ser excluídos mediante solicitação. O doador declara que o alimento está próprio para consumo humano (Lei nº 14.016/2020). Os documentos enviados servem só para verificar o cadastro.</p><button class="s" data-a="aba" data-i="cad">Voltar</button>`);
  const l = S.aba == 'login';
  return `<div class="hero"><h1>Alimento que sobra, mesa que recebe</h1><p class="m">Conectamos quem tem alimentos excedentes a famílias e ONGs que precisam.</p></div>
 <section class="card"><nav style="margin-bottom:.8rem"><button class="s ${l ? 'on' : ''}" data-a="aba" data-i="login">Entrar</button> <button class="s ${l ? '' : 'on'}" data-a="aba" data-i="cad">Criar conta</button></nav>${S.err ? `<p class="erro">${e(S.err)}</p>` : ''}
 ${l ? `<form data-f="login">${F('E-mail', 'email', 'type=email required')}${F('Senha', 'senha', 'type=password required')}<button class="p">Entrar</button><a href="#" data-a="esq" class="m">Esqueci a senha</a><p class="m">Demo: doador@demo.com, ong@demo.com, familia@demo.com (senha 123456) ou admin@nutrielo.com (admin123)</p></form>`
      : `<form data-f="cad"><label>Perfil${sel('perfil', ['doador', 'familia', 'ong'])}</label>
 <div class="g2">${F('Nome / razão social', 'nome', 'required')}${F('CPF (família) ou CNPJ (doador/ONG)', 'doc', 'required')}${F('Responsável', 'resp', 'required')}${F('Telefone com DDD', 'tel', 'required')}${F('E-mail', 'email', 'type=email required')}${F('Senha (mín. 6)', 'senha', 'type=password minlength=6 required')}${F('Endereço', 'end', 'required')}${F('Bairro / cidade', 'bairro', 'required')}${F('Nº de integrantes (família)', 'integ', 'type=number min=1')}${F('Comprovante de CNPJ (doador/ONG; PDF, JPG ou PNG até 5 MB)', 'arq', 'type=file accept=".pdf,.jpg,.jpeg,.png"')}</div>
 <label class="chk"><input type="checkbox" name="termos" required> Aceito os <a href="#" data-a="aba" data-i="termos">termos de uso e a política de privacidade</a> (LGPD)</label><button class="p">Cadastrar</button></form>`}</section>`
}

function oferta() { return C('Nova oferta de alimento', `${S.err ? `<p class="erro">${e(S.err)}</p>` : ''}<form data-f="oferta"><div class="g2">${F('Alimento', 'nome', 'required')}<label>Categoria${sel('cat', CATS)}</label>${F('Quantidade', 'qtd', 'type=number min=1 required')}<label>Unidade${sel('un', ['kg', 'porções', 'unidades'])}</label>${F('Validade / consumo até', 'val', `type=date min="${hoje()}" required`)}<label>Conservação${sel('cons', ['Ambiente', 'Refrigerado', 'Congelado'])}</label>${F('Endereço de retirada', 'end', `required value="${e(S.u.endereco)}"`)}${F('Bairro', 'bairro', `required value="${e(S.u.bairro)}"`)}${F('Retirada a partir de', 'ini', 'type=time required')}${F('Retirada até', 'fim', 'type=time required')}</div>${F('Descrição', 'desc')}${F('Foto (opcional, JPG/PNG até 2 MB)', 'foto', 'type=file accept="image/jpeg,image/png"')}<label class="chk"><input type="checkbox" name="ok" required> Declaro que o alimento está próprio para consumo humano (Lei 14.016/2020)</label><button class="p">Publicar oferta</button></form>`) }

function minhas() {
  const os = D.of.filter(o => o.doador_id == S.u.id && (!S.fs || o.status == S.fs)).reverse();
  return C('Minhas ofertas', `<label>Filtrar por status<select data-c="fs">${opts(['', 'Disponível', 'Reservada', 'Suspensa', 'Retirada', 'Expirada', 'Cancelada'], S.fs).replace('>Todas<', '>Todos<')}</select></label>`) + (os.map(o => {
    const rs = D.rs.filter(r => r.oferta_id == o.id && r.status == 'ativa'), fim = ['Cancelada', 'Expirada', 'Retirada'].includes(o.status);
    return `<section class="card"><b>${e(o.nome)}</b> <span class="tag ${fim ? 'x' : ''}">${e(o.status)}</span><p class="m">${o.quantidade_disponivel}/${o.quantidade} ${e(o.unidade)} · validade ${fmt(o.validade)} · janela ${hm(o.janela_inicio)}–${hm(o.janela_fim)}</p>
 ${rs.map(r => `<p>📦 ${e(pub(U(r.receptor_id)))}: ${r.quantidade} ${e(o.unidade)}, ${r.horario_retirada ? 'às ' + hm(r.horario_retirada) : 'sem horário'} <span class="acoes"><button class="s" data-a="conf" data-i="${r.id}">Confirmar retirada</button><button class="r" data-a="aus" data-i="${r.id}">Não compareceu</button></span></p>`).join('')}
 ${fim ? '' : `<div class="acoes">${['Disponível', 'Suspensa'].includes(o.status) ? `<button class="s" data-a="susp" data-i="${o.id}">${o.status == 'Suspensa' ? 'Reativar' : 'Suspender'}</button>` : ''}<button class="s" data-a="edit" data-i="${o.id}">Editar</button><button class="r" data-a="canc" data-i="${o.id}">Cancelar oferta</button></div>`}</section>`
  }).join('') || '<p class="m">Nenhuma oferta.</p>')
}

function busca() {
  const mb = (S.u.bairro || '').toLowerCase();
  let os = D.of.filter(o => o.status == 'Disponível' && o.quantidade_disponivel > 0 && (!S.cat || o.categoria == S.cat) && (!S.val || o.validade <= S.val) && (!S.bai || (o.bairro || '').toLowerCase().includes(S.bai.toLowerCase())) && (!S.q || (o.nome + (o.descricao || '')).toLowerCase().includes(S.q.toLowerCase())));
  os.sort((a, b) => S.ord == 'prox' ? ((a.bairro || '').toLowerCase() == mb ? 0 : 1) - ((b.bairro || '').toLowerCase() == mb ? 0 : 1) || a.validade.localeCompare(b.validade) : a.validade.localeCompare(b.validade));
  return C('Buscar alimentos', `<div class="g2"><label>Palavra-chave<input data-c="q" value="${e(S.q)}"></label><label>Bairro<input data-c="bai" value="${e(S.bai)}"></label><label>Categoria<select data-c="cat">${opts(['', ...CATS], S.cat)}</select></label><label>Validade até<input type="date" data-c="val" value="${e(S.val)}"></label><label>Ordenar por<select data-c="ord"><option value="val" ${S.ord == 'val' ? 'selected' : ''}>Validade mais próxima</option><option value="prox" ${S.ord == 'prox' ? 'selected' : ''}>Proximidade (meu bairro)</option></select></label></div>`) + (os.map(o => `<section class="card">${o.foto ? `<img src="${e(o.foto)}" alt="${e(o.nome)}" style="max-width:100%;border-radius:10px">` : ''}<b>${e(o.nome)}</b> <span class="tag">${e(o.categoria)}</span><p class="m">${e(o.descricao)}</p><p>${o.quantidade_disponivel} ${e(o.unidade)} · ${e(o.conservacao)} · validade ${fmt(o.validade)}<br>📍 ${e(o.bairro)} · retirada ${hm(o.janela_inicio)}–${hm(o.janela_fim)} · <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.bairro + ' Itapetininga')}" target="_blank" rel="noopener">ver no mapa</a><br>Doador: ${e(U(o.doador_id).nome)} (${media(o.doador_id)})</p><div class="acoes"><button class="p" data-a="reservar" data-i="${o.id}">Reservar</button><button class="r" data-a="dnr" data-i="${o.id}">Denunciar</button></div></section>`).join('') || '<p class="m">Nenhuma oferta encontrada.</p>')
}

function res() {
  const rs = D.rs.filter(r => r.receptor_id == S.u.id).reverse();
  return C('Minhas reservas', '<p class="m">O endereço completo aparece após a reserva. Limite: 2 reservas ativas. Reagendar ou cancelar só até 2 h antes do horário marcado.</p>') + (rs.map(r => {
    const o = O(r.oferta_id), a = r.status == 'ativa';
    return `<section class="card"><b>${e(o.nome)}</b> <span class="tag ${a ? 'w' : r.status == 'retirada' ? '' : 'x'}">${e(r.status)}</span><p>${r.quantidade} ${e(o.unidade)} · 📍 ${e(o.endereco_retirada)}<br>Janela ${hm(o.janela_inicio)}–${hm(o.janela_fim)} · horário: ${r.horario_retirada ? hm(r.horario_retirada) : 'não agendado'}</p>${a ? `<p>Código de retirada: <b style="font-size:1.3rem">${e(r.codigo_retirada)}</b></p><p class="m">Orientação: mantenha ${e(o.conservacao.toLowerCase())} e transporte o alimento com cuidado.</p><div class="acoes"><button class="s" data-a="agendar" data-i="${r.id}">${r.horario_retirada ? 'Reagendar' : 'Agendar'} retirada</button><button class="r" data-a="cres" data-i="${r.id}">Cancelar reserva</button><button class="r" data-a="dnr" data-i="${o.id}">Denunciar</button></div>` : ''}</section>`
  }).join('') || '<p class="m">Você ainda não tem reservas.</p>')
}

const mine = () => D.dc.map(d => { const r = R(d.reserva_id), o = O(r.oferta_id); return { d, r, o } }).filter(x => (S.u.perfil == 'doador' ? x.o.doador_id == S.u.id : x.r.receptor_id == S.u.id) && (!S.de || dia(x.d.data_retirada) >= S.de) && (!S.ate || dia(x.d.data_retirada) <= S.ate));
function hist_() {
  const dd = S.u.perfil == 'doador', xs = mine().reverse(), tot = xs.reduce((a, x) => a + +x.d.quantidade_retirada, 0);
  return C('Histórico de doações', `<div class="g2"><label>De<input type="date" data-c="de" value="${e(S.de)}"></label><label>Até<input type="date" data-c="ate" value="${e(S.ate)}"></label></div><div class="kpi"><div><strong>${xs.length}</strong>doações concluídas</div><div><strong>${tot}</strong>total (kg/porções/un.)</div><div><strong>${media(S.u.id).replace('sem avaliações', '—')}</strong>sua nota média</div></div><div class="acoes"><button class="s" data-a="csv">Exportar CSV</button><button class="s" data-a="print">Imprimir / PDF</button></div>`) + xs.map(x => {
    const av = D.av.find(a => a.doacao_id == x.d.id && a.avaliador_id == S.u.id), outro = dd ? U(x.r.receptor_id) : U(x.o.doador_id);
    return `<section class="card"><b>${e(x.o.nome)}</b> · ${x.d.quantidade_retirada} ${e(x.o.unidade)}<p class="m">${dd ? 'Receptor' : 'Doador'}: ${e(pub(outro))} · retirada em ${bt(x.d.data_retirada)}</p><div class="acoes">${av ? `<span class="tag">Você avaliou: ${av.nota}★</span>` : `<button class="s" data-a="aval" data-i="${x.d.id}">Avaliar</button>`}<button class="s" data-a="comp" data-i="${x.d.id}">Comprovante</button></div></section>`
  }).join('')
}

function fila() {
  const p = D.us.filter(u => u.status == 'pendente');
  return C('Cadastros pendentes', p.length ? '' : '<p class="m">Nenhum cadastro aguardando análise.</p>') + p.map(u => `<section class="card"><b>${e(u.nome)}</b> <span class="tag w">${e(u.perfil)}</span><p class="m">Doc.: ${e(u.documento)} · Resp.: ${e(u.responsavel)} · ${e(u.endereco)}, ${e(u.bairro)} · ${e(u.email)}<br>Comprovante: ${e(u.comprovante_nome || 'não enviado')}</p><div class="acoes"><button class="s" data-a="apr" data-i="${u.id}">Aprovar</button><button class="r" data-a="rej" data-i="${u.id}">Rejeitar</button></div></section>`).join('')
}
function den() {
  const p = D.dn.filter(d => d.status == 'aberta');
  return C('Denúncias abertas', p.length ? '' : '<p class="m">Nenhuma denúncia em análise.</p>') + p.map(d => `<section class="card"><b>${e(O(d.oferta_id).nome)}</b> <span class="tag w">aberta</span><p class="m">Por ${e(pub(U(d.autor_id)))} em ${bt(d.criado_em)}: ${e(d.motivo)}</p><div class="acoes"><button class="s" data-a="dres" data-i="${d.id}">Marcar como resolvida</button></div></section>`).join('')
}
function ind() {
  return C('Indicadores gerais (dados agregados)', `<div class="kpi"><div><strong>${D.dc.length}</strong>doações</div><div><strong>${D.dc.reduce((a, d) => a + +d.quantidade_retirada, 0)}</strong>alimento redistribuído</div><div><strong>${D.us.filter(u => u.status == 'aprovado' && u.perfil != 'admin').length}</strong>usuários ativos</div><div><strong>${D.of.filter(o => o.status == 'Expirada').length}</strong>ofertas expiradas</div></div>`)
}
function notifs() { const n = D.nt.filter(x => x.usuario_id == S.u.id).reverse(); return C('Avisos', n.map(x => `<p>🔔 ${e(x.mensagem)} <span class="m">${bt(x.criado_em)}</span></p>`).join('') || '<p class="m">Sem avisos.</p>') }

const VIEWS = { oferta, minhas, busca, res, hist: hist_, fila, den, ind, notif: notifs };
function render() {
  const u = S.u; let h = '', b;
  if (!u) b = auth();
  else {
    const nav = NAV[u.perfil == 'admin' ? 'admin' : u.perfil == 'doador' ? 'doador' : 'rec'], nn = D.nt.filter(x => x.usuario_id == u.id && !x.lida).length;
    if (!S.v || !VIEWS[S.v] || !nav.concat([['notif']]).some(n => n[0] == S.v)) S.v = nav[0][0];
    h = `<nav>${nav.concat([['notif', `Avisos (${nn})`]]).map(([k, t]) => `<button class="${S.v == k ? 'on' : ''}" data-a="nav" data-i="${k}">${t}</button>`).join('')}<button class="sair" data-a="sair">Sair</button></nav>`;
    b = u.status != 'aprovado' ? C('Cadastro ' + (u.status == 'pendente' ? 'em análise' : 'rejeitado'), u.status == 'pendente' ? '<p>Você poderá usar a plataforma após a aprovação do administrador.</p>' : `<p>Motivo: ${e(u.motivo_rejeicao)}</p>`) : VIEWS[S.v]()
    if (S.v == 'notif' && D.nt.some(x => x.usuario_id == u.id && !x.lida)) db.from('notificacao').update({ lida: true }).eq('usuario_id', u.id).eq('lida', false).then(() => { });
  }
  app.innerHTML = `<header><img class="logo" src="img/logo.svg" alt="Nutrielo">${h}</header><main>${S.db ? `<p class="erro">${e(S.db)}</p>` : ''}${b}</main>`
}

function comprovante(id) {
  const d = D.dc.find(x => x.id == id), r = R(d.reserva_id), o = O(r.oferta_id), w = open('', '_blank');
  w.document.write(`<title>Comprovante</title><body style="font-family:sans-serif;max-width:600px;margin:2rem auto"><h1>Comprovante de doação nº ${d.id}</h1><p><b>Alimento:</b> ${e(o.nome)}<br><b>Quantidade retirada:</b> ${d.quantidade_retirada} ${e(o.unidade)}<br><b>Data:</b> ${bt(d.data_retirada)}<br><b>Doador:</b> ${e(U(o.doador_id).nome)}<br><b>Receptor:</b> ${e(pub(U(r.receptor_id)))}</p><p><small>Nutrielo · protótipo acadêmico</small></p>`);
  w.document.close(); w.print()
}
function csv() {
  const l = [['Alimento', 'Quantidade', 'Unidade', 'Data', 'Contraparte'], ...mine().map(x => [x.o.nome, x.d.quantidade_retirada, x.o.unidade, bt(x.d.data_retirada), S.u.perfil == 'doador' ? pub(U(x.r.receptor_id)) : U(x.o.doador_id).nome])];
  const t = l.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n'), a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' })); a.download = 'doacoes.csv'; a.click()
}
const RUDE = /idiota|burro|lixo|imbecil/i;

document.addEventListener('submit', async ev => {
  ev.preventDefault(); const f = ev.target, d = Object.fromEntries(new FormData(f)), t = f.dataset.f; S.err = '';
  if (t == 'login') {
    const em = d.email.trim().toLowerCase(), lk = JSON.parse(localStorage.getItem('nut.lk') || '{}'), x = lk[em] || { n: 0 };
    if (x.ate > Date.now()) S.err = 'Muitas tentativas. Tente novamente em 15 minutos.';
    else {
      const { data } = await db.from('usuario').select('id').eq('email', em).eq('senha_hash', await sha(d.senha)).maybeSingle();
      if (data) { delete lk[em]; S.u = U(data.id); S.v = null; localStorage.setItem('nut.s', data.id); last = Date.now() }
      else { x.n++; if (x.n >= 5) { x.ate = Date.now() + 9e5; x.n = 0 } lk[em] = x; S.err = 'E-mail ou senha inválidos.' }
      localStorage.setItem('nut.lk', JSON.stringify(lk))
    }
  }
  if (t == 'cad') {
    const n = d.doc.replace(/\D/g, ''), em = d.email.trim().toLowerCase(), tel = d.tel.replace(/\D/g, ''), fam = d.perfil == 'familia', fl = f.arq.files[0];
    if (!(fam ? cpfOk(n) : cnpjOk(n))) S.err = fam ? 'CPF inválido.' : 'CNPJ inválido.';
    else if (tel.length < 10 || tel.length > 11) S.err = 'Telefone inválido (informe DDD + número).';
    else if (!fam && !fl) S.err = 'Anexe o comprovante de CNPJ.';
    else if (fl && (!/\.(pdf|jpe?g|png)$/i.test(fl.name) || fl.size > 5e6)) S.err = 'O arquivo deve ser PDF, JPG ou PNG de até 5 MB.';
    else if (D.us.some(x => x.email == em || x.documento == n)) S.err = 'Já existe cadastro com este e-mail ou documento.';
    else {
      const { error } = await db.from('usuario').insert({ perfil: d.perfil, nome: d.nome, documento: n, responsavel: d.resp, integrantes: fam ? (+d.integ || null) : null, telefone: tel, endereco: d.end, bairro: d.bairro, email: em, senha_hash: await sha(d.senha), status: fam ? 'aprovado' : 'pendente', comprovante_nome: fl ? fl.name : null });
      if (error) S.err = 'Erro ao cadastrar: ' + error.message;
      else { S.aba = 'login'; S.err = fam ? 'Cadastro concluído! Faça login.' : 'Cadastro enviado! Aguarde a aprovação para publicar ou reservar. Entre com seus dados.' }
    }
  }
  if (t == 'oferta') {
    const fl = f.foto.files[0];
    if (d.fim <= d.ini) S.err = 'O horário final deve ser depois do inicial.';
    else if (d.val == hoje() && d.fim <= agora()) S.err = 'A janela de retirada já passou.';
    else if (fl && fl.size > 2e6) S.err = 'A foto deve ter até 2 MB.';
    else {
      const { error } = await db.from('oferta').insert({ doador_id: S.u.id, nome: d.nome, descricao: d.desc, categoria: d.cat, quantidade: +d.qtd, quantidade_disponivel: +d.qtd, unidade: d.un, validade: d.val, conservacao: d.cons, endereco_retirada: d.end, bairro: d.bairro, janela_inicio: d.ini, janela_fim: d.fim, foto: fl ? await img(fl) : null });
      if (error) S.err = error.message;
      else { const rc = D.us.filter(u => isRec(u) && u.status == 'aprovado').map(u => ({ usuario_id: u.id, mensagem: `Nova oferta: ${d.nome} (${d.bairro})` })); if (rc.length) await db.from('notificacao').insert(rc); S.v = 'minhas' }
    }
  }
  await refresh()
});

document.addEventListener('change', ev => { const c = ev.target.dataset.c; if (c) { S[c] = ev.target.value; render() } });

document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return; ev.preventDefault(); const a = b.dataset.a, i = +b.dataset.i || b.dataset.i; S.err = '';
  if (a == 'comp') return comprovante(i);
  if (a == 'csv') return csv();
  if (a == 'print') return window.print();
  const bad = m => { alert(m); return refresh() };
  const rv = ['agendar', 'cres', 'conf', 'aus'].includes(a) ? R(i) : null, of = rv ? O(rv.oferta_id) : O(i), us = ['apr', 'rej'].includes(a) ? U(i) : null;
  if (a == 'aba') S.aba = i;
  if (a == 'esq') { if (prompt('Informe seu e-mail:')) alert('Se o e-mail estiver cadastrado, enviaremos um link de recuperação válido por 30 minutos. (Simulação do protótipo)') }
  if (a == 'nav') S.v = i;
  if (a == 'sair') { S.u = null; S.aba = 'login'; localStorage.removeItem('nut.s') }
  if (a == 'apr') { await db.from('usuario').update({ status: 'aprovado' }).eq('id', us.id); await nt(us.id, 'Seu cadastro foi aprovado!'); await aud('aprovar', us.id) }
  if (a == 'rej') { const m = prompt('Motivo da rejeição:'); if (!m) return; await db.from('usuario').update({ status: 'rejeitado', motivo_rejeicao: m }).eq('id', us.id); await nt(us.id, 'Seu cadastro foi rejeitado: ' + m); await aud('rejeitar', us.id, m) }
  if (a == 'susp') { const s = of.status == 'Suspensa' ? 'Disponível' : 'Suspensa'; await db.from('oferta').update({ status: s }).eq('id', of.id); await hist(of.id, 'Status: ' + s) }
  if (a == 'edit') {
    const ds = prompt('Nova descrição:', of.descricao || ''); if (ds === null) return;
    const v = prompt('Nova validade (AAAA-MM-DD):', of.validade); if (!v || !/^\d{4}-\d\d-\d\d$/.test(v) || v < hoje()) return alert('Data inválida.');
    await db.from('oferta').update({ descricao: ds, validade: v }).eq('id', of.id); await hist(of.id, `Editada: validade ${v}`);
    for (const r of D.rs.filter(r => r.oferta_id == of.id && r.status == 'ativa')) await nt(r.receptor_id, `A oferta "${of.nome}" foi alterada pelo doador.`)
  }
  if (a == 'canc') {
    if (!confirm('Cancelar esta oferta?')) return;
    await db.from('oferta').update({ status: 'Cancelada' }).eq('id', of.id); await hist(of.id, 'Cancelada');
    for (const r of D.rs.filter(r => r.oferta_id == of.id && r.status == 'ativa')) { await db.from('reserva').update({ status: 'cancelada' }).eq('id', r.id); await nt(r.receptor_id, `A oferta "${of.nome}" foi cancelada pelo doador.`) }
  }
  if (a == 'reservar') {
    const q = +prompt(`Quantidade desejada (máx. ${of.quantidade_disponivel} ${of.unidade}):`); if (!q || q <= 0 || q > of.quantidade_disponivel) return alert('Quantidade inválida.');
    if (!confirm(`Reservar ${q} ${of.unidade} de ${of.nome}?`)) return;
    const { data, error } = await db.rpc('reservar', { p_oferta: of.id, p_receptor: S.u.id, p_qtd: q });
    if (error || data != 'OK') return bad(error ? error.message : data.replace('ERRO: ', '')); S.v = 'res'
  }
  if (a == 'agendar') {
    if (rv.horario_retirada && faltaMin(hm(rv.horario_retirada)) < 120) return alert('Só é possível reagendar até 2 horas antes do horário marcado.');
    const h = prompt(`Horário de retirada (HH:MM) entre ${hm(of.janela_inicio)} e ${hm(of.janela_fim)}:`); if (!h) return;
    if (!/^\d\d:\d\d$/.test(h) || h < hm(of.janela_inicio) || h > hm(of.janela_fim)) return alert('Horário fora da janela.');
    await db.from('reserva').update({ horario_retirada: h }).eq('id', rv.id); await nt(of.doador_id, `${pub(S.u)} agendou retirada de ${of.nome} às ${h}.`)
  }
  if (a == 'cres') {
    if (rv.horario_retirada && faltaMin(hm(rv.horario_retirada)) < 120) return alert('Só é possível cancelar até 2 horas antes do horário marcado.');
    if (!confirm('Cancelar reserva?')) return;
    await db.from('reserva').update({ status: 'cancelada' }).eq('id', rv.id);
    await db.from('oferta').update({ quantidade_disponivel: of.quantidade_disponivel + rv.quantidade, status: of.status == 'Reservada' ? 'Disponível' : of.status }).eq('id', of.id);
    await nt(of.doador_id, `${pub(S.u)} cancelou a reserva de ${of.nome}.`)
  }
  if (a == 'conf') {
    if (prompt('Código de retirada informado pelo receptor:') != rv.codigo_retirada) return alert('Código incorreto.');
    if (!DEMO && (agora() < hm(of.janela_inicio) || agora() > hm(of.janela_fim))) return alert('Código válido apenas dentro da janela de retirada.');
    const q = +prompt(`Quantidade efetivamente retirada (reservado: ${rv.quantidade} ${of.unidade}):`, rv.quantidade); if (!q || q <= 0 || q > rv.quantidade) return alert('Quantidade inválida.');
    const { error } = await db.from('doacao').insert({ reserva_id: rv.id, quantidade_retirada: q }); if (error) return bad(error.message);
    await db.from('reserva').update({ status: 'retirada' }).eq('id', rv.id);
    const nd = of.quantidade_disponivel + (rv.quantidade - q), outras = D.rs.some(x => x.oferta_id == of.id && x.status == 'ativa' && x.id != rv.id);
    await db.from('oferta').update({ quantidade_disponivel: nd, status: nd > 0 ? (of.status == 'Reservada' ? 'Disponível' : of.status) : (outras ? 'Reservada' : 'Retirada') }).eq('id', of.id);
    await nt(rv.receptor_id, 'Retirada confirmada. Avalie o doador no histórico!')
  }
  if (a == 'aus') {
    await db.from('reserva').update({ status: 'ausente' }).eq('id', rv.id);
    await db.from('oferta').update({ quantidade_disponivel: of.quantidade_disponivel + rv.quantidade, status: of.status == 'Reservada' ? 'Disponível' : of.status }).eq('id', of.id);
    await nt(rv.receptor_id, 'Sua retirada foi registrada como não comparecimento.')
  }
  if (a == 'aval') {
    const n = +prompt('Nota de 1 a 5:'); if (!n || n < 1 || n > 5) return;
    const c = prompt('Comentário (opcional):') || ''; if (RUDE.test(c)) return alert('Comentário bloqueado pela moderação.');
    const { error } = await db.from('avaliacao').insert({ doacao_id: i, avaliador_id: S.u.id, nota: Math.round(n), comentario: c || null }); if (error) return bad('Esta doação já foi avaliada por você.')
  }
  if (a == 'dnr') {
    const m = prompt('Descreva o motivo da denúncia (conduta inadequada ou alimento em más condições):'); if (!m) return;
    if (RUDE.test(m)) return alert('Texto bloqueado pela moderação.');
    await db.from('denuncia').insert({ autor_id: S.u.id, oferta_id: of.id, motivo: m }); alert('Denúncia enviada ao administrador.')
  }
  if (a == 'dres') { await db.from('denuncia').update({ status: 'resolvida' }).eq('id', i); await aud('resolver denúncia', i) }
  await refresh()
});

// Encerra a sessão após 15 min sem atividade (RF-02)
['click', 'keydown'].forEach(t => document.addEventListener(t, () => last = Date.now()));
setInterval(() => { if (S.u && Date.now() - last > 9e5) { S.u = null; localStorage.removeItem('nut.s'); S.err = 'Sessão encerrada por inatividade.'; render() } }, 3e4);

// Início: restaura a sessão (o F5 não desloga mais)
app.innerHTML = '<p class="m" style="padding:1rem">Carregando…</p>';
const sid = +localStorage.getItem('nut.s'); if (sid) S.u = { id: sid };
refresh();