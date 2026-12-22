'use client';
/** Formulário GET que só leva ao endereço o que foi preenchido. Só o botão envia: mudar uma lista não troca a página. */
import { useRouter } from 'next/navigation';
import { useRef, type ReactNode } from 'react';
import { Botao } from './ui';

export function Filtros({ acao, rotulo = 'Buscar', children }: { acao: string; rotulo?: string; children: ReactNode }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const ir = () => {
    const q = new URLSearchParams([...new FormData(form.current!)].filter((p): p is [string, string] => typeof p[1] === 'string' && p[1].trim() !== '')).toString();
    router.push(acao + (q ? `?${q}` : ''));
  };
  return <form ref={form} action={acao} className="filtros" role="search" onSubmit={(e) => { e.preventDefault(); ir(); }}>{children}<Botao type="submit">{rotulo}</Botao></form>;
}
