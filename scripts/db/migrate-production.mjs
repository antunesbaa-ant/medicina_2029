#!/usr/bin/env node

/**
 * MEDICINA 2029 — RUNNER CONTROLADO DE MIGRAÇÕES DDL PARA PRODUÇÃO
 *
 * Aplica a sequência canônica de 11 migrações DDL exclusivamente sob o ambiente
 * de produção autorizado, com travas fail-closed, compatibilidade integral com
 * PostgreSQL 17 gerenciado pelo Supabase Cloud, lock consultivo e registro
 * atômico em `public._medicina_production_migrations`.
 *
 * TRAVAS DE SEGURANÇA EMBUTIDAS:
 *   1. Bloqueia execução contra o projeto de Staging (ynfocaorhadizlvbnzrt).
 *   2. Exige flag explícita CONFIRM_PRODUCTION_MIGRATIONS=true.
 *   3. Exige role administrativa (recusa medicina_app, medicina_auth e medicina_worker).
 *   4. Valida pré-requisito do bucket privado `acervo` antes da etapa 7 (F1.10).
 *   5. Valida preservação de `vector(1536)` após etapa 9 (F1.12).
 *   6. Valida ausência do erro 42804 em `public.vw_simulados_evolucao` após etapa 10.
 *   7. Suporta --dry-run (offline 100%), --check-db (somente-leitura) e --apply.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import tls from 'node:tls';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../..');

export const CANONICAL_MIGRATIONS = [
  'drizzle/0000_greedy_loki.sql',
  'drizzle/0001_dry_talos.sql',
  'drizzle/0002_little_swarm.sql',
  'drizzle/0003_f1_03_r_expansao.sql',
  'docs/modernizacao/propostas/F1_04_RLS_PROPOSTA.sql',
  'docs/modernizacao/propostas/F1_09_INTEGRIDADE_E_IDEMPOTENCIA_PROPOSTA.sql',
  'docs/modernizacao/propostas/F1_10_STORAGE_POLICIES_PROPOSTA.sql',
  'docs/modernizacao/propostas/F1_11_FILA_INGESTAO_PROPOSTA.sql',
  'docs/modernizacao/propostas/F1_12_BUSCA_VETORIAL_E_INDICES_PROPOSTA.sql',
  'docs/modernizacao/propostas/H2_05_FIX_SIMULADOS_EVOLUCAO_PROPOSTA.sql',
  'docs/modernizacao/propostas/H2_05_SEED_GENEROS_UECE_PROPOSTA.sql',
];

export const PRODUCTION_ADVISORY_LOCK_ID = 20299999;
export const FORBIDDEN_STAGING_REF = 'ynfocaorhadizlvbnzrt';

export function stripOuterTransaction(sqlContent) {
  let content = sqlContent.replaceAll('--> statement-breakpoint', '\n').trim();
  content = content.replace(/^(\s*(?:--[^\n]*\n|\/\*[\s\S]*?\*\/)\s*)*\bBEGIN\s*;\s*/i, (match) => {
    return match.replace(/\bBEGIN\s*;\s*/i, '');
  });
  content = content.replace(/\bCOMMIT\s*;?(\s*(?:--[^\n]*\n|\/\*[\s\S]*?\*\/)\s*)*$/i, '');
  return content.trim();
}

export function extractDatabaseRole(urlStr) {
  if (!urlStr || typeof urlStr !== 'string') return null;
  try {
    const parsed = new URL(urlStr);
    const rawUser = decodeURIComponent(parsed.username).trim().toLowerCase();
    if (!rawUser) return null;
    const dotIndex = rawUser.indexOf('.');
    return dotIndex > 0 ? rawUser.slice(0, dotIndex) : rawUser;
  } catch {
    return null;
  }
}

