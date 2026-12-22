import { commonmark } from 'commonmark.json';
import type { Nodes } from 'mdast';
import { describe, expect, it } from 'vitest';
import { aninhaDemais, escreverMarkdown, lerMarkdown, textoDe, titulosDe } from '@/lib/dominio/markdown/arvore';
import { deEditor, paraEditor, type No } from '@/lib/dominio/markdown/editor';

const MARCAS = new Set(['strong', 'emphasis', 'delete', 'link']);
const FOLHAS = new Set(['text', 'inlineCode', 'image', 'break', 'html']);
/**
 * O que o texto diz, sem a forma de escrever: blocos aninhados e, dentro
 * deles, cada pedaço de texto com o conjunto de marcas. Ênfase dentro de
 * ênfase igual é uma só, e espaço não carrega marca.
 */
function significado(md: string): unknown {
  const folhas = (n: Nodes, marcas: string[]): [string, string][] => {
    if (MARCAS.has(n.type)) { const m = n.type === 'link' ? `link ${n.url} ${n.title ?? ''}` : n.type; return (n as { children: Nodes[] }).children.flatMap((f) => folhas(f, [...new Set([...marcas, m])].sort())); }
    if (n.type === 'text') return (n.value.match(/\s+|\S+/g) ?? []).map((t) => (t.trim() ? [t, marcas.join()] : [' ', '']));
    if (n.type === 'break') return [['\n', '']];
    if (n.type === 'image') return [[`imagem ${n.url} ${n.alt} ${n.title ?? ''}`, marcas.join()]];
    return [[`${n.type} ${(n as { value?: string }).value}`, marcas.join()]];
  };
  const bloco = (n: Nodes): unknown => {
    if (!('children' in n)) return [n.type, (n as { value?: string }).value ?? '', (n as { lang?: string }).lang ?? '', (n as { meta?: string }).meta ?? ''];
    const f = n.children as Nodes[];
    const { type } = n;
    const extra = n.type === 'heading' ? n.depth : n.type === 'list' ? [n.ordered, n.ordered ? n.start : 0] : n.type === 'listItem' ? n.checked ?? null : n.type === 'table' ? n.align : n.type === 'aviso' ? n.tipo : n.type === 'detalhes' ? [n.titulo, n.aberto] : null;
    if (f.length && f.every((x) => FOLHAS.has(x.type) || MARCAS.has(x.type)) && type !== 'root' && type !== 'blockquote' && type !== 'listItem') {
      const juntas: [string, string][] = [];
      for (const [t, m] of f.flatMap((x) => folhas(x, []))) { const u = juntas.at(-1); if (u && u[1] === m && !/^(imagem|html|inlineCode) |^\n$/.test(u[0]) && !/^(imagem|html|inlineCode) |^\n$/.test(t)) u[0] += t; else juntas.push([t, m]); }
      return [type, extra, juntas.filter(([t]) => t !== '')];
    }
    return [type, extra, f.map(bloco).filter((b) => !(Array.isArray(b) && b[0] === 'paragraph' && Array.isArray(b[2]) && !b[2].length))];
  };
  return bloco(lerMarkdown(md));
}
const volta = (md: string) => deEditor(paraEditor(md));
const nos = (n: No): string[] => [n.type, ...(n.content ?? []).flatMap(nos)];

describe('CommonMark', () => {
  it('os 652 exemplos passam pelo texto rico sem mudar de significado', () => {
    expect(commonmark).toHaveLength(652);
    const mudaram = commonmark.flatMap((e, i) => (JSON.stringify(significado(volta(e.markdown))) === JSON.stringify(significado(e.markdown)) ? [] : [`${i + 1} ${JSON.stringify(e.markdown)} => ${JSON.stringify(volta(e.markdown))}`]));
    expect(mudaram).toEqual([]);
  });
  it('gravar duas vezes dá o mesmo texto', () => {
    const mudaram = commonmark.filter((e) => volta(volta(e.markdown)) !== volta(e.markdown)).map((e) => [e.markdown, volta(e.markdown), volta(volta(e.markdown))]);
    expect(mudaram).toEqual([]);
  });
});

const RICO = `## Título com **força**

Texto com *itálico*, ~~riscado~~, \`código\`, **\`código forte\`** e [link](https://exemplo.com.br "dica").

> [!WARNING]
> Desligue a tomada antes.
>
> - um
> - dois

<details>
<summary>Ver o log &amp; mais</summary>

Dentro **do** bloco.

\`\`\`bash title=log
tail -f /var/log/x
\`\`\`

</details>

- [ ] pendente
- [x] feito

3. três
4. quatro

| Nome | Valor |
| :- | -: |
| a \\| b | 1 |

![Tela de entrada](/anexos/x)

---

Veja [KB-0000002](/artigos/KB-0000002).
`;

