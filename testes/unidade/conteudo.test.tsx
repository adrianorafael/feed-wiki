import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { commonmark } from 'commonmark.json';
import { expect, it } from 'vitest';
import { Conteudo } from '@/components/conteudo';
import { lerMarkdown } from '@/lib/dominio/markdown/arvore';

const html = (md: string, titulos: Record<string, string> | null = {}, feedsm: string | null = null) => renderToStaticMarkup(createElement(Conteudo, { arvore: lerMarkdown(md), titulos, feedsm }));

it('nenhum ataque vira elemento ou endereço', () => {
  const h = html(['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '[a](javascript:alert(1))', '[b](data:text/html,x)', '![c](javascript:alert(1))', '![d](https://espia.com/p.png)', '<details><summary><img src=x onerror=alert(1)></summary>\n\nx\n\n</details>', '[e]: javascript:alert(1)', '[e]', '`<b>`'].join('\n\n'));
  expect(h).not.toMatch(/<script|<img|<[a-z]+[^>]*\son\w+=|(?:href|src)="(?:javascript|data):/i);
  expect(h).toContain('&lt;script&gt;');
  // Imagem de fora vira link: abrir o artigo não avisa o outro site.
  expect(h).toContain('href="https://espia.com/p.png"');
});
it('os exemplos do CommonMark viram página sem erro e sem HTML vivo', () => {
  for (const { markdown } of commonmark) expect(html(markdown)).not.toMatch(/<(script|style|iframe|object|embed|base|form)\b|(?:href|src)="(?:javascript|data|vbscript):/i);
});
it('artigo que não existe e artigo que a pessoa não lê ficam iguais', () => {
  const h = html('[x](/artigos/KB-0000008) KB-0000001 KB-0000002', { 'KB-0000001': 'VPN' });
  expect(h).toContain('KB-0000001 VPN');
  expect(h.match(/class="falta"/g)).toHaveLength(2);
});
it('registro só vira link com o FeedSM configurado', () => {
  expect(html('INC0001042')).not.toContain('<a');
  expect(html('INC0001042', {}, 'https://f.com')).toContain('href="https://f.com/registros/INC0001042"');
});
it('título dentro de citação não toma a âncora do seguinte', () => {
  expect(html('## Alfa\n\n> ## Dentro\n\n## Beta')).toMatch(/<h2 id="s-alfa">Alfa<\/h2>.*<h2>Dentro<\/h2>.*<h2 id="s-beta">Beta<\/h2>/s);
});
