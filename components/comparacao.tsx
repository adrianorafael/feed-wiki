/** Duas versões do texto, linha a linha. O sinal repete o que a cor diz. */
import { comparar } from '@/lib/dominio/diferencas';
import { plural } from '@/lib/formatos';

type Ficha = { titulo: string; resumo: string; etiquetas: string[] };
const NOMES = { titulo: 'Título', resumo: 'Resumo', etiquetas: 'Etiquetas' } as const;
/** O que mudou fora do texto. Nada, se é tudo igual. */
export function MudouNaFicha({ antes, depois }: { antes: Ficha; depois: Ficha }) {
  const mudou = (['titulo', 'resumo', 'etiquetas'] as const).flatMap((k) => { const x = [antes[k]].flat().join(', '), y = [depois[k]].flat().join(', '); return x !== y ? [[k, x, y] as const] : []; });
  if (!mudou.length) return null;
  return <section className="cartao" aria-label="Mudanças na ficha"><header><h2 className="t-titulo-4">Ficha</h2></header><dl className="ficha p-4">{mudou.map(([k, x, y]) => <div key={k} className="contents"><dt>{NOMES[k]}</dt><dd>De <del>{x || 'vazio'}</del> para <ins>{y || 'vazio'}</ins></dd></div>)}</dl></section>;
}

export function Comparacao({ antes, depois }: { antes: string; depois: string }) {
  const d = comparar(antes, depois);
  if (!d) return <p className="sec p-4">As duas versões são grandes e diferentes demais para comparar aqui. Abra cada uma.</p>;
  if (!d.entraram && !d.sairam) return <p className="sec p-4">O texto é igual nas duas.</p>;
  return (<>
    <p className="px-4 py-2 sec">{plural(d.entraram, 'linha entrou', 'linhas entraram')} e {plural(d.sairam, 'saiu', 'saíram')}.</p>
    <div className="comparacao" tabIndex={0} role="region" aria-label="Diferenças do texto"><table><tbody>{d.blocos.map((b, i) => b.tipo === 'pulo'
      ? <tr key={i} className="pulo"><td colSpan={4}>{plural(b.quantas, 'linha igual', 'linhas iguais')}</td></tr>
      : b.linhas.map((l, j) => { const T = l.tipo === 'saiu' ? 'del' : 'ins'; return (
        <tr key={`${i}-${j}`} className={l.tipo}><td className="n">{l.antes}</td><td className="n">{l.depois}</td><td className="n">{l.tipo === 'saiu' ? <>−<span className="visualmente-oculto">Saiu</span></> : l.tipo === 'entrou' ? <>+<span className="visualmente-oculto">Entrou</span></> : ''}</td>
          <td>{l.trechos.map((t, k) => (t.mudou ? <T key={k}>{t.texto}</T> : t.texto))}</td></tr>); }))}</tbody></table></div>
  </>);
}
