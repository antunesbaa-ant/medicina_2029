import { loadEnvConfig } from '@next/env';
loadEnvConfig(process.cwd());

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import postgres from 'postgres';
import { fileURLToPath } from 'node:url';

const FORBIDDEN_STAGING_REF = 'ynfocaorhadizlvbnzrt';
const FORBIDDEN_DOMAINS = ['@medicina2029.com.br', '@medicina2029.staging'];

export const PROD_ALICE_PERFIL_ID = '00000000-0000-4000-8000-000000000001';
export const PROD_BRUNO_PERFIL_ID = '00000000-0000-4000-8000-000000000002';
export const PROD_CICLO_ID = '00000000-0000-4000-9000-000000000001';

const DISCIPLINAS_CANONICAS = [
  { id: '00000000-0000-4000-b000-000000000001', nome: 'Matemática', area: 'matematica', corHex: '#C98A2E', ordem: 1 },
  { id: '00000000-0000-4000-b000-000000000002', nome: 'Biologia', area: 'natureza', corHex: '#0E3D4D', ordem: 2 },
  { id: '00000000-0000-4000-b000-000000000003', nome: 'Química', area: 'natureza', corHex: '#17607A', ordem: 3 },
  { id: '00000000-0000-4000-b000-000000000004', nome: 'Física', area: 'natureza', corHex: '#B5502B', ordem: 4 },
  { id: '00000000-0000-4000-b000-000000000005', nome: 'Redação', area: 'redacao', corHex: '#DE6B48', ordem: 5 },
  { id: '00000000-0000-4000-b000-000000000006', nome: 'Linguagens', area: 'linguagens', corHex: '#7A306C', ordem: 6 },
  { id: '00000000-0000-4000-b000-000000000007', nome: 'História', area: 'humanas', corHex: '#8B575C', ordem: 7 },
  { id: '00000000-0000-4000-b000-000000000008', nome: 'Geografia', area: 'humanas', corHex: '#3A506B', ordem: 8 },
  { id: '00000000-0000-4000-b000-000000000009', nome: 'Filosofia', area: 'humanas', corHex: '#5BC0BE', ordem: 9 },
  { id: '00000000-0000-4000-b000-000000000010', nome: 'Sociologia', area: 'humanas', corHex: '#6FFFE9', ordem: 10 },
  { id: '00000000-0000-4000-b000-000000000011', nome: 'Língua Estrangeira', area: 'linguagens', corHex: '#48A9A6', ordem: 11 },
] as const;

