/** Peças de artigo que o servidor monta. */
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Alcance, Cartao, Estado } from '@/lib/dados/artigos';
import { data } from '@/lib/formatos';
import { Etiqueta, Icone, type NomeDoIcone } from './ui';

export const ALCANCES: Record<Alcance, [nome: string, icone: NomeDoIcone, explica: string]> = {
  equipe: ['Só a equipe', 'cadeado', 'Membros do espaço, auditores e administradores.'],
  contas: ['Quem tem conta', 'conta', 'Qualquer pessoa cadastrada.'],
  publico: ['Público', 'mundo', 'Qualquer pessoa com o endereço, sem entrar.'],
};
export function EtiquetaDoAlcance({ alcance }: { alcance: Alcance }) {
  const [nome, icone] = ALCANCES[alcance];
  return <Etiqueta tom={alcance === 'publico' ? 'informacao' : 'neutro'} icone={icone}>{nome}</Etiqueta>;
}
export function EtiquetaDoEstado({ estado, pendente }: { estado: Estado; pendente?: boolean }) {
  if (estado === 'rascunho') return <Etiqueta tom="alerta" icone="rascunho">Rascunho</Etiqueta>;
  if (estado === 'arquivado') return <Etiqueta tom="neutro" icone="arquivo">Arquivado</Etiqueta>;
  return pendente ? <Etiqueta tom="alerta" icone="relogio">Revisão por publicar</Etiqueta> : <Etiqueta tom="sucesso" icone="ok">Publicado</Etiqueta>;
}

export function Resultado({ a, trecho, children }: { a: Cartao; trecho?: string; children?: ReactNode }) {
  const texto = a.resumo || trecho;
  return (
    <li className="resultado">
      <Link href={`/artigos/${a.numero}`} className="titulo-link t-corpo-g">{a.titulo}</Link>
      {texto && <p className="sec">{texto}</p>}
      <div className="meta"><span className="mono">{a.numero}</span><span>{a.espaco}</span><span>{data(a.em)}</span>
        {a.alcance === 'equipe' && <span className="fila !gap-1"><Icone nome="cadeado" tamanho={16} />Só a equipe</span>}{children}</div>
    </li>
  );
}

/** Anterior e próxima, sem contar o total: contar tudo custaria mais que a página. */
export function Paginas({ pagina, temMais, endereco }: { pagina: number; temMais: boolean; endereco: (p: number) => string }) {
  if (pagina === 1 && !temMais) return null;
  return (
    <nav className="acoes" aria-label="Páginas">
      {pagina > 1 && <Link className="botao botao--secundario" href={endereco(pagina - 1)} rel="prev"><span>Página anterior</span></Link>}
      <span className="sec">Página {pagina}</span>
      {temMais && <Link className="botao botao--secundario" href={endereco(pagina + 1)} rel="next"><span>Próxima página</span></Link>}
    </nav>
  );
}
export const consulta = (v: Record<string, string | number | undefined>) => { const q = new URLSearchParams(Object.entries(v).flatMap(([k, x]) => (x ? [[k, String(x)]] : []))).toString(); return q ? `?${q}` : ''; };
