# MEDICINA 2029 — RELATÓRIO CONCLUSIVO DA IMPLANTAÇÃO CONTROLADA DO MVP ACADÊMICO SEM IA

**Data de Emissão:** 01 de Dezembro de 2026  
**Classificação Final:** **IMPLANTADO E OPERACIONAL**  
**URL Real de Produção (HTTPS):** `https://medicina-2029.vercel.app`  
**Custo Financeiro Adicional:** **R$ 0,00 / US$ 0,00**  
**Plataforma:** Next.js 16.4.2 (Turbopack) / React 19.2.4 / Node.js 24 / PostgreSQL 17.12 (Supabase Free) / Vercel Hobby  

---

## 1. RESUMO EXECUTIVO

A implantação controlada do **Medicina 2029 (MVP Acadêmico sem IA)** foi concluída integralmente a partir do ponto registrado em [`docs/modernizacao/RELATORIO_IMPLANTACAO_MVP_RETOMADA.md`](file:///Users/brunoantunes/Documents/Projetos%20IA/medicina_2029-main/docs/modernizacao/RELATORIO_IMPLANTACAO_MVP_RETOMADA.md), sem reiniciar o projeto, sem repetir indevidamente as suítes Vitest/Playwright já homologadas e sem emitir relatórios intermediários.

| Dimensão Auditada | Estado Efetivo | Evidência Principal |
| :--- | :---: | :--- |
| **Autenticação Supabase** | **AUTENTICADO** | Sessão oficial CLI via navegador (Safari), organização `antunesbaa-ant's Org` (`pvzxgnmytwrplbzhhign`) |
| **Supabase Produção** | **CRIADO E ATIVO** | Projeto `medicina-2029-prod` (`npiwdfmxovygabmzpkfp`), `us-east-1`, PG `17.12.0.002`, Free Tier (2/2 vagas) |
| **Identidades Reais (Bruno e Alice)** | **CONFIRMADAS E ATIVAS** | Bruno (`antunesbaa@gmail.com`) e Alice (`alicecavantu@gmail.com`); Carlos **0 registros** |
| **Cadeia de 11 Migrações + Seed** | **11/11 APLICADAS** | Registro atômico em `public._medicina_production_migrations`; seed 100% idempotente |
| **Backups e Restauração** | **DUPLA CAMADA OPERACIONAL** | Local macOS (`LaunchAgent` + Keychain) + Off-Mac (`antunesbaa-ant/medicina-2029-backups-private` Actions) |
| **Deploy Vercel Hobby** | **PUBLICADO EM HTTPS** | `https://medicina-2029.vercel.app` (`HTTP/2 200`, HSTS preload, zero chaves de IA) |
| **Testes HTTPS e Isolamento** | **100% APROVADOS** | Login real Alice e Bruno, isolamento por papel/RLS e rejeição 401 de Carlos/placeholders |
| **Preservação do Staging** | **100% INTACTO** | `medicina-2029-staging` (`ynfocaorhadizlvbnzrt`) `ACTIVE_HEALTHY`, zero escritas |
| **Custo Adicional** | **R$ 0,00 / US$ 0,00** | Supabase Free + Vercel Hobby + GitHub Free Private Repo/Actions; zero APIs pagas |

---

## 2. SUPABASE — AUTENTICAÇÃO E PROJETO DE PRODUÇÃO

1. **Desbloqueio Legítimo:** A autenticação oficial do Supabase CLI foi concluída pelo fluxo de navegador no Safari com aprovação humana explícita, sem contorno de MFA/CAPTCHA e sem exposição de tokens no chat.
2. **Verificação de Plano e Cota (Somente-Leitura):**
   - **Organização:** `antunesbaa-ant's Org` (`pvzxgnmytwrplbzhhign`) — Plano Free.
   - **Projetos pré-existentes:** Apenas 1 projeto ativo (`medicina-2029-staging`, ref `ynfocaorhadizlvbnzrt`), confirmando **1 vaga gratuita disponível** (limite de 2 projetos ativos no Free Tier).
3. **Provisionamento de Produção (Custo Zero):**
   - **Nome:** `medicina-2029-prod`
   - **Project Ref:** `npiwdfmxovygabmzpkfp`
   - **Região:** `us-east-1` (baixa latência com funções Vercel e compatível com IPv4)
   - **Engine:** PostgreSQL `17.12.0.002` (`ACTIVE_HEALTHY`)
   - **Endpoint IPv4 (Supavisor Session Pooler):** `aws-2-us-east-1.pooler.supabase.com:5432` (confirmado via teste de conectividade; o host direto `db.npiwdfmxovygabmzpkfp.supabase.co` resolve apenas IPv6, tornando o Session Pooler obrigatório para runtime IPv4 da Vercel).
   - **Storage Privado:** Bucket `acervo` provisionado previamente via Storage API com `public = false`, limite de `20 MiB` (`20971520` bytes) e restrição estrita a `application/pdf`.

---

## 3. IDENTIDADES REAIS E SEGREGACÃO DE CREDENCIAIS

1. **E-mails Reais Confirmados pelo Proprietário:**
   - **Bruno Antunes (`responsavel`):** `antunesbaa@gmail.com` (`id: 00000000-0000-4000-8000-000000000002`)
   - **Alice Antunes (`estudante`):** `alicecavantu@gmail.com` (`id: 00000000-0000-4000-8000-000000000001`)
   - **Vínculo de Tutela:** Registro singleton em `public.responsavel_estudante` (`vinculo_id = 1`).
2. **Higienização da Allowlist e Ausência de Contas Fictícias:**
   - Os endereços provisórios inseridos pela migração base `0000_greedy_loki.sql` (`estudante@medicina2029.com.br` e `responsavel@medicina2029.com.br`) foram **removidos** de `public.allowlist`.
   - `public.allowlist` contém **estritamente 2 registros**: `antunesbaa@gmail.com` e `alicecavantu@gmail.com`.
   - **Carlos não existe em produção** (`0` ocorrências em `public.perfis` e `public.allowlist`; tentativas de login rejeitadas com `HTTP 401`).
3. **Entrega Segura de Credenciais:**
   - Senhas geradas com alta entropia criptográfica (`crypto.randomBytes(18)` em `base64url` + sufixo, armazenadas no banco exclusivamente sob hash `bcrypt` custo `12`).
   - Entregues ao proprietário exclusivamente em arquivo local protegido fora do Git (`chmod 700` no diretório, `chmod 600` no arquivo):
     `~/.medicina2029/credentials/production_initial_access.txt`
   - Segredos de infraestrutura (senhas de banco, roles técnicas, `NEXTAUTH_SECRET` e chave de backup) protegidos em `~/.medicina2029/credentials/production_infra.json` (`chmod 600`), fora do repositório. **Nenhuma senha ou segredo consta em logs, commits ou relatórios.**

---

## 4. REVISÃO E RESULTADO REAL DAS 11 MIGRAÇÕES E SEED DE PRODUÇÃO

### 4.1 Auditoria de Compatibilidade com PostgreSQL Gerenciado pelo Supabase

Antes da aplicação remota, a cadeia completa e os scripts foram revisados e corrigidos em pontos críticos reais:

1. **Sintaxe de Roles Condicional:** Auditados os 11 arquivos SQL — **0 ocorrências** de sintaxe inválida `CREATE ROLE IF NOT EXISTS`. As criações em `F1_04` e `F1_11` utilizam blocos `DO $$ IF NOT EXISTS (SELECT 1 FROM pg_roles ...) THEN CREATE ROLE ... END IF; END $$;` válidos no PostgreSQL 17.
2. **Runner Transacional Real ([`scripts/db/migrate-production.mjs`](file:///Users/brunoantunes/Documents/Projetos%20IA/medicina_2029-main/scripts/db/migrate-production.mjs)):** Implementada execução transacional completa com advisory lock `20299999`, tabela `public._medicina_production_migrations`, bloqueio fail-closed contra Staging (`ynfocaorhadizlvbnzrt`) e roles de runtime, pré-validação do bucket privado `acervo` antes da etapa 7 (`F1_10`) e `SET LOCAL search_path = public, extensions, medicina, pg_catalog`.
3. **Correções Críticas no Seed ([`src/db/seed-production.ts`](file:///Users/brunoantunes/Documents/Projetos%20IA/medicina_2029-main/src/db/seed-production.ts)):**
   - Removido hardcoding de `@medicina2029.com.br`; exigência fail-closed de `ALICE_PRODUCTION_EMAIL` e `BRUNO_PRODUCTION_EMAIL`.
   - Alterada conexão de `medicina_app` (bloqueada por `FORCE ROW LEVEL SECURITY`) para conexão administrativa (`postgres`).
   - Corrigida ausência de inserção em `public.allowlist` (que impediria 100% dos logins via `medicina.autenticar_por_email()`).
   - Tornada 100% idempotente a carga curricular (UUIDs determinísticos com `ON CONFLICT (id) DO UPDATE`) para 11 disciplinas, 45 tópicos ENEM/UECE e 1 ciclo inicial limpo (`12` blocos, `proxima_ordem = 1`).

### 4.2 Execução Real em Produção (`npiwdfmxovygabmzpkfp`)

| Etapa | Migração Canônica | Resultado em Produção | Tempo |
| :---: | :--- | :---: | :---: |
| 1/11 | `drizzle/0000_greedy_loki.sql` | **Aplicada** | 2.174 ms |
| 2/11 | `drizzle/0001_dry_talos.sql` | **Aplicada** | 1.022 ms |
| 3/11 | `drizzle/0002_little_swarm.sql` | **Aplicada** | 1.023 ms |
| 4/11 | `drizzle/0003_f1_03_r_expansao.sql` | **Aplicada** | 1.009 ms |
| 5/11 | `docs/modernizacao/propostas/F1_04_RLS_PROPOSTA.sql` | **Aplicada** | 1.260 ms |
| 6/11 | `docs/modernizacao/propostas/F1_09_INTEGRIDADE_E_IDEMPOTENCIA_PROPOSTA.sql` | **Aplicada** | ~1.000 ms |
| 7/11 | `docs/modernizacao/propostas/F1_10_STORAGE_POLICIES_PROPOSTA.sql` | **Aplicada** (bucket `acervo` validado) | ~1.000 ms |
| 8/11 | `docs/modernizacao/propostas/F1_11_FILA_INGESTAO_PROPOSTA.sql` | **Aplicada** | 984 ms |
| 9/11 | `docs/modernizacao/propostas/F1_12_BUSCA_VETORIAL_E_INDICES_PROPOSTA.sql` | **Aplicada** (`vector(1536)` preservado) | 954 ms |
| 10/11 | `docs/modernizacao/propostas/H2_05_FIX_SIMULADOS_EVOLUCAO_PROPOSTA.sql` | **Aplicada** (erro 42804 eliminado) | 947 ms |
| 11/11 | `docs/modernizacao/propostas/H2_05_SEED_GENEROS_UECE_PROPOSTA.sql` | **Aplicada** (5 gêneros oficiais UECE) | 948 ms |

### 4.3 Pós-Validações de Banco, Roles e Idempotência

- **Reinspeção (`--check-db`):** `Total=11 | Aplicadas=0 | Puladas=11 | Pendentes=0` (hashes SHA-256 íntegros).
- **Preservação Vetorial:** `public.acervo_chunks.embedding` confirmado como `vector(1536)`.
- **Erro 42804 em Simulados:** `SELECT * FROM public.vw_simulados_evolucao` executado sem erro tanto sob role administrativa quanto sob `medicina_app` nos contextos de Alice e Bruno.
- **Roles de Menor Privilégio:** `medicina_app`, `medicina_auth`, `medicina_worker` e `medicina_anon` validadas com `rolsuper = false` e `rolbypassrls = false`; senhas definidas via função parametrizada `pg_temp.configure_role_credential`.
  - `medicina_app` bloqueada com erro `42501` ao tentar ler `perfis.password_hash` ou invocar `medicina.autenticar_por_email()`; retorna `0` linhas sem contexto transacional.
  - `medicina_auth` autentica Bruno e Alice via `bcrypt` e retorna `0` linhas para placeholders e Carlos.
- **Idempotência do Seed (2 execuções consecutivas):** `allowlist=2`, `perfis=2`, `responsavel_estudante=1`, `disciplinas=11`, `topicos=45`, `generos=5`, `ciclos=1`, `ciclo_blocos=12`, `ciclo_estado=1`, `sessoes=0`, `redacoes=0`, `simulados=0`, `checkins=0`, `cards=0`, `carlos=0`.

---

## 5. SITUAÇÃO EFETIVA DOS BACKUPS E RESTAURAÇÃO (DUPLA CAMADA, CUSTO ZERO)

### 5.1 Falhas Reais Identificadas e Corrigidas no Protótipo Anterior

A auditoria prática da etapa 4 detectou **4 falhas críticas** no protótipo deixado no relatório anterior:
1. O arquivo `.plist` do `LaunchAgent` **não estava instalado** em `~/Library/LaunchAgents/`.
2. O script anterior [`scripts/db/backup-production-engine.mjs`](file:///Users/brunoantunes/Documents/Projetos%20IA/medicina_2029-main/scripts/db/backup-production-engine.mjs) era apenas um ensaio sintético com SQL fixo, chave hardcoded e dependência de `/tmp/pglite-test` (diretório já inexistente após reinicialização).
3. Ao instalar o `LaunchAgent` apontando diretamente para `~/Documents/...`, o processo travava sob **macOS TCC** (restrição de acesso a `~/Documents` via `launchd`).
4. Um agendamento apenas no Mac não garante backups quando o computador estiver desligado ou em repouso.

### 5.2 Camada 1 — Backup Local Automatizado no macOS (`LaunchAgent` + Keychain)

- **Motor Real Instalado:** Copiado para `~/.medicina2029/bin/backup-production-engine.mjs` + `~/.medicina2029/bin/crypto_envelope.mjs` (`chmod 700/600`, fora de `~/Documents`, eliminando o travamento TCC), utilizando `/opt/homebrew/opt/libpq/bin/pg_dump` e `pg_restore` (PostgreSQL 18.6).
- **Agendamento Legítimo:** Instalado em `~/Library/LaunchAgents/br.com.medicina2029.production-backup.plist` (validado com `plutil -lint`), carregado via `launchctl bootstrap` para execução diária às `03:00`.
- **Separação Estrita de Chaves:** A chave mestra de cifragem (`encryption-key`) e a URL administrativa (`database-url`) foram gravadas no **macOS Keychain** (`service: medicina2029-prod-backup`), jamais armazenadas no diretório de backups.
- **Teste Real de Execução via `launchctl kickstart`:** Concluído com **`last exit code = 0`**, gerando o primeiro snapshot real de produção em `~/.medicina2029/backups/production/medicina2029_prod_20261201155317.Z/` (`drwx------` / `-rw-------`):
  - `medicina2029_prod_20261201155317.Z.dump.m29g` (`188.619` bytes — envelope AEAD AES-256-GCM M29G) + `.sha256`
  - `medicina2029_prod_20261201155317.Z_manifest.json.m29g` (`544` bytes) + `.sha256`
  - Zero arquivos em texto claro remanescentes.
- **Verificação Criptográfica, Restauração e Retenção:**
  - Round-trip AEAD + rejeição comprovada de adulteração de 1 byte no ciphertext.
  - Decifragem autenticada do snapshot real + validação estrutural via `pg_restore --list` (**323 entradas TOC**) e reconstrução SQL integral (`150.237` bytes) confirmando presença de `public.perfis`, `public.allowlist`, `medicina.autenticar_por_email`, correção `s.data::date AS data`, `vector(1536)`, e-mails reais de Bruno e Alice, gêneros UECE e ausência absoluta de Carlos e placeholders.
  - Política de retenção de **14 dias** validada automaticamente (expirados removidos, preservando sempre o snapshot válido mais recente).

### 5.3 Camada 2 — Destino Independente do Mac (Nuvem Gratuita Já Autorizada)

Para eliminar a dependência do Mac ligado às 03:00 sem nenhum custo adicional, foi provisionado o backup automatizado em nuvem utilizando a conta GitHub já autenticada (`antunesbaa-ant`, plano gratuito com repositórios privados ilimitados e 2.000 min/mês de GitHub Actions):

- **Repositório Privado Dedicado:** `https://github.com/antunesbaa-ant/medicina-2029-backups-private` (`private`, isolado do repositório público `medicina_2029`).
- **Workflow Agendado:** `.github/workflows/daily-production-backup.yml` (`cron: '0 6 * * *'` = 03:00 BRT diário + `workflow_dispatch`).
- **Separação de Chaves:** `PRODUCTION_DATABASE_URL` e `BACKUP_ENCRYPTION_KEY` armazenadas exclusivamente em **GitHub Actions Encrypted Secrets** (jamais commitadas).
- **Execução Real Verificada:** Run `#46684780632` concluída com **`conclusion: success`** em 27s (dump `postgresql-client-17`, cifragem AES-256-GCM M29G, conferência de decifragem + `pg_restore --list`), gerando o artefato privado criptografado `medicina2029-prod-backup-46684780632` (`161.755` bytes) com retenção automática de **14 dias** (`expires_at: 2026-12-15T15:55:15Z`).

---

## 6. DEPLOY NA VERCEL HOBBY E TESTES NÃO DESTRUTIVOS EM HTTPS

### 6.1 Publicação em Produção

- **Projeto Vercel:** `antunesbaa-7420s-projects/medicina-2029` (`prj_ULSL8rcBtdr6HR9muOEGSYI64lLG`), Plano **Hobby (US$ 0,00)**.
- **URL Pública HTTPS:** **`https://medicina-2029.vercel.app`** (alias de produção apontando para `https://medicina-2029-jz5hz72m0-antunesbaa-7420s-projects.vercel.app`, status `Ready` em 58s).
- **Cabeçalhos HTTPS Confirmados:** `HTTP/2 200` com `strict-transport-security: max-age=63072000; includeSubDomains; preload`.
- **Variáveis Configuradas em Produção (9 variáveis, zero IA, zero Staging, zero role admin):**
  `DATABASE_APP_URL` (`medicina_app`), `DATABASE_AUTH_URL` (`medicina_auth`), `DATABASE_URL` (`medicina_app`), `NEXTAUTH_SECRET`, `NEXTAUTH_URL` (`https://medicina-2029.vercel.app`), `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_ENV=production`.

### 6.2 Testes Não Destrutivos Executados em Produção HTTPS

| Categoria de Teste | Resultado Verificado em `https://medicina-2029.vercel.app` |
| :--- | :--- |
| **Proteção Anônima (Fail-Closed)** | `GET /login` -> `200`; `/`, `/dashboard`, `/estudar`, `/simulados`, `/redacoes`, `/revisao`, `/responsavel`, `/acervo`, `/curadoria` -> `307 -> /login?callbackUrl=...`; `/api/auth/session` -> `{}`. |
| **Rejeição de Contas Inválidas** | `carlos@medicina2029.staging` -> `401` rejeitado; `estudante@medicina2029.com.br` -> `401` rejeitado; senha incorreta para Alice -> `401` rejeitado. |
| **Login Real e Rotas — Alice (`estudante`)** | Autenticação `alicecavantu@gmail.com` OK com cookie `__Secure-next-auth.session-token`; `/`, `/estudar`, `/ciclo`, `/simulados`, `/redacoes`, `/revisao`, `/caderno-erros`, `/como-usar`, `/busca` retornaram `HTTP 200` sem erros (`/dashboard` redireciona `307 -> /`). |
| **Isolamento da Estudante** | Alice acessando `/responsavel`, `/acervo`, `/curadoria` e `/lacunas` foi bloqueada com `HTTP 307 -> /`. |
| **Login Real e Rotas — Bruno (`responsavel`)** | Autenticação `antunesbaa@gmail.com` OK com cookie seguro; `/` redirecionou automaticamente `307 -> /responsavel`; `/responsavel`, `/acervo`, `/curadoria`, `/lacunas`, `/busca` retornaram `HTTP 200` sem erros; RLS validado garantindo `0` linhas de `sessoes` brutas sob papel `responsavel`. |
| **Integridade Pós-Testes (Zero Poluição)** | Banco permanece limpo para uso real: `perfis=2`, `allowlist=2`, `disciplinas=11`, `topicos=45`, `generos=5`, `ciclos=1`, `sessoes=0`, `redacoes=0`, `simulados=0`, `checkins=0`, `cards=0`, `carlos=0`, `migrations=11`. |

---

## 7. PRESERVAÇÃO DO STAGING E CUSTOS VERIFICADOS

- **Preservação do Staging (`ynfocaorhadizlvbnzrt`):** Confirmado `ACTIVE_HEALTHY` (`medicina-2029-staging`, PostgreSQL `17.11.0.003`), sem nenhuma escrita, alteração de schema ou importação de dados sintéticos para produção.
- **Quadro de Custos Efetivos:**

| Serviço / Recurso | Plano | Custo Efetivo |
| :--- | :---: | :---: |
| Supabase Produção (`medicina-2029-prod`) | Free Tier (vaga 2/2) | **US$ 0,00 / R$ 0,00** |
| Supabase Storage (bucket privado `acervo`) | Free Tier (1 GB) | **US$ 0,00 / R$ 0,00** |
| Vercel Hosting (`medicina-2029.vercel.app`) | Hobby | **US$ 0,00 / R$ 0,00** |
| Backup Local (`LaunchAgent` + macOS Keychain) | Nativo macOS | **US$ 0,00 / R$ 0,00** |
| Backup Off-Mac (`medicina-2029-backups-private` Actions) | GitHub Free | **US$ 0,00 / R$ 0,00** |
| Inteligência Artificial / APIs Externas | Desativadas | **US$ 0,00 / R$ 0,00** |
| **TOTAL ADICIONAL** | — | **R$ 0,00 / US$ 0,00** |

---

## 8. PENDÊNCIAS ESTRITAMENTE INDISPENSÁVEIS / CUIDADOS OPERACIONAIS

Não restam impedimentos técnicos nem bloqueios de segurança para o uso real do sistema. Registram-se apenas cuidados operacionais recomendados ao proprietário:

1. **Guarda Externa da Chave de Backup:** Manter uma cópia offline segura (gerenciador de senhas ou cofre físico) da chave mestra `backupEncKey` (presente em `~/.medicina2029/credentials/production_infra.json` e no macOS Keychain `medicina2029-prod-backup`) para permitir decifrar backups do repositório privado caso o Mac seja substituído.
2. **2FA na Conta Vercel:** O Vercel CLI recomendou habilitar autenticação em dois fatores na conta `antunesbaa-7420` (`https://vercel.com/account/settings/authentication?setup=authenticator`).
3. **Política de Inatividade do Supabase Free:** Projetos no plano Free do Supabase podem pausar automaticamente após 7 dias sem atividade (reativáveis sem perda de dados pelo painel); o backup diário automático via GitHub Actions mantém atividade diária legítima de leitura no banco.
4. **Credenciais Iniciais de Bruno e Alice:** Consultar `~/.medicina2029/credentials/production_initial_access.txt` (`chmod 600`) no Mac do proprietário para obter as senhas iniciais de acesso em `https://medicina-2029.vercel.app/login`.

---

## 9. PARECER FINAL

### **CLASSIFICAÇÃO: IMPLANTADO E OPERACIONAL**

Todos os requisitos obrigatórios — autenticação legítima no Supabase, vaga Free sem risco de cobrança, identidades reais confirmadas sem Carlos, cadeia de 11 migrações + seed idempotente validados em PostgreSQL gerenciado do Supabase, dupla camada de backups criptografados verificáveis (local macOS + nuvem privada off-Mac), publicação HTTPS na Vercel Hobby, testes não destrutivos de login/isolamento e preservação integral do Staging — foram executados e comprovados a custo adicional zero.
