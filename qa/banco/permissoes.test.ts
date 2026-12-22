/** Quem lê e quem grava, no Postgres de verdade e pelo papel wiki_app. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ambiente, preparar, quem, recusa, VISITA } from './apoio';

const dono = ambiente('permissoes');
const A = await import('@/lib/dados/artigos');
const D = await import('@/lib/dados/administracao');
const { comoAtor, encerrar } = await import('@/lib/dados/conexao');
beforeAll(() => preparar(dono), 30_000);
afterAll(async () => { await encerrar(); await dono.end(); });

const lista = async (a: Parameters<typeof A.listarArtigos>[0], f = {}) => (await A.listarArtigos(a, f)).itens.map((x) => Number(x.numero.slice(3))).sort();
const texto = { titulo: 'Título qualquer', resumo: '', corpo: 'x', etiquetas: [], comentario: '' };

describe('leitura', () => {
  it('cada um vê o que lhe cabe', async () => {
    expect(await lista(VISITA)).toEqual([2, 4]);
    expect(await lista(quem('clara'))).toEqual([2, 4, 5]);
    expect(await lista(quem('livia'))).toEqual([2, 4, 5]);
    expect(await lista(quem('rafael'))).toEqual([1, 2, 3, 4, 5]);
    expect(await lista(quem('otavio'))).toEqual([1, 2, 3, 4, 5]);
  });
  it('rascunho e revisão por publicar só aparecem para quem edita ou audita', async () => {
    expect(await lista(quem('livia'), { estado: 'rascunho' })).toEqual([]);
    expect(await lista(quem('rafael'), { estado: 'rascunho' })).toEqual([6]);
    expect(await lista(quem('otavio'), { estado: 'rascunho' })).toEqual([6]);
    // O KB-0000004 está publicado na 2 e tem a 3 por publicar.
    for (const q of [VISITA, quem('clara'), quem('rafael')]) {
      const a = await A.lerArtigo(q, 'KB-0000004', true);
      // Nem o texto, nem o aviso de que ele existe por outro caminho: recebe a publicada, como sempre.
      expect(a).toMatchObject({ revisao: 2, edita: false });
    }
    expect((await A.lerArtigo(quem('livia'), 'KB-0000004', true))?.revisao).toBe(3);
    expect((await A.lerArtigo(quem('clara'), 'KB-0000004'))?.revisao).toBe(2);
    expect((await A.lerArtigo(quem('clara'), 'KB-0000004'))?.corpo).toContain('5 dias úteis');
  });
  it('a busca não conta o texto que ainda não foi publicado', async () => {
    expect(await lista(quem('clara'), { termo: 'lideranca' })).toEqual([5]);
    expect(await lista(quem('clara'), { termo: 'SENH' })).toEqual([2, 4]);
    expect(await lista(quem('clara'), { termo: "' | ! & :* <->" })).toEqual([]);
  });
  it('o visitante conhece só o espaço com artigo público, e nenhum nome', async () => {
    expect((await D.listarEspacos(VISITA)).map((e) => e.endereco)).toEqual(['atendimento']);
    for (const t of ['pessoas', 'trilha', 'membros', 'integracoes', 'avaliacoes', 'vinculos']) expect(await recusa(dono.begin(async (x) => { await x`set local role wiki_visitante`; await x`select 1 from ${x('wiki.' + t)}`; }))).toBe('42501');
  });
  it('e-mail e resumo do token não saem por consulta direta', async () => {
    expect(await recusa(comoAtor(quem('marina'), 'leitura', (tx) => tx`select email from wiki.pessoas`))).toBe('AcessoNegado');
    expect(await recusa(comoAtor(quem('marina'), 'leitura', (tx) => tx`select token_hash from wiki.integracoes`))).toBe('AcessoNegado');
    expect(await D.listarPessoas(quem('clara')).catch((e: Error) => e.name)).toBe('AcessoNegado');
  });
  it('wiki_app sozinho e a API do Supabase não leem nada', async () => {
    const { default: postgres } = await import('postgres');
    const app = postgres(process.env.FEEDWIKI_BANCO_URL!, { max: 1 });
    expect(await recusa(app`select 1 from wiki.artigos`)).toBe('42501');
    await app.end();
    for (const r of ['anon', 'authenticated']) expect(await recusa(dono.begin(async (x) => { await x.unsafe(`set local role ${r}`); await x`select 1 from wiki.artigos`; }))).toBe('42501'); // scan-sql:allow: papéis fixos deste laço
  });
});

describe('escrita', () => {
  it('só editor do espaço ou administrador grava, publica, arquiva e move', async () => {
    for (const q of ['livia', 'otavio', 'clara'] as const) {
      const esperado = q === 'otavio' ? 'AcessoNegado' : 'NaoEncontrado';
      expect(await recusa(A.gravarRevisao(quem(q), 'KB-0000001', 3, texto))).toBe(esperado);
      expect(await recusa(A.publicar(quem(q), 'KB-0000001', 3, 'contas', null))).toBe(esperado);
      expect(await recusa(A.arquivar(quem(q), 'KB-0000001', true))).toBe(esperado);
      expect(await recusa(A.anexar(quem(q), 'KB-0000001', 'a.png', 'image/png', new Uint8Array([1])))).toBe(esperado);
    }
    expect(await recusa(A.gravarRevisao(quem('rafael'), 'KB-0000002', 2, texto))).toBe('AcessoNegado');
    expect(await recusa(A.gravarRevisao(VISITA, 'KB-0000002', 2, texto))).toBe('AcessoNegado');
    const [e] = (await D.listarEspacos(quem('clara'))).filter((x) => x.endereco === 'atendimento');
    for (const q of ['clara', 'otavio', 'rafael'] as const) expect(await recusa(A.criarArtigo(quem(q), e!.id, 'Tentativa', ''))).toBe('AcessoNegado');
    // Mover exige editar os dois lados.
    expect(await recusa(A.mover(quem('rafael'), 'KB-0000003', e!.id))).toBe('AcessoNegado');
  });
  it('ninguém escreve direto na tabela', async () => {
    for (const q of ['marina', 'rafael'] as const) for (const f of [
      (tx: Parameters<Parameters<typeof comoAtor>[2]>[0]) => tx`update wiki.artigos set titulo = 'x'`, (tx: Parameters<Parameters<typeof comoAtor>[2]>[0]) => tx`delete from wiki.trilha`,
      (tx: Parameters<Parameters<typeof comoAtor>[2]>[0]) => tx`insert into wiki.membros select id, wiki.eu(), 'editor' from wiki.espacos`,
    ]) expect(await recusa(comoAtor(quem(q), 'escrita', f))).toBe('AcessoNegado');
  });
  it('só administrador mexe em pessoa, espaço, membro e integração', async () => {
    const [e] = await D.listarEspacos(quem('clara'));
    const [p] = await D.listarPessoas(quem('marina'));
    for (const q of ['rafael', 'otavio', 'clara'] as const) {
      expect(await recusa(D.definirMembro(quem(q), e!.id, p!.id, 'editor'))).toBe('AcessoNegado');
      expect(await recusa(D.gravarPessoa(quem(q), { ...p!, papel: 'administrador' }))).toBe('AcessoNegado');
      expect(await recusa(D.gravarEspaco(quem(q), { ...e!, nome: 'Outro' }))).toBe('AcessoNegado');
      expect(await recusa(D.criarIntegracao(quem(q), 'Minha', 'tudo', true, '0'.repeat(64), 'abcd'))).toBe('AcessoNegado');
    }
  });
  it('desativada perde o acesso na hora, e o último administrador fica', async () => {
    const pessoas = await D.listarPessoas(quem('marina'));
    const de = (n: string) => pessoas.find((p) => p.nome === n)!;
    await D.gravarPessoa(quem('marina'), { ...de('Clara Dias'), ativa: false });
    expect(await lista(quem('clara'))).toEqual([]);
    expect(await recusa(A.avaliar(quem('clara'), 'KB-0000002', true, ''))).toBe('NaoEncontrado');
    expect(await D.emailAtivo('clara@exemplo.com.br')).toBe(false);
    await D.gravarPessoa(quem('marina'), { ...de('Clara Dias'), ativa: true });
    expect(await recusa(D.gravarPessoa(quem('marina'), { ...de('Marina Prado'), papel: 'pessoa' }))).toBe('Recusado');
    expect(await recusa(D.gravarPessoa(quem('marina'), { ...de('Marina Prado'), ativa: false }))).toBe('Recusado');
  });
  it('avaliar vale para o que se pode ler, e o comentário não aparece para os outros', async () => {
    expect(await recusa(A.avaliar(quem('clara'), 'KB-0000001', true, ''))).toBe('NaoEncontrado');
    expect((await A.lerAvaliacoes(quem('clara'), 'KB-0000004')).comentarios).toEqual([]);
    expect((await A.lerAvaliacoes(quem('livia'), 'KB-0000004')).comentarios).toHaveLength(1);
  });
});

describe('integração', () => {
  it('o alcance limita a leitura e o vínculo, e revogada para na hora', async () => {
    const { resumo } = await import('@/lib/seguranca/segredo');
    for (const [n, alcance, vincula] of [['Portal', 'publico', false], ['Central', 'tudo', true]] as const) await D.criarIntegracao(quem('marina'), n, alcance, vincula, resumo(n), 'abcd');
    const ator = async (n: string) => ({ tipo: 'integracao' as const, id: (await D.autenticarIntegracao(resumo(n)))! });
    const portal = await ator('Portal'), central = await ator('Central');
    expect(await lista(portal)).toEqual([2, 4]);
    expect(await lista(central)).toEqual([1, 2, 3, 4, 5]);
    expect(await lista(central, { estado: 'rascunho' })).toEqual([]);
    expect(await recusa(A.vincular(portal, 'KB-0000002', 'INC0000009', true))).toBe('AcessoNegado');
    expect(await recusa(A.vincular(portal, 'KB-0000001', 'INC0000009', true))).toBe('NaoEncontrado');
    expect(await recusa(A.vincular(central, 'KB-0000001', 'INC0000009', true))).toBe('passou');
    expect((await A.artigosDoRegistro(central, 'INC0000009')).map((x) => x.numero)).toEqual(['KB-0000001']);
    expect(await recusa(A.gravarRevisao(central, 'KB-0000001', 3, texto))).toBe('AcessoNegado');
    const i = (await D.listarIntegracoes(quem('marina'))).find((x) => x.nome === 'Central')!;
    await D.revogarIntegracao(quem('marina'), i.id);
    expect(await D.autenticarIntegracao(resumo('Central'))).toBeNull();
    expect(await lista(central)).toEqual([]);
  });
});
