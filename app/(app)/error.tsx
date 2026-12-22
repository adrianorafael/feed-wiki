'use client';
import { Botao, Vazio } from '@/components/ui';

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return <Vazio pagina icone="erro" titulo="Não conseguimos abrir esta página"><p className="sec">Tente de novo. Se continuar, avise quem cuida da instalação.</p><Botao icone="recarregar" onClick={reset}>Tentar de novo</Botao></Vazio>;
}
