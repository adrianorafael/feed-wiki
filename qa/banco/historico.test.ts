/** Histórico: conflito, imutabilidade, selo, publicação e referências. */
import { afterAll, beforeAll, expect, it } from 'vitest';
import { ambiente, preparar, quem, recusa } from './apoio';

const dono = ambiente('historico');
const A = await import('@/lib/dados/artigos');
const D = await import('@/lib/dados/administracao');
const { encerrar } = await import('@/lib/dados/conexao');
beforeAll(() => preparar(dono), 30_000);
afterAll(async () => { await encerrar(); await dono.end(); });
const rafael = quem('rafael'), otavio = quem('otavio');
const c = (corpo: string, titulo = 'Reiniciar a fila de impressão') => ({ titulo, resumo: '', corpo, etiquetas: ['impressora'], comentario: 'Teste' });

it('duas pessoas ao mesmo tempo: uma grava, a outra recebe conflito', async () => {
  const r = await Promise.all([1, 2, 3, 4].map((i) => recusa(A.gravarRevisao(rafael, 'KB-0000006', 2, c(`Versão ${i}`)))));
  expect(r.sort()).toEqual(['Conflito', 'Conflito', 'Conflito', 'passou']);
  expect(await A.listarRevisoes(rafael, 'KB-0000006')).toHaveLength(3);
});
it('gravar igual não cria revisão', async () => {
  const a = (await A.lerArtigo(rafael, 'KB-0000006', true))!;
  expect(await A.gravarRevisao(rafael, a.numero, 3, { ...c(a.corpo), comentario: 'Outro' })).toBe(3);
});
it('publicar troca o que os outros leem, e só então a busca acha', async () => {
  const acha = async () => (await A.listarArtigos(otavio, { termo: 'xilofone' })).itens.length;
  expect(await A.gravarRevisao(rafael, 'KB-0000001', 3, c('Fala do xilofone. Veja KB-0000003.', 'VPN'))).toBe(4);
  expect(await acha()).toBe(0);
  expect((await A.lerArtigo(otavio, 'KB-0000001'))!.revisao).toBe(3);
  await A.publicar(rafael, 'KB-0000001', 4, 'equipe', null);
  expect(await acha()).toBe(1);
  expect((await A.citamEste(rafael, 'KB-0000003')).map((x) => x.numero)).toEqual(['KB-0000001']);
  expect((await A.citamEste(rafael, 'KB-0000002')).map((x) => x.numero)).toEqual(['KB-0000004']);
});
it('restaurar cria revisão nova com o texto antigo', async () => {
  expect(await A.restaurar(rafael, 'KB-0000001', 4, 2)).toBe(5);
  const [r] = await A.listarRevisoes(rafael, 'KB-0000001');
  expect(r).toMatchObject({ numero: 5, restauradaDe: 2 });
  expect((await A.lerRevisao(rafael, 'KB-0000001', 5))!.corpo).toBe((await A.lerRevisao(rafael, 'KB-0000001', 2))!.corpo);
});
it('espaço sem público recusa artigo público, e data passada não vale', async () => {
  expect(await recusa(A.publicar(rafael, 'KB-0000003', 2, 'publico', null))).toBe('Recusado');
  expect(await recusa(A.publicar(rafael, 'KB-0000003', 2, 'equipe', '2020-01-01'))).toBe('Recusado');
});
it('arquivado some da lista, não aceita gravação e volta como rascunho ou publicado', async () => {
  await A.arquivar(rafael, 'KB-0000003', true);
  expect(await A.lerArtigo(quem('livia'), 'KB-0000003')).toBeNull();
  expect(await recusa(A.gravarRevisao(rafael, 'KB-0000003', 2, c('x')))).toBe('Recusado');
  await A.arquivar(rafael, 'KB-0000003', false);
  expect(await recusa(A.gravarRevisao(rafael, 'KB-0000003', 2, c('x')))).toBe('passou');
});
it('nem o dono do banco muda ou apaga o histórico', async () => {
  for (const q of ["update wiki.revisoes set corpo = 'x'", 'delete from wiki.revisoes', "update wiki.trilha set quem = 'x'", 'delete from wiki.trilha', 'delete from wiki.artigos', 'truncate wiki.trilha']) expect(await recusa(dono.unsafe(q))).toBe('55000'); // scan-sql:allow: textos fixos deste laço
});
it('quem desliga o gatilho e altera o texto é pego pelo selo', async () => {
  expect((await D.conferirSelos(otavio)).erradas).toEqual([]);
  await dono.begin(async (x) => { await x`alter table wiki.revisoes disable trigger imutavel`; await x`update wiki.revisoes set corpo = corpo || ' ' where artigo_id = 2 and numero = 2`; await x`alter table wiki.revisoes enable trigger imutavel`; });
  expect((await D.conferirSelos(otavio)).erradas).toEqual([{ conferidas: expect.any(Number), artigo: 'KB-0000002', revisao: 2 }]);
  expect(await recusa(D.conferirSelos(rafael))).toBe('AcessoNegado');
});
it('a trilha diz quem fez o quê, e o editor só lê a do que edita', async () => {
  expect((await D.lerTrilha(otavio, { artigo: 'KB-0000001', acao: 'artigo.restaurado' }))[0]).toMatchObject({ quem: 'Rafael Nunes', detalhes: { revisao: 5, restaurada_de: 2 } });
  expect((await D.lerTrilha(quem('livia'))).every((t) => ['KB-0000002', 'KB-0000004', 'KB-0000005'].includes(t.artigo ?? ''))).toBe(true);
  expect(await D.lerTrilha(quem('clara'))).toEqual([]);
});
it('imagem entra, sai igual e só aparece para o leitor quando o texto publicado a usa', async () => {
  const bytes = Uint8Array.from({ length: 300 }, (_, i) => i % 256);
  const id = await A.anexar(quem('livia'), 'KB-0000002', 'tela.png', 'image/png', bytes);
  expect(Buffer.from((await A.lerAnexo(quem('livia'), id))!.conteudo)).toEqual(Buffer.from(bytes));
  expect(await A.lerAnexo(quem('clara'), id)).toBeNull();
  const a = (await A.lerArtigo(quem('livia'), 'KB-0000002', true))!;
  await A.gravarRevisao(quem('livia'), a.numero, 2, { ...a, corpo: `![Tela](/anexos/${id})`, comentario: '' });
  await A.publicar(quem('livia'), a.numero, 3, 'publico', null);
  expect(await A.lerAnexo({ tipo: 'visitante' }, id)).not.toBeNull();
});
it('o limite conta por janela', async () => {
  const r: boolean[] = [];
  for (let i = 0; i < 4; i++) r.push(await D.contarNoLimite('teste', 3, 900));
  expect(r).toEqual([true, true, true, false]);
});
it('entrada: conta com e-mail confirmado liga à pessoa, sem confirmação não', async () => {
  await D.gravarPessoa(quem('marina'), { id: null, nome: 'Nova Pessoa', email: 'nova@exemplo.com.br', papel: 'pessoa', ativa: true });
  const [u] = await dono<{ id: string }[]>`insert into auth.users (email) values ('NOVA@exemplo.com.br') returning id`;
  expect(await D.entrarPessoa(u!.id)).toBeNull();
  await dono`update auth.users set email_confirmed_at = now() where id = ${u!.id}`;
  expect(await D.entrarPessoa(u!.id)).toMatchObject({ nome: 'Nova Pessoa', edita: false });
  expect(await recusa(dono`select wiki.criar_primeiro_administrador('Outro', 'outro@exemplo.com.br')`)).toBe('23505');
});
it('busca acha singular pelo plural, e o contrário, com ou sem acento', async () => {
  const pares = [['instalação', 'instalações'], ['papel', 'papéis'], ['conexão', 'conexoes'], ['canal', 'canais'], ['ordem', 'ordens'], ['notebook', 'notebooks'], ['solicitacao', 'Solicitações']];
  for (const [a, b] of pares) for (const [t, q] of [[a!, b!], [b!, a!]] as const) {
    const [r] = await dono<{ v: boolean }[]>`select wiki.vetor(${t}, '{}', '', '') @@ wiki.consulta(${q}) as v`;
    expect([t, q, r!.v]).toEqual([t, q, true]);
  }
  expect((await A.listarArtigos(quem('clara'), { termo: 'solicitações' })).itens.map((i) => i.numero)).toContain('KB-0000004');
  expect((await A.listarArtigos(quem('clara'), { termo: 'solicitaç' })).itens.map((i) => i.numero)).toContain('KB-0000004');
});
it('fechar o espaço para o público e publicar ao mesmo tempo não deixa artigo público', async () => {
  const [e] = await dono<{ id: string }[]>`select e.id from wiki.espacos e join wiki.artigos a on a.espaco_id = e.id where a.numero = 'KB-0000004'`;
  const [a] = await dono<{ n: number }[]>`select revisao_atual as n from wiki.artigos where numero = 'KB-0000004'`;
  await A.publicar(quem('livia'), 'KB-0000004', a!.n, 'equipe', null);
  let publicar: Promise<string> | undefined;
  await dono.begin(async (tx) => {
    await tx`update wiki.espacos set permite_publico = false where id = ${e!.id}`;
    publicar = recusa(A.publicar(quem('livia'), 'KB-0000004', a!.n, 'publico', null));
    await new Promise((r) => setTimeout(r, 200));
  });
  expect(await publicar).not.toBe('passou');
  const [d] = await dono<{ alcance: string }[]>`select alcance from wiki.artigos where numero = 'KB-0000004'`;
  expect(d!.alcance).toBe('equipe');
});
