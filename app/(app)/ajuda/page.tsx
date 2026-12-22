import type { Metadata } from 'next';
import { Conteudo } from '@/components/conteudo';
import { Cabecalho } from '@/components/ui';
import { lerMarkdown } from '@/lib/dominio/markdown/arvore';

export const metadata: Metadata = { title: 'Ajuda' };
const EXEMPLOS: [nome: string, markdown: string][] = [
  ['Texto', 'Texto com **negrito**, *itálico*, ~~riscado~~ e `código`.\n\n[Link para um site](https://exemplo.com.br)'],
  ['Listas', '1. Primeiro passo\n2. Segundo passo\n   - Detalhe\n\n- [x] Tarefa feita\n- [ ] Tarefa por fazer'],
  ['Aviso', '> [!WARNING]\n> Faça uma cópia antes.\n\nTambém valem NOTE, TIP, IMPORTANT e CAUTION.'],
  ['Trecho que abre e fecha', '<details>\n<summary>Ver o registro completo</summary>\n\nO texto fica recolhido até alguém abrir.\n\n</details>'],
  ['Tabela', '| Código | Significado |\n| --- | --- |\n| 691 | Senha recusada |\n| 809 | Porta bloqueada |'],
  ['Outro artigo', 'O número sozinho já vira link: KB-0000001.\n\nCom outro texto: [veja o passo a passo](/artigos/KB-0000001).'],
];
export default function Ajuda() {
  return (<>
    <Cabecalho titulo="Ajuda" />
    <div className="pilha max-w-(--layout-coluna-larga)">
      <section className="cartao corpo pilha-p"><h2 className="t-titulo-4">Como um artigo funciona</h2>
        <p>O artigo nasce como rascunho, com número próprio. Cada vez que alguém grava, o texto anterior fica no histórico com o nome de quem mudou. Quem lê só vê a última revisão publicada.</p>
        <p>Artigo não se apaga: arquive. O número continua dele para sempre, e os links não passam a apontar para outra coisa.</p></section>
      <section className="cartao corpo pilha-p"><h2 className="t-titulo-4">Quem lê</h2><dl className="ficha"><dt>Só a equipe</dt><dd>Membros do espaço, auditores e administradores. Bom para procedimento interno.</dd><dt>Quem tem conta</dt><dd>Qualquer pessoa cadastrada.</dd><dt>Público</dt><dd>Qualquer pessoa, sem entrar. O espaço precisa aceitar.</dd></dl></section>
      <section className="cartao corpo pilha-p"><h2 className="t-titulo-4">Atalhos do editor</h2><dl className="ficha">
        <dt><kbd>/</kbd></dt><dd>No começo da linha, abre a lista de blocos</dd><dt><kbd>[[</kbd></dt><dd>Cita outro artigo pelo assunto</dd><dt><kbd>Ctrl S</kbd></dt><dd>Grava o rascunho</dd><dt><kbd>Ctrl B</kbd> <kbd>Ctrl I</kbd></dt><dd>Negrito e itálico</dd><dt><kbd>Ctrl K</kbd></dt><dd>Link no texto selecionado</dd>
        <dt><kbd>Alt Shift ↑</kbd> <kbd>Alt Shift ↓</kbd></dt><dd>Move o bloco</dd><dt><kbd>Tab</kbd></dt><dd>Dentro de lista, aumenta o recuo. Em tabela, vai à próxima célula</dd><dt><kbd>#</kbd> <kbd>-</kbd> <kbd>1.</kbd> <kbd>&gt;</kbd></dt><dd>Com espaço, viram título, lista e citação</dd></dl></section>
      <section className="cartao"><header><h2 className="t-titulo-4">Markdown</h2></header>
        <p className="p-4 pb-0 sec">O texto é guardado em Markdown padrão, o CommonMark, com tabela, tarefa e riscado do GitHub. Serve em qualquer ferramenta que leia Markdown.</p>
        <ul className="lista">{EXEMPLOS.map(([nome, m]) => <li key={nome} className="pilha-p"><h3 className="t-corpo-m-forte">{nome}</h3><div className="metades"><pre className="p-3 rounded-m bg-superficie-rebaixada mono t-legenda whitespace-pre-wrap" tabIndex={0} aria-label={`${nome}, em Markdown`}>{m}</pre><Conteudo arvore={lerMarkdown(m)} titulos={null} feedsm={null} /></div></li>)}</ul></section>
    </div>
  </>);
}
