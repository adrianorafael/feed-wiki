import { expect, it } from 'vitest';
import { comparar } from '@/lib/dominio/diferencas';
import { lerMarkdown } from '@/lib/dominio/markdown/arvore';
import { cabeNoPrazo, lerNoPrazo, noPrazo } from '@/lib/servidor/leitura-com-tempo';

it('referência não multiplica um endereço enorme', () => {
  const longo = `${'[a] '.repeat(20_000)}\n\n[a]: /${'b'.repeat(100_000)}`;
  expect(JSON.stringify(lerMarkdown(longo)).length).toBeLessThan(6_000_000);
  const medio = `${'[a] '.repeat(20_000)}\n\n[a]: /${'b'.repeat(1_900)}`;
  expect((JSON.stringify(lerMarkdown(medio)).match(/bbbb/g) ?? []).length * 4).toBeLessThan(300_000);
  expect(JSON.stringify(lerMarkdown('[a]\n\n[a]: /b'))).toContain('"url":"/b"');
});
it.each([['*a_ ', 45_000], ['~a~~ ', 40_000]])('%s repetido para no prazo e é recusado ao gravar', (t, n) => {
  const corpo = t.repeat(n), antes = Date.now();
  expect(cabeNoPrazo(corpo)).toBe(false);
  expect(Date.now() - antes).toBeLessThan(8_000);
}, 30_000);
it('o que passou do prazo abre como texto cru', () => {
  const l = lerNoPrazo('*a_ '.repeat(50_000));
  expect(l.arvore.children.map((n) => n.type)).toEqual(['code']);
}, 40_000);
it('artigo comum no tamanho máximo cabe no prazo', () => {
  expect(cabeNoPrazo('## Passo\n\nAbra o **painel** e siga o [guia](/artigos/KB-0000001).\n\n- um\n- dois\n\n'.repeat(2_300))).toBe(true);
}, 20_000);
it('erro de dentro passa, e a vaga fica livre', () => {
  expect(() => noPrazo(() => { throw new Error('x'); }, 100)).toThrow('x');
  expect(noPrazo(() => 1, 100)).toBe(1);
});
it('comparar linhas longas e diferentes tem orçamento para a página inteira', () => {
  const lado = (s: number) => Array.from({ length: 95 }, (_, i) => Array.from({ length: 330 }, (_, j) => (i * 7919 + j * s * 104729) % 9973).join(' ')).join('\n');
  const antes = Date.now();
  comparar(lado(1), lado(3));
  expect(Date.now() - antes).toBeLessThan(5_000);
}, 20_000);
