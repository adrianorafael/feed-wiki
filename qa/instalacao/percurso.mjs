/** O percurso da instalação, com o app já subindo na PORTA_APP (ver rodar.sh): do primeiro administrador ao artigo público. */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import postgres from 'postgres';
import { subirSupabase } from './supabase-falso.mjs';

const exigir = createRequire(import.meta.url);
const { chromium } = (() => { for (const p of ['playwright', '@playwright/test', '/opt/node22/lib/node_modules/playwright']) { try { return exigir(p); } catch { /* tenta o próximo */ } } throw new Error('Instale o Playwright: npm i -g playwright'); })();
const { PORTA_APP, PORTA_PG, PORTA_AUTH, SOCKET_DO_BANCO, REGISTRO_DO_APP, FEEDWIKI_BANCO_URL } = process.env;
const BASE = `http://localhost:${PORTA_APP}`;
const ADMIN = 'ana@exemplo.com.br', EDITOR = 'rui@exemplo.com.br', FORA = 'estranho@exemplo.com.br';
const dono = postgres({ host: SOCKET_DO_BANCO, port: Number(PORTA_PG), user: 'supabase_admin', database: 'postgres', max: 2 });
const auth = await subirSupabase({ porta: Number(PORTA_AUTH), sql: dono });
const navegador = await chromium.launch();
const problemas = [];
let feitos = 0;
const certo = (ok, nome) => { if (!ok) throw new Error(nome); feitos++; };
const esperar = async (f, nome) => { for (let i = 0; i < 80; i++) { const v = await f(); if (v) return v; await new Promise((r) => setTimeout(r, 100)); } throw new Error(`esperei demais: ${nome}`); };
async function abrir() {
  const c = await navegador.newContext({ baseURL: BASE, viewport: { width: 1280, height: 900 } });
  c.setDefaultTimeout(10_000);
  const p = await c.newPage();
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('404')) problemas.push(`${p.url()}: ${m.text().slice(0, 200)}`); });
  p.on('pageerror', (e) => problemas.push(`${p.url()}: ${e.message}`));
  return p;
}
async function pedir(p, email, volta = '/') {
  await p.goto(`/entrar?volta=${encodeURIComponent(volta)}`);
  await p.getByLabel('E-mail').fill(email);
  await p.getByRole('button', { name: 'Receber código' }).click();
  await p.getByLabel('Código').waitFor();
}
async function entrar(p, email, volta) {
  await pedir(p, email, volta);
  await p.getByLabel('Código').fill(await esperar(() => auth.codigos.get(email), 'código'));
  await p.getByRole('button', { name: 'Entrar', exact: true }).click();
  await p.waitForURL((u) => u.pathname !== '/entrar');
}
try {
  await esperar(() => fetch(`${BASE}/api/saude`).then((r) => r.ok, () => false), 'app');
  const criar = () => spawnSync('node', ['scripts/primeiro-administrador.mjs', 'Ana Souza', ADMIN], { env: { PATH: process.env.PATH, FEEDWIKI_BANCO_URL }, encoding: 'utf8' });
  certo(criar().status === 0, 'o script cria o primeiro administrador'); certo(criar().status === 1, 'e só o primeiro');

  const ana = await abrir();
  await ana.goto('/meu-trabalho');
  certo(new URL(ana.url()).pathname === '/entrar', 'página de conta manda entrar');
  certo(await ana.getByText('Demonstração com dados fictícios').count() === 0, 'sem faixa de demonstração');
  await pedir(ana, FORA);
  await new Promise((r) => setTimeout(r, 400));
  certo(auth.contagem.otp === 0, 'e-mail de fora não recebe código, e a tela é a mesma');
  await pedir(ana, ADMIN); await esperar(() => auth.codigos.has(ADMIN), 'código');
  await ana.getByLabel('Código').fill('000000'); await ana.getByRole('button', { name: 'Entrar', exact: true }).click();
  certo(await ana.getByText('Código errado ou vencido.', { exact: false }).waitFor().then(() => true), 'código errado');
  await entrar(ana, ADMIN, '/administracao/espacos');
  certo(new URL(ana.url()).pathname === '/administracao/espacos', 'a volta leva à página pedida');

  await ana.getByRole('button', { name: 'Criar espaço' }).first().click();
  await ana.getByLabel('Nome').fill('Central'); await ana.getByLabel(/público/i).check(); await ana.getByRole('button', { name: 'Salvar' }).click();
  await ana.getByRole('button', { name: 'Equipe de Central' }).waitFor();
  await ana.goto('/administracao/pessoas'); await ana.getByRole('button', { name: 'Cadastrar pessoa' }).click();
  await ana.getByLabel('Nome').fill('Rui Lima'); await ana.getByLabel('E-mail de trabalho').fill(EDITOR); await ana.getByRole('button', { name: 'Salvar' }).click();
  await ana.getByText('Rui Lima').first().waitFor();
  await ana.goto('/administracao/espacos'); await ana.getByRole('button', { name: 'Equipe de Central' }).click();
  await ana.getByLabel('Incluir pessoa').selectOption({ label: 'Rui Lima' }); await ana.getByRole('button', { name: 'Incluir', exact: true }).click();
  await ana.getByLabel('O que Rui Lima pode fazer').selectOption('editor'); await ana.getByText('Equipe atualizada', { exact: false }).first().waitFor().catch(() => {});

  const rui = await abrir();
  // Token curto: o proxy precisa renovar a sessão no meio do caminho.
  auth.perfil.set(EDITOR, { segundos: 60 });
  await entrar(rui, EDITOR, '/escrever-artigo');
  const antes = auth.contagem.token;
  await rui.getByLabel('Título').fill('Como falar com a Central'); await rui.getByRole('button', { name: 'Criar rascunho' }).click();
  await rui.waitForURL(/KB-0000001\/editar/);
  await rui.locator('.editor-texto').click(); await rui.keyboard.press('Control+End'); await rui.keyboard.type('Ligue no ramal 100.');
  await rui.getByRole('button', { name: 'Publicar' }).click(); await rui.getByLabel('Quem lê').selectOption('publico');
  await rui.getByRole('button', { name: 'Publicar na internet' }).click(); await rui.waitForURL(/KB-0000001$/);
  certo(auth.contagem.token > antes, 'a sessão renova sozinha');

  const visita = await abrir();
  await visita.goto('/artigos/KB-0000001');
  certo(await visita.getByText('Ligue no ramal 100.').count() === 1, 'visitante lê o artigo público');
  certo((await visita.content()).includes('Rui Lima') === false, 'e não vê o nome de quem escreveu');

  await ana.goto('/administracao/pessoas'); await ana.getByRole('button', { name: 'Editar Rui Lima' }).click();
  await ana.getByRole('checkbox').uncheck(); await ana.getByRole('button', { name: 'Salvar' }).click(); await ana.getByRole('dialog').waitFor({ state: 'detached' });
  await rui.goto('/meu-trabalho');
  certo(new URL(rui.url()).pathname === '/entrar', 'desativar tira o acesso na hora');
  await ana.goto('/auditoria?selos=conferir');
  certo(await ana.getByText('Nenhuma foi alterada depois de gravada.', { exact: false }).count() === 1, 'selos conferem');
  await ana.goto('/'); await ana.getByRole('button', { name: /Sair/ }).click();
  await esperar(async () => { await ana.goto('/meu-trabalho'); return new URL(ana.url()).pathname === '/entrar'; }, 'sair encerra a sessão');
  certo(auth.contagem.logout > 0, 'sair avisa o Supabase'); certo(auth.inesperados.length === 0, `o app só chama o que imitamos: ${auth.inesperados}`);
  const [l] = await dono`select count(*)::int n from wiki.pessoas where usuario_id is not null`; certo(l.n === 1, 'desativar também desfaz a ligação com o login');
  const registro = readFileSync(REGISTRO_DO_APP, 'utf8');
  certo(!/@exemplo\.com\.br|eyJ/.test(registro), 'nem e-mail nem token no registro do app');
  certo(problemas.length === 0, `console limpo: ${problemas.join('\n')}`);
  console.log(`ok ${feitos} conferências`);
} catch (e) { console.error(`FALHOU: ${e.message}\n${problemas.join('\n')}`); process.exitCode = 1; }
finally { await navegador.close(); auth.parar(); await dono.end({ timeout: 1 }); }