export function validateMigrationsManifest(root = projectRoot) {
  const manifest = [];
  for (let i = 0; i < CANONICAL_MIGRATIONS.length; i++) {
    const relativePath = CANONICAL_MIGRATIONS[i];
    const fullPath = path.resolve(root, relativePath);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Migração canônica não encontrada no disco: ${relativePath}`);
    }
    const content = fs.readFileSync(fullPath, 'utf8');
    if (/\bCREATE\s+ROLE\s+IF\s+NOT\s+EXISTS\b/i.test(content)) {
      throw new Error(
        `INCOMPATIBILIDADE POSTGRESQL: "${relativePath}" contém sintaxe inválida "CREATE ROLE IF NOT EXISTS".`
      );
    }
    const hash = crypto.createHash('sha256').update(content, 'utf8').digest('hex');
    manifest.push({
      ordem: i + 1,
      relativePath,
      fullPath,
      sizeBytes: Buffer.byteLength(content, 'utf8'),
      sha256: hash,
    });
  }
  return manifest;
}

export function assertProductionTargetSafety(connectionUrl, projectRef) {
  if (!connectionUrl) {
    throw new Error('URL de conexão de produção não informada (PRODUCTION_DATABASE_URL / DATABASE_ADMIN_URL).');
  }
  const normalized = connectionUrl.toLowerCase();

  if (normalized.includes(FORBIDDEN_STAGING_REF) || projectRef === FORBIDDEN_STAGING_REF) {
    throw new Error(
      `VIOLAÇÃO DE SEGURANÇA: Tentativa de aplicar migrações de produção contra o projeto de Staging (${FORBIDDEN_STAGING_REF}). Operação abortada.`
    );
  }

  const role = extractDatabaseRole(connectionUrl);
  if (role === 'medicina_app' || role === 'medicina_auth' || role === 'medicina_worker') {
    throw new Error(
      `VIOLAÇÃO DE MENOR PRIVILÉGIO: Operações DDL exigem role administrativa (postgres). Role recusada: ${role}.`
    );
  }
}

async function withTransaction(client, fn) {
  if (typeof client.begin === 'function') {
    return await client.begin(fn);
  }
  await client.unsafe('BEGIN;');
  try {
    const result = await fn(client);
    await client.unsafe('COMMIT;');
    return result;
  } catch (err) {
    try {
      await client.unsafe('ROLLBACK;');
    } catch {
      // ignora erro secundário de rollback
    }
    throw err;
  }
}

async function ensureProductionHistoryTable(client) {
  await client.unsafe(`
    CREATE TABLE IF NOT EXISTS public._medicina_production_migrations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      ordem integer NOT NULL UNIQUE,
      rel_path text NOT NULL UNIQUE,
      sha256 text NOT NULL,
      aplicado_em timestamptz DEFAULT now() NOT NULL,
      executado_por text NOT NULL,
      tamanho_bytes integer NOT NULL
    );
  `);
}

export async function executeProductionMigrations({
  sql,
  manifest = validateMigrationsManifest(),
  isDryRun = false,
  logger = console.log,
}) {
  const client = typeof sql.reserve === 'function' ? await sql.reserve() : sql;

  try {
    if (!isDryRun) {
      const [lockRes] = await client`SELECT pg_try_advisory_lock(${PRODUCTION_ADVISORY_LOCK_ID}) AS locked;`;
      if (!lockRes?.locked) {
        throw new Error(
          `CONCORRÊNCIA BLOQUEADA: advisory lock ${PRODUCTION_ADVISORY_LOCK_ID} já está ocupado.`
        );
      }
    }

    try {
      // Preflight: confirma que bucket privado `acervo` existe antes de aplicar F1.10
      const [bucketTbl] = await client`SELECT to_regclass('storage.buckets') AS tbl;`;
      let bucketReady = false;
      if (bucketTbl?.tbl) {
        const [bucketRow] = await client`
          SELECT EXISTS (
            SELECT 1 FROM storage.buckets WHERE id = 'acervo' AND public = false
          ) AS ok;
        `;
        bucketReady = Boolean(bucketRow?.ok);
      }
      if (!isDryRun && !bucketReady) {
        throw new Error(
          'PRÉ-REQUISITO AUSENTE: Bucket privado "acervo" (public = false) não encontrado em storage.buckets. ' +
            'Provisione o bucket privado antes de executar as migrações de produção (etapa 7 F1.10 exige fail-closed).'
        );
      }

      const [tableCheck] = await client`
        SELECT to_regclass('public._medicina_production_migrations') AS tbl;
      `;
      let historyTableExists = Boolean(tableCheck?.tbl);

      if (!isDryRun && !historyTableExists) {
        await ensureProductionHistoryTable(client);
        historyTableExists = true;
      }

      let historyRows = [];
      if (historyTableExists) {
        historyRows = await client`
          SELECT ordem, rel_path, sha256, aplicado_em, executado_por
          FROM public._medicina_production_migrations
          ORDER BY ordem ASC;
        `;
      }

      const historyByOrder = new Map(historyRows.map((r) => [r.ordem, r]));
      const applied = [];
      const skipped = [];
      const pending = [];

      for (const m of manifest) {
        const existing = historyByOrder.get(m.ordem);
        if (existing) {
          if (existing.rel_path !== m.relativePath || existing.sha256 !== m.sha256) {
            throw new Error(
              `DIVERGÊNCIA DE INTEGRIDADE na etapa [${m.ordem}]: esperado ${m.relativePath} (${m.sha256}), ` +
                `encontrado ${existing.rel_path} (${existing.sha256}).`
            );
          }
          skipped.push(m);
          logger(`  ↷ [SKIP] [${m.ordem}/${manifest.length}] ${m.relativePath}`);
          continue;
        }

        if (isDryRun) {
          pending.push(m);
          logger(`  ○ [PENDING] [${m.ordem}/${manifest.length}] ${m.relativePath}`);
          continue;
        }

        logger(`  -> [APPLYING] [${m.ordem}/${manifest.length}] ${m.relativePath}...`);
        const rawSql = fs.readFileSync(m.fullPath, 'utf8');
        const cleanSql = stripOuterTransaction(rawSql);

        const started = Date.now();
        await withTransaction(client, async (tx) => {
          // Garante search_path compatível com extensions.vector no Supabase Cloud
          await tx.unsafe(`SET LOCAL search_path = public, extensions, medicina, pg_catalog;`);
          await tx.unsafe(cleanSql);
          await tx`
            INSERT INTO public._medicina_production_migrations (ordem, rel_path, sha256, executado_por, tamanho_bytes)
            VALUES (${m.ordem}, ${m.relativePath}, ${m.sha256}, current_user, ${m.sizeBytes});
          `;
        });
        applied.push(m);
        logger(`  ✓ [APPLIED] [${m.ordem}/${manifest.length}] ${m.relativePath} (${Date.now() - started}ms)`);
      }

      // Pós-validação estrutural em modo --apply
      let postChecks = null;
      if (!isDryRun) {
        const [vecCheck] = await client`
          SELECT format_type(a.atttypid, a.atttypmod) AS formatted_type
          FROM pg_attribute a
          JOIN pg_class c ON c.oid = a.attrelid
          JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public'
            AND c.relname = 'acervo_chunks'
            AND a.attname = 'embedding'
            AND NOT a.attisdropped;
        `;
        if (
          vecCheck?.formatted_type !== 'vector(1536)' &&
          vecCheck?.formatted_type !== 'extensions.vector(1536)'
        ) {
          throw new Error(`Falha pós-migração: embedding esperado vector(1536), obtido ${vecCheck?.formatted_type}.`);
        }

        // Valida ausência do erro 42804 em public.vw_simulados_evolucao
        await client`SELECT * FROM public.vw_simulados_evolucao LIMIT 1;`;

        // Valida os 5 gêneros UECE
        const [genCheck] = await client`SELECT count(*)::int AS total FROM public.generos;`;
        if (genCheck?.total < 5) {
          throw new Error(`Falha pós-migração: esperado >= 5 gêneros UECE, obtido ${genCheck?.total}.`);
        }

        // Valida roles criadas sem superuser e sem bypassrls
        const roles = await client`
          SELECT rolname, rolcanlogin, rolsuper, rolbypassrls
          FROM pg_roles
          WHERE rolname IN ('medicina_app', 'medicina_auth', 'medicina_worker', 'medicina_anon')
          ORDER BY rolname;
        `;
        for (const r of roles) {
          if (r.rolsuper || r.rolbypassrls) {
            throw new Error(`VIOLAÇÃO DE SEGURANÇA: role ${r.rolname} possui superuser ou bypassrls!`);
          }
        }

        postChecks = {
          embeddingType: vecCheck.formatted_type,
          vwSimuladosEvolucaoOk: true,
          generosCount: genCheck.total,
          rolesCount: roles.length,
        };
      }

      return {
        total: manifest.length,
        appliedCount: applied.length,
        skippedCount: skipped.length,
        pendingCount: pending.length,
        bucketReady,
        postChecks,
      };
    } finally {
      if (!isDryRun) {
        try {
          await client`SELECT pg_advisory_unlock(${PRODUCTION_ADVISORY_LOCK_ID});`;
        } catch {
          // ignora erro secundário de unlock
        }
      }
    }
  } finally {
    if (typeof client.release === 'function') {
      client.release();
    }
  }
}

function buildSslOptions() {
  const caEnvPath = process.env.SUPABASE_SSL_CA || process.env.PGSSLROOTCERT;
  const defaultCaPath = path.join(os.homedir(), 'Downloads', 'prod-ca-2021.crt');
  const targetCaPath = caEnvPath ? path.resolve(caEnvPath.replace(/^~(?=$|\/|\\)/, os.homedir())) : defaultCaPath;
  if (fs.existsSync(targetCaPath)) {
    const caContent = fs.readFileSync(targetCaPath, 'utf8');
    return { rejectUnauthorized: true, ca: [...tls.rootCertificates, caContent] };
  }
  return 'require';
}

async function run() {
  const args = process.argv.slice(2);
  const isCheckDb = args.includes('--check-db');
  const isApply = args.includes('--apply');
  const isDryRun = args.includes('--dry-run') || (!isCheckDb && !isApply);

  console.log('================================================================');
  console.log('MEDICINA 2029 — RUNNER CONTROLADO DE MIGRAÇÕES DE PRODUÇÃO');
  console.log(`Modo: ${isApply ? 'APLICAÇÃO EFETIVA' : isCheckDb ? 'INSPEÇÃO SOMENTE-LEITURA' : 'PRÉ-VALIDAÇÃO OFFLINE'}`);
  console.log('================================================================\n');

  const manifest = validateMigrationsManifest();
  console.log(`📋 Manifesto de Migrações Canônicas Auditado (${manifest.length} arquivos):`);
  manifest.forEach((m) => {
    console.log(`  [${m.ordem}/${manifest.length}] ${m.relativePath}`);
    console.log(`       Bytes: ${m.sizeBytes} | SHA-256: ${m.sha256.substring(0, 16)}...`);
  });

  if (isDryRun) {
    console.log('\n✅ Pré-validação estática offline concluída com 100% de sucesso.');
    console.log('ℹ️  Nenhuma sintaxe inválida "CREATE ROLE IF NOT EXISTS" encontrada. Zero chamadas de rede.');
    return;
  }

  if (process.env.CONFIRM_PRODUCTION_MIGRATIONS !== 'true') {
    console.error('\n❌ Execução remota bloqueada: CONFIRM_PRODUCTION_MIGRATIONS=true é obrigatório.');
    process.exit(1);
  }

  const prodDbUrl = process.env.PRODUCTION_DATABASE_URL || process.env.DATABASE_ADMIN_URL;
  const prodProjectRef = process.env.PRODUCTION_SUPABASE_PROJECT_REF;

  assertProductionTargetSafety(prodDbUrl, prodProjectRef);
  console.log('🔒 Travas de segurança de ambiente e permissões aprovadas.');

  const { default: postgres } = await import('postgres');
  const sql = postgres(prodDbUrl, {
    max: 1,
    connect_timeout: 20,
    idle_timeout: 10,
    ssl: buildSslOptions(),
  });

  try {
    const summary = await executeProductionMigrations({
      sql,
      manifest,
      isDryRun: !isApply,
      logger: console.log,
    });
    console.log('\n================================================================');
    console.log(
      `📊 RESUMO: Total=${summary.total} | Aplicadas=${summary.appliedCount} | Puladas=${summary.skippedCount} | Pendentes=${summary.pendingCount}`
    );
    if (summary.postChecks) {
      console.log(`✅ Pós-validação: embedding=${summary.postChecks.embeddingType}, vw_simulados_evolucao=OK, generos=${summary.postChecks.generosCount}, roles=${summary.postChecks.rolesCount}`);
    }
    console.log('================================================================');
  } finally {
    await sql.end({ timeout: 5 });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run().catch((err) => {
    console.error('❌ Erro na execução:', err.message);
    process.exit(1);
  });
}
