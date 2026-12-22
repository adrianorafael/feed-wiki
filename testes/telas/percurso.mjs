/**
 * Percorre o app de demonstração num navegador de verdade. Sobe o próprio
 * servidor, a partir do `npm run build`, e falha em erro de console, violação
 * da CSP, rolagem lateral ou passo que não funciona.
 * Uso: npm run test:telas     FOTOS=pasta guarda as telas.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const achar = () => { for (const p of ['playwright', '@playwright/test', '/opt/node22/lib/node_modules/playwright']) { try { return createRequire(import.meta.url)(p); } catch { /* tenta o próximo */ } } throw new Error('Instale o Playwright: npm i -g playwright'); };
const { chromium } = achar();
const PORTA = process.env.PORTA ?? '3199';
const URL_BASE = `http://localhost:${PORTA}`;
const fotos = process.env.FOTOS;
if (fotos) mkdirSync(fotos, { recursive: true });
const servidor = spawn('node_modules/.bin/next', ['start', '-p', PORTA], { env: { ...process.env, FEEDWIKI_MODO: 'demonstracao', FEEDWIKI_FEEDSM_URL: 'https://feedsm.exemplo.com.br' }, stdio: 'ignore' });
const falhas = [];
let passos = 0;
const conferir = (ok, nome) => { passos++; if (!ok) { falhas.push(nome); console.error(`FALHOU  ${nome}`); } };

const navegador = await chromium.launch();
async function abrir(quem, { largura = 1280, altura = 900, tema = 'light', toque = false } = {}) {
  const c = await navegador.newContext({ viewport: { width: largura, height: altura }, colorScheme: tema, hasTouch: toque, baseURL: URL_BASE, permissions: ['clipboard-read', 'clipboard-write'] });
  c.setDefaultTimeout(8_000);
  await c.addCookies([{ name: 'feed-wiki-pessoa', value: quem, url: URL_BASE }]);
  const p = await c.newPage();
  const esperados = new Set();
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !(m.text().includes('404') && esperados.has('404'))) falhas.push(`console em ${p.url()}: ${m.text().slice(0, 200)}`); });
  p.on('pageerror', (e) => falhas.push(`erro em ${p.url()}: ${e.message.slice(0, 200)}`));
  p.esperar404 = () => esperados.add('404');
  p.ir = async (u) => { const r = await p.goto(u, { waitUntil: 'networkidle' }); return r.status(); };
  return p;
}
const ve = (p, t, o) => p.getByText(t, o).first().waitFor().then(() => true, () => false);
const texto = (p) => p.locator('.editor-texto');

async function telas(largura, tema) {
  const p = await abrir('marina', { largura, tema, altura: largura < 700 ? 780 : 900, toque: largura < 700 });
  const lista = ['/', '/buscar', '/buscar?termo=vpn', '/buscar?termo=nada-disso', '/espacos', '/espacos/atendimento', '/espacos/infraestrutura?estado=rascunho', '/artigos/KB-0000001', '/artigos/KB-0000004', '/artigos/KB-0000004?ver=atual', '/artigos/KB-0000001/editar', '/artigos/KB-0000004/historico', '/artigos/KB-0000004/historico/3', '/artigos/KB-0000004/historico/3?ver=texto', '/escrever-artigo', '/meu-trabalho', '/auditoria', '/auditoria?selos=conferir', '/administracao/pessoas', '/administracao/espacos', '/administracao/integracoes', '/ajuda'];
  for (const u of lista) {
    conferir(await p.ir(u) === 200, `${largura} ${u} responde 200`);
    const sobra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    conferir(sobra <= 0, `${largura} ${u} sem rolagem lateral (${sobra})`);
    conferir(await p.locator('h1').count() === 1 || u.endsWith('/editar'), `${largura} ${u} com um h1`);
    if (fotos) await p.screenshot({ path: `${fotos}/${largura}-${tema}${u.replace(/\W+/g, '_')}.png`, fullPage: true });
  }
  await p.context().close();
}