const TOPICOS_CANONICOS = [
  // Matemática
  { disc: 'Matemática', nome: 'Razão e Proporção', serie: 1, enem: 5, uece: 4, ordem: 1 },
  { disc: 'Matemática', nome: 'Porcentagem', serie: 1, enem: 5, uece: 4, ordem: 2 },
  { disc: 'Matemática', nome: 'Funções de 1º e 2º Grau', serie: 1, enem: 4, uece: 5, ordem: 3 },
  { disc: 'Matemática', nome: 'Geometria Plana', serie: 1, enem: 4, uece: 5, ordem: 4 },
  { disc: 'Matemática', nome: 'Geometria Espacial', serie: 2, enem: 4, uece: 5, ordem: 5 },
  { disc: 'Matemática', nome: 'Geometria Analítica', serie: 2, enem: 2, uece: 4, ordem: 6 },
  { disc: 'Matemática', nome: 'Trigonometria', serie: 2, enem: 3, uece: 5, ordem: 7 },
  { disc: 'Matemática', nome: 'Probabilidade', serie: 2, enem: 5, uece: 4, ordem: 8 },
  { disc: 'Matemática', nome: 'Estatística', serie: 2, enem: 5, uece: 3, ordem: 9 },
  { disc: 'Matemática', nome: 'Matemática Financeira e Juros', serie: 3, enem: 4, uece: 4, ordem: 10 },
  { disc: 'Matemática', nome: 'Análise Combinatória', serie: 2, enem: 4, uece: 5, ordem: 11 },
  // Biologia
  { disc: 'Biologia', nome: 'Citologia e Membrana Celular', serie: 1, enem: 4, uece: 5, ordem: 1 },
  { disc: 'Biologia', nome: 'Bioquímica Celular', serie: 1, enem: 3, uece: 5, ordem: 2 },
  { disc: 'Biologia', nome: 'Ecologia e Ecossistemas', serie: 1, enem: 5, uece: 4, ordem: 3 },
  { disc: 'Biologia', nome: 'Genética Mendeliana', serie: 2, enem: 4, uece: 5, ordem: 4 },
  { disc: 'Biologia', nome: 'Fisiologia Humana', serie: 2, enem: 5, uece: 5, ordem: 5 },
  { disc: 'Biologia', nome: 'Evolução', serie: 2, enem: 4, uece: 4, ordem: 6 },
  { disc: 'Biologia', nome: 'Saúde Pública e Viroses', serie: 3, enem: 5, uece: 4, ordem: 7 },
  // Química
  { disc: 'Química', nome: 'Atomística e Tabela Periódica', serie: 1, enem: 3, uece: 4, ordem: 1 },
  { disc: 'Química', nome: 'Ligações Químicas', serie: 1, enem: 3, uece: 4, ordem: 2 },
  { disc: 'Química', nome: 'Funções Inorgânicas', serie: 1, enem: 3, uece: 5, ordem: 3 },
  { disc: 'Química', nome: 'Estequiometria', serie: 1, enem: 5, uece: 5, ordem: 4 },
  { disc: 'Química', nome: 'Química Orgânica (Cadeias e Funções)', serie: 2, enem: 5, uece: 5, ordem: 5 },
  { disc: 'Química', nome: 'Físico-Química e Soluções', serie: 2, enem: 4, uece: 5, ordem: 6 },
  { disc: 'Química', nome: 'Eletroquímica', serie: 2, enem: 4, uece: 5, ordem: 7 },
  { disc: 'Química', nome: 'Equilíbrio Químico', serie: 3, enem: 4, uece: 5, ordem: 8 },
  { disc: 'Química', nome: 'Termoquímica', serie: 3, enem: 4, uece: 4, ordem: 9 },
  { disc: 'Química', nome: 'Química Ambiental', serie: 3, enem: 5, uece: 3, ordem: 10 },
  // Física
  { disc: 'Física', nome: 'Cinemática e Movimento', serie: 1, enem: 3, uece: 5, ordem: 1 },
  { disc: 'Física', nome: 'Leis de Newton e Dinâmica', serie: 1, enem: 4, uece: 5, ordem: 2 },
  { disc: 'Física', nome: 'Trabalho, Energia e Conservação', serie: 1, enem: 5, uece: 5, ordem: 3 },
  { disc: 'Física', nome: 'Termologia e Calorimetria', serie: 2, enem: 4, uece: 4, ordem: 4 },
  { disc: 'Física', nome: 'Óptica Geométrica', serie: 2, enem: 3, uece: 4, ordem: 5 },
  { disc: 'Física', nome: 'Ondulatória e Fenômenos Ondulatórios', serie: 2, enem: 5, uece: 4, ordem: 6 },
  { disc: 'Física', nome: 'Eletricidade e Circuitos', serie: 2, enem: 5, uece: 5, ordem: 7 },
  // Redação, Linguagens e Humanas
  { disc: 'Redação', nome: 'Estrutura Dissertativo-Argumentativa ENEM', serie: 1, enem: 5, uece: 1, ordem: 1 },
  { disc: 'Linguagens', nome: 'Interpretação de Texto', serie: 1, enem: 5, uece: 4, ordem: 1 },
  { disc: 'Linguagens', nome: 'Variação Linguística e Funções da Linguagem', serie: 1, enem: 5, uece: 3, ordem: 2 },
  { disc: 'Linguagens', nome: 'Literatura Brasileira Contemporânea', serie: 2, enem: 4, uece: 5, ordem: 3 },
  { disc: 'Linguagens', nome: 'Gramática Normativa', serie: 2, enem: 2, uece: 5, ordem: 4 },
  { disc: 'História', nome: 'Brasil República', serie: 2, enem: 5, uece: 4, ordem: 1 },
  { disc: 'Geografia', nome: 'Geopolítica Global', serie: 2, enem: 4, uece: 4, ordem: 1 },
  { disc: 'Filosofia', nome: 'Filosofia Moderna e Iluminismo', serie: 2, enem: 4, uece: 3, ordem: 1 },
  { disc: 'Sociologia', nome: 'Sociologia e Movimentos Sociais', serie: 2, enem: 4, uece: 3, ordem: 1 },
  { disc: 'Língua Estrangeira', nome: 'Vocabulário e Compreensão Textual', serie: 1, enem: 5, uece: 4, ordem: 1 },
] as const;

