/** Os blocos do menu `/` e da barra. */
import type { ChainedCommands } from '@tiptap/core';
import type { NomeDoIcone } from '@/components/ui';
import type { TipoDeAviso } from '@/lib/dominio/markdown/arvore';

export type Pedido = 'imagem' | 'artigo';
export type Bloco = { nome: string; ajuda: string; icone: NomeDoIcone; termos: string; fazer: ((c: ChainedCommands) => ChainedCommands) | Pedido };
const aviso = (nome: string, tipo: TipoDeAviso, icone: NomeDoIcone, ajuda: string): Bloco => ({ nome, ajuda, icone, termos: 'aviso destaque callout', fazer: (c) => c.wrapIn('aviso', { tipo }) });
export const BLOCOS: Bloco[] = [
  { nome: 'Título', ajuda: 'Abre uma seção', icone: 'h2', termos: 'h2 secao', fazer: (c) => c.setNode('heading', { level: 2 }) },
  { nome: 'Subtítulo', ajuda: 'Divide a seção', icone: 'h3', termos: 'h3', fazer: (c) => c.setNode('heading', { level: 3 }) },
  { nome: 'Título menor', ajuda: 'Terceiro nível', icone: 'h4', termos: 'h4', fazer: (c) => c.setNode('heading', { level: 4 }) },
  { nome: 'Texto', ajuda: 'Parágrafo comum', icone: 'paragrafo', termos: 'paragrafo', fazer: (c) => c.setNode('paragraph') },
  { nome: 'Passos numerados', ajuda: '1, 2, 3', icone: 'numerada', termos: 'lista ordenada numeros', fazer: (c) => c.toggleOrderedList() },
  { nome: 'Lista', ajuda: 'Com marcadores', icone: 'lista', termos: 'marcadores bullet', fazer: (c) => c.toggleBulletList() },
  { nome: 'Tarefas', ajuda: 'Com caixas para marcar', icone: 'tarefas', termos: 'checklist caixa todo', fazer: (c) => c.toggleTaskList() },
  { nome: 'Outro artigo', ajuda: 'Cita e liga a um artigo da base', icone: 'livro', termos: 'link citar kb referencia', fazer: 'artigo' },
  { nome: 'Imagem', ajuda: 'Do computador, até 3 MB', icone: 'imagem', termos: 'foto print tela', fazer: 'imagem' },
  { nome: 'Tabela', ajuda: 'Com cabeçalho', icone: 'tabela', termos: 'grade colunas', fazer: (c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }) },
  aviso('Nota', 'NOTE', 'info', 'Informação que ajuda'),
  aviso('Dica', 'TIP', 'dica', 'Atalho ou jeito melhor'),
  aviso('Importante', 'IMPORTANT', 'aviso', 'Não pode passar batido'),
  aviso('Atenção', 'WARNING', 'atencao', 'Evita um problema'),
  aviso('Cuidado', 'CAUTION', 'perigo', 'Risco de perda ou parada'),
  { nome: 'Trecho que abre e fecha', ajuda: 'Guarda detalhe longo', icone: 'recolher', termos: 'recolhivel toggle detalhes', fazer: (c) => c.wrapIn('detalhes') },
  { nome: 'Código', ajuda: 'Comando ou configuração', icone: 'bloco', termos: 'comando script', fazer: (c) => c.setNode('codeBlock') },
  { nome: 'Citação', ajuda: 'Texto de outra fonte', icone: 'citacao', termos: 'quote', fazer: (c) => c.toggleBlockquote() },
  { nome: 'Linha divisória', ajuda: 'Separa assuntos', icone: 'regua', termos: 'hr separador', fazer: (c) => c.setHorizontalRule() },
];
const limpo = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Primeiro os que começam pelo texto; depois os que o têm no nome ou nos termos. */
export function acharBlocos(busca: string): Bloco[] {
  const q = limpo(busca);
  if (!q) return BLOCOS;
  const peso = (b: Bloco) => (limpo(b.nome).startsWith(q) ? 0 : limpo(b.nome).split(' ').some((p) => p.startsWith(q)) ? 1 : b.termos.split(' ').some((p) => p.startsWith(q)) ? 2 : 9);
  return BLOCOS.filter((b) => peso(b) < 9).sort((a, b) => peso(a) - peso(b));
}
