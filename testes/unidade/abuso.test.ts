import { expect, it } from 'vitest';
import { comparar } from '@/lib/dominio/diferencas';
import { lerMarkdown } from '@/lib/dominio/markdown/arvore';
import { lerTudo } from '@/lib/servidor/leitura/ler';

it('referência não multiplica um endereço enorme', () => {
  const longo = `${'[a] '.repeat(20_000)}\n\n[a]: /${'b'.repeat(100_000)}`;
  expect(JSON.stringify(lerMarkdown(longo)).length).toBeLessThan(6_000_000);
  const medio = `${'[a] '.repeat(20_000)}\n\n[a]: /${'b'.repeat(1_900)}`;
  expect((JSON.stringify(lerMarkdown(medio)).match(/bbbb/g) ?? []).length * 4).toBeLessThan(300_000);
  expect(JSON.stringify(lerMarkdown('[a]\n\n[a]: /b'))).toContain('"url":"/b"');
});
it('nós demais são recusados; artigo denso no tamanho máximo, não', () => {
  expect(lerTudo('- a\n'.repeat(50_000))).toBeNull();
  expect(lerTudo('## Passo\n\nAbra o **painel** e siga o [guia](/artigos/KB-0000001).\n\n- um\n- dois\n\n'.repeat(2_300))).not.toBeNull();
}, 60_000);
it('comparar linhas longas e diferentes tem orçamento para a página inteira', () => {
  const lado = (s: number) => Array.from({ length: 95 }, (_, i) => Array.from({ length: 330 }, (_, j) => (i * 7919 + j * s * 104729) % 9973).join(' ')).join('\n');
  const antes = Date.now();
  comparar(lado(1), lado(3));
  expect(Date.now() - antes).toBeLessThan(5_000);
}, 20_000);
