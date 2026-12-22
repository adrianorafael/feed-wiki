import type { Resposta } from '@/lib/servidor/acoes';

/** Ação que não chegou ao servidor vira resposta com erro: a tela fica, com o que a pessoa digitou. */
export const tentar = <T extends object>(acao: Promise<Resposta<T>>): Promise<Resposta<T>> => acao.catch(() => ({ ok: false, erro: 'Sem conexão com o servidor. O que você escreveu continua aqui: tente de novo.' }));
