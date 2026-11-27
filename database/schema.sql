-- Nutrielo: schema para o Supabase (SQL Editor). ATENÇÃO: apaga as tabelas antigas.
create extension if not exists pgcrypto;
drop table if exists auditoria, oferta_hist, denuncia, notificacao, avaliacao, doacao, reserva, oferta, usuario cascade;

create table usuario (
  id serial primary key,
  perfil text not null check (perfil in ('doador','familia','ong','admin')),
  nome text not null,
  documento text unique,
  responsavel text,
  integrantes int,
  telefone text,
  endereco text,
  bairro text,
  email text unique not null,
  senha_hash text not null,
  status text not null default 'pendente' check (status in ('pendente','aprovado','rejeitado')),
  motivo_rejeicao text,
  comprovante_nome text,
  consentimento_em timestamptz default now(),
  criado_em timestamptz default now()
);

create table oferta (
  id serial primary key,
  doador_id int not null references usuario(id),
  nome text not null,
  descricao text,
  categoria text,
  quantidade numeric not null check (quantidade > 0),
  quantidade_disponivel numeric not null check (quantidade_disponivel >= 0),
  unidade text,
  validade date not null,
  conservacao text,
  endereco_retirada text,
  bairro text,
  janela_inicio time,
  janela_fim time,
  foto text,
  status text not null default 'Disponível',
  criado_em timestamptz default now()
);

create table reserva (
  id serial primary key,
  oferta_id int not null references oferta(id),
  receptor_id int not null references usuario(id),
  quantidade numeric not null check (quantidade > 0),
  horario_retirada time,
  codigo_retirada text not null,
  status text not null default 'ativa',
  criado_em timestamptz default now()
);

create table doacao (
  id serial primary key,
  reserva_id int unique not null references reserva(id),
  data_retirada timestamptz default now(),
  quantidade_retirada numeric not null
);

create table avaliacao (
  id serial primary key,
  doacao_id int not null references doacao(id),
  avaliador_id int not null references usuario(id),
  nota int not null check (nota between 1 and 5),
  comentario text,
  unique (doacao_id, avaliador_id)
);

create table notificacao (
  id serial primary key,
  usuario_id int not null references usuario(id),
  mensagem text not null,
  canal text default 'app',
  lida boolean default false,
  criado_em timestamptz default now()
);

create table denuncia (
  id serial primary key,
  autor_id int not null references usuario(id),
  oferta_id int not null references oferta(id),
  motivo text not null,
  status text default 'aberta',
  criado_em timestamptz default now()
);

create table oferta_hist (
  id serial primary key,
  oferta_id int not null references oferta(id),
  mudanca text not null,
  criado_em timestamptz default now()
);

create table auditoria (
  id serial primary key,
  admin_id int not null references usuario(id),
  acao text not null,
  alvo_id int,
  motivo text,
  criado_em timestamptz default now()
);

-- Reserva atômica (RNFR-07.1): trava a oferta, valida saldo e limite de 2 reservas
create or replace function reservar(p_oferta int, p_receptor int, p_qtd numeric)
returns text language plpgsql as $$
declare o oferta%rowtype; cod text;
begin
  select * into o from oferta where id = p_oferta for update;
  if not found or o.status <> 'Disponível' or p_qtd <= 0 or p_qtd > o.quantidade_disponivel then
    return 'ERRO: quantidade indisponível';
  end if;
  if (select count(*) from reserva where receptor_id = p_receptor and status = 'ativa') >= 2 then
    return 'ERRO: limite de 2 reservas ativas';
  end if;
  cod := lpad((floor(random() * 1000000))::int::text, 6, '0');
  insert into reserva(oferta_id, receptor_id, quantidade, codigo_retirada) values (p_oferta, p_receptor, p_qtd, cod);
  update oferta set quantidade_disponivel = quantidade_disponivel - p_qtd,
    status = case when quantidade_disponivel - p_qtd = 0 then 'Reservada' else status end
  where id = p_oferta;
  insert into notificacao(usuario_id, mensagem) values (o.doador_id, 'Nova reserva de ' || p_qtd || ' ' || o.unidade || ' em ' || o.nome);
  return 'OK';
end $$;

-- Protótipo: acesso aberto ao papel anon (em produção: Supabase Auth + políticas por usuário)
do $$ declare t text; begin
  foreach t in array array['usuario','oferta','reserva','doacao','avaliacao','notificacao','denuncia','oferta_hist','auditoria'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists proto on %I', t);
    execute format('create policy proto on %I for all to anon using (true) with check (true)', t);
  end loop;
end $$;
grant all on all tables in schema public to anon;
grant usage, select on all sequences in schema public to anon;
grant execute on function reservar(int, int, numeric) to anon;

-- Dados de demonstração (senha = SHA-256 em hexadecimal, igual ao calculado no navegador)
insert into usuario (perfil, nome, documento, responsavel, telefone, endereco, bairro, email, senha_hash, status) values
('admin',  'Administrador',    null,             'Admin',     '15999990000', 'Fatec Itapetininga',  'Centro',    'admin@nutrielo.com',  encode(digest('admin123','sha256'),'hex'), 'aprovado'),
('doador', 'Padaria Pão Nosso','12345678000190', 'Maria',     '15999991111', 'Rua das Flores, 100', 'Centro',    'doador@demo.com',     encode(digest('123456','sha256'),'hex'),  'aprovado'),
('ong',    'ONG Mãos Amigas',  '98765432000110', 'João',      '15999992222', 'Av. Brasil, 500',     'Vila Nova', 'ong@demo.com',        encode(digest('123456','sha256'),'hex'),  'aprovado'),
('familia','Família Souza',    '12345678901',    'Ana Souza', '15999993333', 'Rua A, 10',           'Centro',    'familia@demo.com',    encode(digest('123456','sha256'),'hex'),  'aprovado');

insert into oferta (doador_id, nome, descricao, categoria, quantidade, quantidade_disponivel, unidade, validade, conservacao, endereco_retirada, bairro, janela_inicio, janela_fim)
select id, 'Pães franceses', 'Sobra do dia', 'Panificação', 30, 30, 'kg', current_date + 2, 'Ambiente', 'Rua das Flores, 100', 'Centro', '17:00', '19:00'
from usuario where email = 'doador@demo.com';