'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useRecado } from '@/components/moldura';
import { Botao, Dialogo, Faixa } from '@/components/ui';
import { restaurar } from '@/lib/servidor/acoes';
import { tentar } from './tentar';

export function Restaurar({ numero, base, revisao }: { numero: string; base: number; revisao: number }) {
  const router = useRouter();
  const avisar = useRecado();
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState('');
  const [fazendo, comecar] = useTransition();
  return (<>
    <Botao tipo="terciario" aria-label={`Voltar a esta, a ${revisao}`} onClick={() => { setErro(''); setAberto(true); }}>Voltar a esta</Botao>
    {aberto && <Dialogo titulo={`Voltar ao texto da revisão ${revisao}?`} aoFechar={() => setAberto(false)}>
      <p>Cria a revisão {base + 1} com o texto antigo. Nada do histórico se perde, e quem lê só vê a mudança depois que você publicar.</p>
      {erro && <Faixa tom="critico" icone="erro"><span role="alert">{erro}</span></Faixa>}
      <div className="botoes acoes"><Botao onClick={() => setAberto(false)}>Cancelar</Botao><Botao tipo="primario" carregando={fazendo} onClick={() => comecar(async () => {
        const r = await tentar(restaurar({ numero, base, revisao }));
        if (!r.ok) { setErro(r.conflito ? 'O artigo mudou enquanto esta página estava aberta. Atualize e confira.' : r.erro); return; }
        setAberto(false); avisar(`Revisão ${r.revisao} criada. Falta publicar.`); router.push(`/artigos/${numero}?ver=atual`);
      })}>Voltar a este texto</Botao></div>
    </Dialogo>}
  </>);
}
