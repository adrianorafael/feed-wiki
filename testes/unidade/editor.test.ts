import { getSchema } from '@tiptap/core';
import { commonmark } from 'commonmark.json';
import { expect, it } from 'vitest';
import { deEditor, paraEditor, type No } from '@/lib/dominio/markdown/editor';
import { MODELOS } from '@/lib/dominio/modelos';
import { extensoes } from '@/telas/editor/extensoes';

const esquema = getSchema(extensoes());
const NOSSOS = ['> [!NOTE]\n> Oi\n>\n> - item', '<details open>\n<summary>T</summary>\n\nx\n\n</details>', '| a | b |\n| :- | -: |\n| **x** `y` | ![i](/anexos/a) |', '- [x] a\n  - [ ] b', '- [ ] a\n- b', '1. [ ] a', '~~a~~ <b>b</b>', '', '[a](javascript:alert)'];
it('todo documento que a ponte monta cabe no esquema do editor, e volta igual depois de passar por ele', () => {
  const todos = [...commonmark.map((e) => e.markdown), ...NOSSOS, ...Object.values(MODELOS).map((m) => m.corpo)];
  for (const m of todos) {
    const doc = esquema.nodeFromJSON(paraEditor(m));
    expect(() => doc.check(), JSON.stringify(m)).not.toThrow();
    expect(deEditor(doc.toJSON() as No), JSON.stringify(m)).toBe(deEditor(paraEditor(m)));
  }
});
