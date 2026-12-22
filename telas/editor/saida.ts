'use client';
import { useEffect } from 'react';

const PERGUNTA = 'Há mudanças que você não gravou. Sair mesmo assim?';
type ComNavegacao = Window & { navigation?: { currentEntry?: { index: number } | null } };
const posicao = () => (window as ComNavegacao).navigation?.currentEntry?.index;

/** Com texto por gravar, pergunta antes de qualquer saída: link, busca, voltar, recarregar e fechar. */
export function useSaida(sujo: boolean) {
  useEffect(() => {
    if (!sujo) return;
    let aqui = posicao();
    let voltando = false;
    const barrar = (e: Event) => { if (confirm(PERGUNTA)) return false; e.preventDefault(); e.stopImmediatePropagation(); return true; };
    const fechar = (e: BeforeUnloadEvent) => e.preventDefault();
    const clique = (e: MouseEvent) => {
      const l = (e.target as HTMLElement).closest?.('a[href]');
      if (l && !e.ctrlKey && !e.metaKey && !e.shiftKey && !l.closest('.editor-texto') && l.getAttribute('target') !== '_blank') barrar(e);
    };
    const envio = (e: SubmitEvent) => { if ((e.target as HTMLElement).getAttribute('role') === 'search') barrar(e); };
    const seletor = document.querySelector<HTMLSelectElement>('.faixa-demo select');
    const pessoa = seletor?.value ?? '';
    const troca = (e: Event) => { if (seletor && e.target === seletor && barrar(e)) seletor.value = pessoa; };
    // O endereço já mudou quando o evento chega: quem fica volta para onde estava, antes de o Next trocar a página.
    const historico = (e: PopStateEvent) => {
      if (voltando) { voltando = false; e.stopImmediatePropagation(); return; }
      const agora = posicao();
      if (!barrar(e)) return;
      voltando = true;
      history.go(aqui !== undefined && agora !== undefined && aqui !== agora ? aqui - agora : 1);
    };
    const anotar = () => { aqui = posicao() ?? aqui; };
    anotar();
    addEventListener('beforeunload', fechar); addEventListener('popstate', historico, true);
    document.addEventListener('click', clique, true); document.addEventListener('submit', envio, true); document.addEventListener('change', troca, true);
    return () => {
      removeEventListener('beforeunload', fechar); removeEventListener('popstate', historico, true);
      document.removeEventListener('click', clique, true); document.removeEventListener('submit', envio, true); document.removeEventListener('change', troca, true);
    };
  }, [sujo]);
}