describe('recursos desta casa', () => {
  it('o artigo completo volta igual', () => expect(volta(RICO)).toBe(RICO));
  it('cada recurso tem nó próprio no editor', () => {
    const t = nos(paraEditor(RICO));
    for (const n of ['aviso', 'detalhes', 'taskItem', 'tableHeader', 'tableCell', 'codeBlock', 'image', 'horizontalRule']) expect(t).toContain(n);
    expect(t).not.toContain('bruto');
  });
  it('o que o editor não sabe fica guardado inteiro', () => {
    for (const md of ['<div align="center">oi</div>\n', '- [ ] a\n- b\n', '1. [x] a\n']) {
      expect(nos(paraEditor(md))).toContain('bruto');
      expect(volta(md)).toBe(md);
    }
    expect(volta('Tecle <kbd>F5</kbd> agora.\n')).toBe('Tecle <kbd>F5</kbd> agora.\n');
  });
  it('recolhível aninhado e sem par', () => {
    const dentro = '<details open>\n<summary>A</summary>\n\n<details>\n<summary>B</summary>\n\nfundo\n\n</details>\n\n</details>\n';
    expect(volta(dentro)).toBe(dentro);
    expect(nos(paraEditor('<details>\n<summary>A</summary>\n\nsem fim\n'))).toContain('bruto');
  });
  it('aviso só com a marca sozinha na linha', () => {
    expect(nos(paraEditor('> [!NOTE] texto\n'))).toContain('blockquote');
    expect(nos(paraEditor('> [!OUTRO]\n> texto\n'))).not.toContain('aviso');
    expect(volta('> [!TIP]\n')).toBe('> [!TIP]\n');
  });
  it('texto digitado que parece marcação sai escapado', () => {
    for (const t of ['# não é título', '1. não é lista', '- nem isto', '**nem isto**', '<b>nem isto</b>', '> nem citação', '[a](b)', '| a | b |', '***', '```', '[!NOTE]', '&amp;', 'a_b_c', '~~x~~']) {
      const md = deEditor({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }] });
      const p = lerMarkdown(md).children;
      expect(p).toHaveLength(1);
      expect([p[0]!.type, textoDe(p[0]!)]).toEqual(['paragraph', t]);
    }
  });
  it('espaço na ponta de uma marca sai dela', () => {
    const md = deEditor({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'um' }, { type: 'text', text: ' dois ', marks: [{ type: 'bold' }] }, { type: 'text', text: 'três' }] }] });
    expect(md).toBe('um **dois** três\n');
  });
  it('célula com mais de um parágrafo e linha curta continuam tabela', () => {
    const cel = (type: string, ...ps: string[]): No => ({ type, content: ps.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) });
    const md = deEditor({ type: 'doc', content: [{ type: 'table', content: [{ type: 'tableRow', content: [cel('tableHeader', 'a'), cel('tableHeader', 'b')] }, { type: 'tableRow', content: [cel('tableCell', 'x', 'y')] }] }] });
    expect(md).toBe('| a | b |\n| - | - |\n| x y | |\n');
  });
  it('títulos com âncora única e nível da página', () => {
    expect(titulosDe(lerMarkdown('# Ação\n\n## Passo\n\n## Passo\n\n## !\n')).map(({ no, ...t }) => { expect(no.type).toBe('heading'); return t; })).toEqual([
      { id: 's-acao', nivel: 2, texto: 'Ação' }, { id: 's-passo', nivel: 3, texto: 'Passo' }, { id: 's-passo-2', nivel: 3, texto: 'Passo' }, { id: 's-secao', nivel: 3, texto: '!' }]);
  });
  it('texto hostil não prende o leitor', () => {
    const degraus = Array.from({ length: 40 }, (_, i) => `${'  '.repeat(i)}- a`).join('\n');
    const t = Date.now();
    for (const md of ['>'.repeat(100_000), '- '.repeat(100_000), '> - '.repeat(50_000), '1. '.repeat(60_000), '['.repeat(60_000), '*a '.repeat(60_000), '<details>\n<summary>x</summary>\n\n'.repeat(1_500), degraus, Array.from({ length: 440 }, (_, i) => `${'  '.repeat(i)}- a`).join('\n')]) {
      expect(() => { escreverMarkdown(lerMarkdown(md)); paraEditor(md); }).not.toThrow();
    }
    expect(Date.now() - t).toBeLessThan(8_000);
  }, 20_000);
  it('aninhar demais é recusado, e lista comum não', () => {
    expect(aninhaDemais('- '.repeat(21))).toBe(true);
    expect(aninhaDemais('- a\n  - b\n    - c\n> > citação\n---\n* * *')).toBe(false);
  });
});
it('tirar a primeira coluna leva o alinhamento dela junto', () => {
  const doc = paraEditor('| a | b | c |\n| :-- | --: | :-: |\n| 1 | 2 | 3 |\n');
  for (const l of doc.content![0]!.content!) l.content!.shift();
  expect(deEditor(doc)).toContain('| -: | :-: |');
});
it('quebra de linha em célula volta como <br>; espaço no fim some', () => {
  const t = '| a |\n| - |\n| um<br>**dois**<br>três |\n';
  expect(deEditor(paraEditor(t))).toBe(t);
  expect(deEditor({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Veja ' }] }] })).toBe('Veja\n');
});