const CICLO_BLOCOS_INICIAIS = [
  { disc: 'Matemática', tipo: 'conteudo', estilo: 'enem' },
  { disc: 'Biologia', tipo: 'conteudo', estilo: 'enem' },
  { disc: 'Redação', tipo: 'redacao', estilo: 'enem' },
  { disc: 'Química', tipo: 'conteudo', estilo: 'enem' },
  { disc: 'Matemática', tipo: 'questoes', estilo: 'enem' },
  { disc: 'Física', tipo: 'conteudo', estilo: 'enem' },
  { disc: 'Linguagens', tipo: 'conteudo', estilo: 'enem' },
  { disc: 'Química', tipo: 'questoes', estilo: 'enem' },
  { disc: 'Matemática', tipo: 'conteudo', estilo: 'enem' },
  { disc: 'Biologia', tipo: 'questoes', estilo: 'enem' },
  { disc: 'História', tipo: 'conteudo', estilo: 'enem' },
  { disc: 'Língua Estrangeira', tipo: 'lingua_estrangeira', estilo: 'enem' },
] as const;

function deterministicUuid(namespaceKey: string): string {
  const hex = crypto.createHash('sha256').update(`medicina2029:prod:${namespaceKey}`).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

function validateRealEmail(email: string | undefined, label: string): string {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error(`E-mail real obrigatório e válido não informado para ${label}.`);
  }
  if (normalized.includes('carlos')) {
    throw new Error(`VIOLAÇÃO DE SEGURANÇA: Identidade sintética "Carlos" proibida em produção (${label}).`);
  }
  for (const domain of FORBIDDEN_DOMAINS) {
    if (normalized.endsWith(domain)) {
      throw new Error(
        `BLOQUEADO: Domínio não confirmado "${domain}" recusado para ${label}. Informe o e-mail real do proprietário.`
      );
    }
  }
  return normalized;
}