async function escrever() {
  const p = await abrir('rafael');
  await p.ir('/escrever-artigo');
  await p.getByRole('button', { name: 'Criar rascunho' }).click();
  conferir(await ve(p, 'O título precisa de 3 letras ou mais.'), 'título curto mostra o erro no campo');
  await p.getByLabel('Título').fill('Trocar o cartucho da impressora');
  await p.getByLabel('Em branco').check();
  await p.getByRole('button', { name: 'Criar rascunho' }).click();
  await p.waitForURL(/\/editar$/);
  const numero = /KB-\d{7}/.exec(p.url())[0];
  await texto(p).click();
  await p.keyboard.type('/passos');
  conferir(await p.getByRole('option', { name: /Passos numerados/ }).isVisible(), 'a barra abre a lista de blocos');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Abra a tampa');
  await p.keyboard.press('Enter');
  await p.keyboard.type('Tire o cartucho **vazio** com cuidado');
  await p.keyboard.press('Alt+Shift+ArrowUp');
  conferir((await texto(p).locator('li').first().textContent())?.startsWith('Tire'), 'o teclado sobe o passo');
  await p.getByRole('button', { name: 'Descer bloco' }).click();
  conferir((await texto(p).locator('li').first().textContent())?.startsWith('Abra'), 'o botão desce o passo');
  await p.keyboard.press('End'); await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
  await p.keyboard.type('/atenção'); await p.keyboard.press('Enter');
  await p.keyboard.type('Não toque no chip.');
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
  await p.keyboard.type('Veja [[fila');
  // Rascunho não é oferecido para citar: só o publicado.
  conferir(await ve(p, 'Nenhum artigo publicado com este assunto'), 'citar avisa quando não acha');
  for (let i = 0; i < 4; i++) await p.keyboard.press('Backspace');
  await p.keyboard.type('vpn');
  await p.getByRole('option', { name: /VPN não conecta/ }).waitFor();
  await p.keyboard.press('Enter');
  await p.keyboard.type('para acesso remoto.');
  if (fotos) await p.screenshot({ path: `${fotos}/editor.png` });
  // Imagem: envia, descreve e entra no texto.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await p.locator('input[type=file]').setInputFiles([{ name: 'tampa.png', mimeType: 'image/png', buffer: png }, { name: 'trava.png', mimeType: 'image/png', buffer: png }]);
  await texto(p).locator('img[src]').nth(1).waitFor();
  for (const d of ['Tampa aberta', 'Trava solta']) { await p.getByLabel('Descrição', { exact: true }).fill(d); await p.getByRole('button', { name: 'Salvar' }).click(); }
  await p.locator('input[type=file]').setInputFiles({ name: 'falsa.png', mimeType: 'image/png', buffer: Buffer.from('<svg onload=alert(1)>') });
  conferir(await ve(p, 'Use PNG, JPEG, GIF ou WebP.'), 'SVG disfarçado de PNG é recusado');
  falhas.splice(0, falhas.length, ...falhas.filter((f) => !f.includes('415')));
  await p.getByLabel('Etiquetas').fill('Impressora, Acesso Remoto');
  await p.getByLabel('O que mudou').fill('Passo a passo');
  await p.keyboard.press('Control+s');
  conferir(await ve(p, /Revisão 2 gravada/), 'Ctrl S grava');
  await p.getByRole('button', { name: 'Markdown', exact: true }).click();
  const md = await p.getByLabel('Texto do artigo em Markdown').inputValue();
  for (const t of ['1. Abra a tampa\n2. Tire o cartucho **vazio** com cuidado', '> [!WARNING]\n> Não toque no chip.', '[VPN não conecta: diagnóstico e correção](/artigos/KB-0000001) para acesso remoto.', '![Tampa aberta](/anexos/', '![Trava solta](/anexos/']) conferir(md.includes(t), `o Markdown tem ${JSON.stringify(t)}\n${md}`);
  await p.getByLabel('Texto do artigo em Markdown').fill(`${md}\n<script>alert(1)</script>\n\n[perigo](javascript:alert(1)) KB-0000006 KB-9999999 INC0001042\n`);
  await p.getByRole('button', { name: 'Mostrar prévia' }).click();
  conferir(await ve(p.locator('.lado-a-lado'), '<script>alert(1)</script>'), 'HTML aparece escrito na prévia');
  conferir(await p.locator('a[href^="javascript"]').count() === 0, 'link javascript não vira link');
  await p.getByRole('button', { name: 'Visual', exact: true }).click();
  conferir(await ve(texto(p), '<script>alert(1)</script>'), 'HTML volta ao visual como bloco próprio');
  let perguntas = 0;
  const ficar = (d) => { perguntas++; void d.dismiss(); };
  p.on('dialog', ficar);
  await p.getByRole('link', { name: 'Ajuda' }).click();
  conferir(p.url().endsWith('/editar') && perguntas === 1, 'sair por link com mudança pergunta antes');
  await p.evaluate(() => history.back()); await p.waitForTimeout(600);
  conferir(p.url().endsWith('/editar') && perguntas === 2 && await texto(p).count() === 1, `voltar no navegador pergunta antes (${perguntas})`);
  await p.getByRole('searchbox', { name: 'Buscar na base' }).fill('vpn'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  conferir(p.url().endsWith('/editar') && perguntas === 3, `buscar pergunta antes (${perguntas})`);
  p.off('dialog', ficar);
  // Sem rede: publicar avisa e deixa tentar de novo.
  await p.context().setOffline(true);
  await p.getByRole('button', { name: 'Publicar' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Publicar' }).click();
  conferir(await ve(p.getByRole('dialog'), /Não deu para gravar/), 'publicar sem rede avisa'); await p.keyboard.press('Escape');
  await p.context().setOffline(false);
  falhas.splice(0, falhas.length, ...falhas.filter((f) => !f.includes('ERR_INTERNET_DISCONNECTED')));
  await p.getByRole('button', { name: 'Publicar' }).click();
  await p.getByLabel('Quem lê').selectOption('contas');
  conferir(await p.getByLabel('Quem lê').locator('option').count() === 2, 'espaço sem público não oferece Público');
  await p.getByRole('dialog').getByRole('button', { name: 'Publicar' }).click();
  await p.waitForURL(new RegExp(`/artigos/${numero}$`));
  await p.locator('.conteudo-artigo img').first().waitFor();
  conferir(await p.locator('.conteudo-artigo img').first().evaluate((i) => i.complete && i.naturalWidth === 1), 'a imagem abre no artigo');
  conferir(await p.locator('.conteudo-artigo a[href="https://feedsm.exemplo.com.br/registros/INC0001042"]').count() === 1, 'INC liga ao FeedSM');
  conferir(await p.locator('.conteudo-artigo a.falta').count() === 1, 'artigo inexistente é marcado');
  conferir((await p.getByText('acesso-remoto').count()) > 0, 'etiqueta normalizada');

  // Quem só lê.
  const clara = await abrir('clara');
  conferir(await clara.ir(`/artigos/${numero}`) === 200, 'quem tem conta lê o publicado');
  conferir(await clara.getByRole('link', { name: 'Editar' }).count() === 0, 'quem lê não vê Editar');
  conferir(await clara.locator('.conteudo-artigo a.falta').count() >= 2, 'rascunho e artigo restrito parecem inexistentes para quem não pode ler');
  await clara.getByRole('button', { name: 'Não', exact: true }).click();
  await clara.getByLabel('O que faltou ou está errado?').fill('Faltou o modelo.');
  await clara.getByRole('button', { name: 'Enviar' }).click();
  conferir(await ve(clara, 'Obrigado. Quem edita o artigo vê sua resposta.'), 'avaliação enviada');
  clara.esperar404();
  await clara.ir(`/artigos/${numero}/editar`);
  conferir(!clara.url().endsWith('/editar'), 'quem lê não abre o editor pelo endereço');
  conferir(await clara.ir('/artigos/KB-0000001') === 404 && await clara.ir('/artigos/KB-9999999') === 404, 'restrito e inexistente respondem igual');
  await clara.ir('/auditoria'); conferir(new URL(clara.url()).pathname === '/', 'auditoria fechada para quem lê');

  // O que só o editor vazio mostra. A aba se fecha sem gravar.
  const e = await abrir('rafael');
  await e.ir('/artigos/KB-0000006/editar');
  // O fill do navegador custa ao quadrado com muitas linhas.
  const por = (t) => e.getByLabel('Texto do artigo em Markdown').evaluate((c, v) => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(c, v); c.dispatchEvent(new Event('input', { bubbles: true })); }, t);
  const comMarkdown = async (t) => { await e.getByRole('button', { name: 'Markdown', exact: true }).click(); await por(t); await e.getByRole('button', { name: 'Visual', exact: true }).click(); };
  const emMarkdown = async () => { await e.getByRole('button', { name: 'Markdown', exact: true }).click(); const v = await e.getByLabel('Texto do artigo em Markdown').inputValue(); await e.getByRole('button', { name: 'Visual', exact: true }).click(); return v; };
  await comMarkdown(''); await texto(e).click();
  await e.keyboard.type('- [ ] Ligar'); await e.keyboard.press('Enter'); await e.keyboard.type('Testar'); 
  let v = await emMarkdown(); conferir(v === '- [ ] Ligar\n- [ ] Testar\n', `"- [ ] " vira tarefa: ${JSON.stringify(v)}`);
  await comMarkdown(''); await texto(e).click(); await e.keyboard.type('Veja [[kb-1');
  await e.getByRole('option', { name: /VPN não conecta/ }).waitFor(); await e.keyboard.press('Enter');
  v = await emMarkdown(); conferir(v === 'Veja [VPN não conecta: diagnóstico e correção](/artigos/KB-0000001)\n', `[[ acha pelo número, sem espaço sobrando: ${JSON.stringify(v)}`);
  await comMarkdown('![Foto](https://exemplo.com/x.png)\n\n| a | b |\n| :-- | --: |\n| um<br>dois | 2 |\n');
  conferir(await ve(texto(e), 'Imagem: Foto'), 'imagem de fora não é carregada no editor');
  await texto(e).locator('th').first().click(); await e.getByRole('button', { name: 'Tirar coluna' }).click();
  v = await emMarkdown(); conferir(v.includes('| b |\n| -: |') && v.includes('![Foto](https://exemplo.com/x.png)'), `tirar coluna leva o alinhamento: ${JSON.stringify(v)}`);
  await e.getByRole('button', { name: 'Markdown', exact: true }).click();
  await por('a'.repeat(200_001)); await e.getByRole('button', { name: 'Visual', exact: true }).click();
  conferir(await ve(e, /Divida em dois para voltar ao Visual/), 'texto grande demais não vai ao Visual, que o cortaria');
  await por('*a_ '.repeat(49_000)); await e.getByRole('button', { name: 'Gravar', exact: true }).click();
  await e.waitForTimeout(1_000);
  let pior = 0;
  for (let i = 0; i < 8; i++) { const t = Date.now(); await e.request.get('/api/saude'); pior = Math.max(pior, Date.now() - t); await e.waitForTimeout(200); }
  conferir(pior < 700, `o site responde enquanto lê um texto feito para travar (${pior} ms)`);
  await e.getByText(/demora demais para ser lido/).waitFor({ timeout: 25_000 }); conferir(true, 'texto que travaria o servidor é recusado ao gravar');
  // Depois de a thread morrer, textos grandes comuns gravam em seguida, e abrem.
  for (const n of [90, 100, 110]) {
    const t = Date.now(); await por('Abra o **painel** e siga o [guia](/artigos/KB-0000001).\n\n'.repeat(n));
    const antes = await e.getByRole('status').first().innerText();
    await e.getByRole('button', { name: 'Gravar', exact: true }).click(); await e.getByText(/Revisão \d+ gravada/).first().waitFor({ timeout: 25_000 });
    conferir(Date.now() - t < 5_000 && antes === 'Mudanças por gravar', `gravação seguida de ${n} blocos em ${Date.now() - t} ms`);
  }
  await por('## Passo\n\nAbra o **painel** e siga o [guia](/artigos/KB-0000001).\n\n- um\n- dois\n\n'.repeat(1_000)); await e.getByRole('button', { name: 'Gravar', exact: true }).click();
  await e.getByText(/Revisão \d+ gravada/).first().waitFor({ timeout: 25_000 });
  await e.ir('/artigos/KB-0000006?ver=atual'); conferir(await e.locator('.conteudo-artigo h2').count() === 1_000, 'texto grande abre formatado');
  for (const r of [3, 4, 5]) { const t = Date.now(); await e.ir(`/artigos/KB-0000006/historico/${r}?ver=texto`); conferir(await e.locator('.conteudo-artigo strong').count() >= 90 && Date.now() - t < 5_000, `revisão ${r} grande abre formatada em ${Date.now() - t} ms`); }
  await e.ir('/artigos/KB-0000006/editar');
  // Barra: uma parada de Tab, e setas dentro dela.
  await comMarkdown('Texto'); await e.locator('.editor-barra select').first().focus(); await e.keyboard.press('ArrowRight');
  conferir(await e.evaluate(() => document.activeElement?.tagName === 'BUTTON' && document.querySelectorAll('.editor-barra [tabindex="0"]').length === 1), 'setas andam na barra');
  await e.context().close();

  // Duas pessoas no mesmo artigo.
  const marina = await abrir('marina');
  await Promise.all([p.ir(`/artigos/${numero}/editar`), marina.ir(`/artigos/${numero}/editar`)]);
  await marina.getByLabel('Resumo').fill('Resumo da Marina'); await marina.keyboard.press('Control+s');
  conferir(await ve(marina, 'gravada. Falta publicar.', { exact: false }), 'a primeira grava');
  await p.getByLabel('Resumo').fill('Resumo do Rafael'); await p.keyboard.press('Control+s');
  conferir(await ve(p, /Marina Prado gravou a revisão/), 'a segunda é avisada');
  await p.getByRole('button', { name: 'Comparar' }).click();
  conferir(await ve(p.getByRole('dialog'), 'Resumo do Rafael'), 'a comparação mostra a ficha'); await p.getByRole('button', { name: 'Voltar a editar' }).click();
  await p.getByRole('button', { name: 'Gravar o meu por cima' }).click();
  conferir(await ve(p, 'O outro está no histórico.', { exact: false }), 'gravar por cima cria revisão');

  // Histórico, restauração, trilha.
  await p.ir(`/artigos/${numero}/historico`);
  conferir(await p.locator('tbody tr').count() === 5, 'cinco revisões no histórico');
  await p.getByRole('button', { name: 'Voltar a esta, a 2' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Voltar a este texto' }).click();
  await p.waitForURL(/ver=atual/);
  conferir(await ve(p, /revisão 6, que ainda não foi publicada/), 'restaurar pede publicação');
  await p.getByRole('button', { name: 'Mais ações do artigo' }).click(); await p.getByRole('button', { name: 'Arquivar' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Arquivar' }).click();
  conferir(await ve(p, /Este artigo está arquivado/), 'arquivar'); conferir(await clara.ir(`/artigos/${numero}`) === 404, 'arquivado some para quem lê');
  const otavio = await abrir('otavio');
  await otavio.ir(`/auditoria?artigo=${numero}`);
  for (const t of ['Criou o artigo', 'Publicou', 'Voltou a uma revisão', 'Arquivou', 'Enviou imagem']) conferir(await otavio.locator('tbody').getByText(t).count() > 0, `a trilha tem: ${t}`);
  const csv = await (await otavio.request.get(`/auditoria/exportar?artigo=${numero}`)).text();
  conferir(csv.startsWith('\uFEFFSequência;') && csv.includes('Rafael Nunes') && /;[0-9a-f]{64}\r\n/.test(csv), 'CSV com selo');
  conferir((await clara.request.get('/auditoria/exportar')).status() === 404, 'CSV fechado para quem lê');
}

async function administrarEApi() {
  const p = await abrir('marina');
  await p.ir('/administracao/espacos');
  await p.getByRole('button', { name: 'Criar espaço' }).click();
  await p.getByLabel('Nome').fill('Jurídico e Contratos');
  conferir(await p.getByLabel('Endereço').inputValue() === 'juridico-e-contratos', 'endereço sai do nome');
  await p.getByRole('button', { name: 'Salvar' }).click(); await ve(p, 'Espaço salvo.');
  await p.getByRole('button', { name: 'Equipe de Jurídico e Contratos' }).click();
  await p.getByLabel('Incluir pessoa').selectOption({ label: 'Clara Dias' });
  await p.getByRole('button', { name: 'Incluir', exact: true }).click();
  conferir(await p.getByLabel('O que Clara Dias pode fazer').waitFor().then(() => true, () => false), 'incluir na equipe');
  await p.ir('/administracao/pessoas');
  await p.getByRole('button', { name: 'Cadastrar pessoa' }).click();
  await p.getByLabel('Nome').fill('Pessoa Nova'); await p.getByLabel('E-mail de trabalho').fill('clara@exemplo.com.br');
  await p.getByRole('button', { name: 'Salvar' }).click();
  conferir(await ve(p, 'Outra pessoa já usa este e-mail.'), 'e-mail repetido é recusado');
  await p.getByRole('button', { name: 'Cancelar' }).click();
  await p.getByRole('button', { name: 'Editar Marina Prado' }).click(); await p.getByLabel('Papel').selectOption('pessoa'); await p.getByRole('button', { name: 'Salvar' }).click();
  conferir(await ve(p, 'A instalação precisa de um administrador ativo.'), 'o último administrador fica');

  await p.ir('/administracao/integracoes');
  await p.getByRole('button', { name: 'Criar integração' }).click();
  await p.getByLabel('Nome').fill('FeedSM'); await p.getByLabel('O que ela lê').selectOption('contas'); await p.getByLabel('Pode ligar artigo a registro').check();
  await p.getByRole('button', { name: 'Criar token' }).click();
  const token = (await p.getByLabel('Token', { exact: true }).textContent()).trim();
  conferir(/^fwk_[\w-]{43}$/.test(token), 'o token aparece uma vez');
  await p.getByRole('button', { name: 'Já copiei' }).click();
  const api = (u, o = {}) => fetch(`${URL_BASE}/api/v1${u}`, { ...o, headers: { authorization: `Bearer ${token}`, ...o.headers } });
  conferir((await fetch(`${URL_BASE}/api/v1/artigos`)).status === 401, 'API sem token responde 401');
  const l = await (await api('/artigos?termo=senha')).json();
  conferir(l.itens.length === 2 && l.itens[0].numero === 'KB-0000002' && l.tem_mais === false, 'API busca');
  conferir((await api('/artigos/KB-0000001')).status === 404, 'API não entrega o que está fora do alcance');
  const a = await (await api('/artigos/kb-2')).json();
  conferir(a.markdown?.includes('## Como fazer') && a.url.endsWith('/artigos/KB-0000002'), 'API entrega o Markdown');
  conferir((await api('/artigos?pagina=0')).status === 400 && (await api('/artigos?alcance=tudo')).status === 400, 'API recusa parâmetro inválido');
  const liga = (corpo) => api('/artigos/KB-0000002/vinculos', { method: 'POST', body: corpo });
  conferir((await liga('{"registro":"INC0004321","usado_na_resolucao":true}')).status === 200 && (await liga('{"registro":"X"}')).status === 422 && (await liga('{')).status === 400, 'API liga registro');
  conferir((await (await api('/registros/INC0004321/artigos')).json()).itens[0]?.usado_na_resolucao === true, 'API devolve o vínculo');
  await p.getByRole('button', { name: /^Revogar/ }).click(); await p.getByRole('dialog').getByRole('button', { name: 'Revogar', exact: true }).click(); await ve(p, 'Integração revogada.');
  conferir((await api('/artigos')).status === 401, 'token revogado para na hora');
}

async function visitar() {
  const p = await abrir('visitante');
  conferir(await p.ir('/artigos/kb2') === 200 && p.url().endsWith('/artigos/KB-0000002'), 'kb2 vai para KB-0000002');
  conferir(await p.getByText('Lívia Campos').count() === 1, 'o nome de quem escreveu só existe no seletor da demonstração');
  await p.keyboard.press('Control+k'); await p.keyboard.type('KB-4'); await p.keyboard.press('Enter');
  await p.waitForURL(/KB-0000004/);
  conferir(!(await p.content()).includes('7 dias úteis'), 'a revisão não publicada não vaza na página');
  conferir((await (await p.request.get('/artigos/KB-0000004/markdown')).text()).startsWith('# Como abrir uma solicitação'), 'baixa em Markdown');
  const r = await p.request.get('/');
  const h = r.headers();
  conferir(h['content-security-policy']?.includes("frame-ancestors 'none'") && h['x-content-type-options'] === 'nosniff', 'cabeçalhos de segurança');
  conferir((await p.request.post('/anexos?artigo=KB-0000002', { data: 'x' })).status() === 403, 'envio de imagem sem o cabeçalho é recusado');
  conferir((await p.request.post('/anexos?artigo=KB-0000002', { data: 'x', headers: { 'x-wiki-imagem': 'a' } })).status() === 401, 'visitante não envia imagem');
  conferir((await (await p.request.get('/api/saude')).json()).situacao === 'ok', 'saúde');
  p.esperar404(); conferir(await p.ir('/nao-existe') === 404, 'página inexistente responde 404');
}

const passo = (nome, f) => f().catch((e) => falhas.push(`${nome} parou: ${String(e.message).split('\n').slice(0, 4).join(' ')}`));
try {
  for (let i = 0; ; i++) { try { if ((await fetch(`${URL_BASE}/api/saude`)).ok) break; } catch { /* subindo */ } if (i > 100) throw new Error('O servidor não subiu. Rode npm run build antes.'); await new Promise((r) => setTimeout(r, 200)); }
  // As telas primeiro: contam com a semente intacta.
  await Promise.all([passo('telas 1280', () => telas(1280, 'light')), passo('telas 360', () => telas(360, 'dark'))]);
  await Promise.all([passo('escrever', escrever), passo('administrar', administrarEApi), passo('visitar', visitar)]);
} finally { await navegador.close(); servidor.kill(); }
if (falhas.length) { console.error(`\n${falhas.length} falhas:\n${[...new Set(falhas)].map((f) => `- ${f}`).join('\n')}`); process.exit(1); }
console.log(`${passos} conferências, nenhuma falha.`);
