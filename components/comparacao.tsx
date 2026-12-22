/** Duas versões do texto, linha a linha. O sinal repete o que a cor diz. */
import { comparar } from '@/lib/dominio/diferencas';
import { plural } from '@/lib/formatos';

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
