# Nutrielo

Aplicação web que conecta órgãos e estabelecimentos com alimentos excedentes
a famílias e ONGs em situação de vulnerabilidade alimentar.

Projeto da disciplina Engenharia de Software III, Fatec Itapetininga (2º semestre/2026).

## Autoras
- Karen Fernanda Muzel Reis
- Laura Assis Andrela

## Tecnologias
HTML, CSS, JavaScript, SQL (PostgreSQL via Supabase), GitHub e Vercel.

## Acesso
- Aplicação: _(cole aqui o link da Vercel)_
- Documento do projeto: _(cole aqui o link)_

## Contas de demonstração
| Perfil | E-mail | Senha |
|---|---|---|
| Doador | doador@demo.com | 123456 |
| ONG | ong@demo.com | 123456 |
| Família | familia@demo.com | 123456 |
| Administrador | admin@nutrielo.com | admin123 |

## Como configurar o banco
1. Crie um projeto no [Supabase](https://supabase.com).
2. No **SQL Editor**, execute o arquivo `schema.sql` (cria tabelas, função de reserva, políticas e dados demo).
3. Coloque a URL e a chave publishable em `js/supabase.js`.

## Estrutura
```
index.html
css/style.css
js/script.js
js/supabase.js
img/logo.svg, img/logo-icone.svg
schema.sql
```

## Limitações do protótipo
- Login próprio (hash SHA-256 no navegador) e políticas RLS abertas. Em produção, usar Supabase Auth e políticas por usuário.
- Recuperação de senha, confirmação de e-mail e envio de e-mails são simulados.
- O envio do comprovante de CNPJ valida o arquivo, mas guarda só o nome (em produção: Supabase Storage).