/** Campos sem estado, para formulário GET montado no servidor. */
import { useId, type ComponentProps } from 'react';
import { Icone, type Opcao } from './ui';

export function CampoSimples({ rotulo, classe = '', ...p }: { rotulo: string; classe?: string } & ComponentProps<'input'>) {
  const id = useId();
  return <div className={`campo ${classe}`}><label className="campo-rotulo" htmlFor={id}>{rotulo}</label><input id={id} className="controle" {...p} /></div>;
}
export function SelecaoSimples({ rotulo, opcoes, vazio, classe = '', ...p }: { rotulo: string; classe?: string; opcoes: readonly Opcao[]; vazio: string } & ComponentProps<'select'>) {
  const id = useId();
  return <div className={`campo ${classe}`}><label className="campo-rotulo" htmlFor={id}>{rotulo}</label><span className="controle-com-icone"><select id={id} className="controle pr-9" {...p}><option value="">{vazio}</option>{opcoes.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select><Icone nome="seta-baixo" tamanho={16} /></span></div>;
}
