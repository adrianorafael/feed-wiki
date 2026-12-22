import { expect, it } from 'vitest';
import { entrarComCodigo, entrouPorCodigo, MUITAS, pedirCodigo, type DepsDoLogin } from '@/lib/servidor/login';

function montar(cabe: (k: string) => boolean = () => true) {
  const visto = { enviados: [] as string[], chaves: [] as string[], desfeito: 0, fila: [] as (() => Promise<void>)[] };
  const d: DepsDoLogin = {
    ip: '203.0.113.7',
    dados: { dentroDoLimite: async (k) => { visto.chaves.push(k); return cabe(k); }, emailAtivo: async (e) => e === 'ana@exemplo.com.br', entrarPessoa: async (id) => (id === 'ana' ? {} : null) },
    enviarCodigo: async (e) => { visto.enviados.push(e); }, depois: (f) => { visto.fila.push(f); },
    conferirCodigo: async (e, c) => (c === '123456' ? e.split('@')[0]! : null), desfazer: async () => { visto.desfeito++; },
  };
  return { d, visto };
}
it('a resposta é igual para quem existe e quem não existe, e o envio vem depois', async () => {
  const { d, visto } = montar();
  const a = await pedirCodigo(' Ana@Exemplo.com.br ', d); const b = await pedirCodigo('ninguem@exemplo.com.br', d);
  expect([a.passo, a.erro]).toEqual([b.passo, b.erro]);
  expect(visto.enviados).toEqual([]);
  for (const f of visto.fila) await f();
  expect(visto.enviados).toEqual(['ana@exemplo.com.br']);
  expect(visto.chaves.join()).not.toContain('ana@');
});
it('limite estourado não envia nem confere', async () => {
  const { d, visto } = montar((k) => !k.startsWith('codigo') && !k.startsWith('conferir'));
  expect((await pedirCodigo('ana@exemplo.com.br', d)).erro).toBe(MUITAS);
  expect((await entrarComCodigo('ana@exemplo.com.br', '123456', d))?.erro).toBe(MUITAS);
  expect(visto.fila).toEqual([]);
});
it('entra com o código certo; conta fora da base sai com o mesmo erro do código errado', async () => {
  const { d, visto } = montar();
  expect(await entrarComCodigo('ana@exemplo.com.br', '123 456', d)).toBeNull();
  const errado = await entrarComCodigo('ana@exemplo.com.br', '999999', d);
  const deFora = await entrarComCodigo('fora@exemplo.com.br', '123456', d);
  expect(errado?.erro).toBe(deFora?.erro); expect(visto.desfeito).toBe(1);
  expect((await entrarComCodigo('ana@exemplo.com.br', 'abc', d))?.passo).toBe('codigo');
});
it('só vale a sessão que nasceu do código', () => {
  expect(entrouPorCodigo([{ method: 'otp', timestamp: 1 }])).toBe(true);
  expect(entrouPorCodigo([{ method: 'otp' }, { method: 'totp' }])).toBe(true);
  for (const x of [undefined, [], [{ method: 'totp' }], [{ method: 'password', timestamp: 1 }], [{ method: 'otp' }, { method: 'password' }], [null], 'otp']) expect(entrouPorCodigo(x)).toBe(false);
});