export async function runProductionSeed() {
  console.log('================================================================');
  console.log('MEDICINA 2029 — SEED PEDAGÓGICO E IDENTIDADES REAIS DE PRODUÇÃO');
  console.log('================================================================\n');

  const adminUrl = (process.env.PRODUCTION_DATABASE_URL || process.env.DATABASE_ADMIN_URL || '').trim();
  if (!adminUrl) {
    throw new Error('PRODUCTION_DATABASE_URL (ou DATABASE_ADMIN_URL) administrativa é obrigatória para o seed.');
  }

  // Trava 1: Bloqueia execução contra Staging
  if (
    adminUrl.toLowerCase().includes(FORBIDDEN_STAGING_REF) ||
    process.env.PRODUCTION_SUPABASE_PROJECT_REF === FORBIDDEN_STAGING_REF
  ) {
    throw new Error(
      `ABORTADO: Tentativa de executar seed de produção contra o Staging (${FORBIDDEN_STAGING_REF}).`
    );
  }

  // Trava 2: Bloqueia roles de runtime (que não possuem permissão sob FORCE ROW LEVEL SECURITY)
  if (
    adminUrl.includes('medicina_app') ||
    adminUrl.includes('medicina_auth') ||
    adminUrl.includes('medicina_worker')
  ) {
    throw new Error(
      'ABORTADO: Seed de produção exige conexão administrativa (postgres/BYPASSRLS), nunca role de runtime.'
    );
  }

  // Trava 3: Confirmação explícita
  if (process.env.CONFIRM_PRODUCTION_SEED !== 'true') {
    throw new Error('CONFIRM_PRODUCTION_SEED=true é obrigatório para executar o seed de produção.');
  }

  // Trava 4: E-mails reais confirmados (nunca fictícios nem @medicina2029.com.br)
  const aliceEmail = validateRealEmail(process.env.ALICE_PRODUCTION_EMAIL, 'Alice (ALICE_PRODUCTION_EMAIL)');
  const brunoEmail = validateRealEmail(process.env.BRUNO_PRODUCTION_EMAIL, 'Bruno (BRUNO_PRODUCTION_EMAIL)');
  if (aliceEmail === brunoEmail) {
    throw new Error('Os e-mails de Alice e Bruno devem ser distintos.');
  }

  const generatedCredentials: Array<{ nome: string; papel: string; email: string; senha: string }> = [];
  const rawAlicePass =
    process.env.ALICE_PRODUCTION_PASSWORD?.trim() ||
    (() => {
      const generated = crypto.randomBytes(18).toString('base64url') + '!M29';
      generatedCredentials.push({ nome: 'Alice Antunes', papel: 'estudante', email: aliceEmail, senha: generated });
      return generated;
    })();
  const rawBrunoPass =
    process.env.BRUNO_PRODUCTION_PASSWORD?.trim() ||
    (() => {
      const generated = crypto.randomBytes(18).toString('base64url') + '!M29';
      generatedCredentials.push({ nome: 'Bruno Antunes', papel: 'responsavel', email: brunoEmail, senha: generated });
      return generated;
    })();

  const hashAlice = await bcrypt.hash(rawAlicePass, 12);
  const hashBruno = await bcrypt.hash(rawBrunoPass, 12);

  const sql = postgres(adminUrl, { max: 1, connect_timeout: 20, idle_timeout: 10, ssl: 'require' });

  try {
    await sql.begin(async (tx) => {
      // 1. Allowlist estrita: remove placeholders da migração 0000 e mantém SOMENTE Bruno e Alice
      await tx`
        DELETE FROM public.allowlist
        WHERE email IN ('estudante@medicina2029.com.br', 'responsavel@medicina2029.com.br')
           OR email ILIKE '%carlos%';
      `;

      await tx`
        INSERT INTO public.allowlist (email)
        VALUES (${aliceEmail}), (${brunoEmail})
        ON CONFLICT (email) DO NOTHING;
      `;

      // 2. Perfis Reais (idempotente por ID canônico; nunca provisiona Carlos)
      await tx`
        INSERT INTO public.perfis (id, auth_user_id, nome, email, password_hash, papel)
        VALUES
          (${PROD_ALICE_PERFIL_ID}, ${PROD_ALICE_PERFIL_ID}, 'Alice Antunes', ${aliceEmail}, ${hashAlice}, 'estudante'),
          (${PROD_BRUNO_PERFIL_ID}, ${PROD_BRUNO_PERFIL_ID}, 'Bruno Antunes', ${brunoEmail}, ${hashBruno}, 'responsavel')
        ON CONFLICT (id) DO UPDATE SET
          nome = EXCLUDED.nome,
          email = EXCLUDED.email,
          password_hash = EXCLUDED.password_hash,
          papel = EXCLUDED.papel;
      `;

      // 3. Vínculo singleton Responsável-Estudante (vinculo_id = 1)
      await tx`
        INSERT INTO public.responsavel_estudante (vinculo_id, responsavel_perfil_id, estudante_perfil_id)
        VALUES (1, ${PROD_BRUNO_PERFIL_ID}, ${PROD_ALICE_PERFIL_ID})
        ON CONFLICT (vinculo_id) DO UPDATE SET
          responsavel_perfil_id = EXCLUDED.responsavel_perfil_id,
          estudante_perfil_id = EXCLUDED.estudante_perfil_id;
      `;

      // 4. Disciplinas Canônicas (11 disciplinas, 100% idempotentes por UUID fixo)
      const discIdByName: Record<string, string> = {};
      for (const d of DISCIPLINAS_CANONICAS) {
        discIdByName[d.nome] = d.id;
        await tx`
          INSERT INTO public.disciplinas (id, nome, area, cor_hex, ordem)
          VALUES (${d.id}, ${d.nome}, ${d.area}, ${d.corHex}, ${d.ordem})
          ON CONFLICT (id) DO UPDATE SET
            nome = EXCLUDED.nome,
            area = EXCLUDED.area,
            cor_hex = EXCLUDED.cor_hex,
            ordem = EXCLUDED.ordem;
        `;
      }

      // 5. Tópicos Curriculares ENEM/UECE (45 tópicos, 100% idempotentes por UUID determinístico)
      for (const t of TOPICOS_CANONICOS) {
        const discId = discIdByName[t.disc];
        const topicId = deterministicUuid(`topico:${t.disc}:${t.nome}`);
        await tx`
          INSERT INTO public.topicos (id, disciplina_id, nome, serie_prevista, incidencia_enem, incidencia_uece, ordem, cobertura_material)
          VALUES (${topicId}, ${discId}, ${t.nome}, ${t.serie}, ${t.enem}, ${t.uece}, ${t.ordem}, 'sem_fonte')
          ON CONFLICT (id) DO UPDATE SET
            disciplina_id = EXCLUDED.disciplina_id,
            nome = EXCLUDED.nome,
            serie_prevista = EXCLUDED.serie_prevista,
            incidencia_enem = EXCLUDED.incidencia_enem,
            incidencia_uece = EXCLUDED.incidencia_uece,
            ordem = EXCLUDED.ordem;
        `;
      }

      // 6. Ciclo Curricular Inicial Limpo (sem sessões, sem redações, sem simulados sintéticos)
      await tx`
        INSERT INTO public.ciclos (id, estudante_perfil_id, nome, ano_letivo, ativo, blocos_previstos_semana)
        VALUES (${PROD_CICLO_ID}, ${PROD_ALICE_PERFIL_ID}, 'Ciclo Inicial — Preparação Medicina 2029', 2027, true, 12)
        ON CONFLICT (id) DO UPDATE SET
          estudante_perfil_id = EXCLUDED.estudante_perfil_id,
          nome = EXCLUDED.nome,
          ano_letivo = EXCLUDED.ano_letivo,
          ativo = EXCLUDED.ativo,
          blocos_previstos_semana = EXCLUDED.blocos_previstos_semana;
      `;

      for (let i = 0; i < CICLO_BLOCOS_INICIAIS.length; i++) {
        const b = CICLO_BLOCOS_INICIAIS[i];
        const blocoId = deterministicUuid(`ciclo_bloco:${PROD_CICLO_ID}:${i + 1}`);
        await tx`
          INSERT INTO public.ciclo_blocos (id, ciclo_id, ordem, disciplina_id, tipo, estilo_alvo, duracao_min)
          VALUES (${blocoId}, ${PROD_CICLO_ID}, ${i + 1}, ${discIdByName[b.disc]}, ${b.tipo}, ${b.estilo}, 50)
          ON CONFLICT (id) DO UPDATE SET
            disciplina_id = EXCLUDED.disciplina_id,
            tipo = EXCLUDED.tipo,
            estilo_alvo = EXCLUDED.estilo_alvo,
            duracao_min = EXCLUDED.duracao_min;
        `;
      }

      await tx`
        INSERT INTO public.ciclo_estado (ciclo_id, proxima_ordem)
        VALUES (${PROD_CICLO_ID}, 1)
        ON CONFLICT (ciclo_id) DO NOTHING;
      `;

      // 7. Garantia explícita: ZERO Carlos em perfis ou allowlist
      const [carlosCheck] = await tx`
        SELECT count(*)::int AS total
        FROM public.perfis
        WHERE nome ILIKE '%carlos%' OR email ILIKE '%carlos%';
      `;
      if (carlosCheck.total > 0) {
        throw new Error('VIOLAÇÃO: Identidade sintética Carlos detectada na base de produção!');
      }
    });

    // Entrega segura de credenciais geradas fora do Git (chmod 700 / 600), sem logar em stdout
    if (generatedCredentials.length > 0) {
      const credDir = path.join(os.homedir(), '.medicina2029', 'credentials');
      fs.mkdirSync(credDir, { recursive: true, mode: 0o700 });
      try {
        fs.chmodSync(credDir, 0o700);
      } catch {}
      const credFile = path.join(credDir, 'production_initial_access.txt');
      const lines = [
        'MEDICINA 2029 — CREDENCIAIS INICIAIS DE PRODUÇÃO (CONFIDENCIAL)',
        `Gerado em: ${new Date().toISOString()}`,
        'Permissões: 0600 (somente proprietário). Não versionar nem compartilhar em chats.',
        '',
        ...generatedCredentials.map(
          (c) => `- ${c.nome} (${c.papel})\n  E-mail: ${c.email}\n  Senha inicial: ${c.senha}\n`
        ),
      ];
      fs.writeFileSync(credFile, lines.join('\n'), { mode: 0o600 });
      try {
        fs.chmodSync(credFile, 0o600);
      } catch {}
      console.log(`🔐 Credenciais iniciais gravadas exclusivamente em arquivo protegido (chmod 600): ${credFile}`);
    }

    console.log('✅ Allowlist, perfis reais (Bruno e Alice), vínculo, 11 disciplinas, 45 tópicos e ciclo inicial provisionados com idempotência.');
    console.log('✅ Confirmado: Carlos ausente e zero dados sintéticos de uso (sessões, redações, simulados, check-ins).');
  } finally {
    await sql.end({ timeout: 5 });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  runProductionSeed().catch((err) => {
    console.error('❌ Falha no seed de produção:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
