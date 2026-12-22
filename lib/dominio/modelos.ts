/** Modelos do artigo novo. Texto de partida: a pessoa apaga o que não usar. */
export const MODELOS = {
  branco: { nome: 'Em branco', descricao: 'Comece do zero.', corpo: '' },
  procedimento: {
    nome: 'Procedimento do time', descricao: 'Passos que o time segue ao atender um chamado.',
    corpo: '## Quando usar\n\nDescreva a situação que leva a este procedimento.\n\n## Antes de começar\n\n- [ ] Acesso necessário\n- [ ] Informação que o chamado precisa ter\n\n## Passos\n\n1. Primeiro passo\n2. Segundo passo\n\n## Como saber que deu certo\n\nO que conferir antes de encerrar o chamado.\n\n## Se não resolver\n\nPara quem encaminhar e com quais informações.\n',
  },
  orientacao: {
    nome: 'Orientação ao usuário', descricao: 'Explica como fazer ou como pedir algo.',
    corpo: '## Para que serve\n\nDiga em uma frase o que a pessoa consegue ao final.\n\n## Como fazer\n\n1. Primeiro passo\n2. Segundo passo\n\n> [!TIP]\n> Um atalho ou cuidado que evita erro comum.\n\n## Ainda precisa de ajuda?\n\nQual solicitação abrir e o que informar nela.\n',
  },
  solucao: {
    nome: 'Solução de problema', descricao: 'Sintoma, causa e contorno de um erro conhecido.',
    corpo: '## Sintomas\n\nO que a pessoa vê, com a mensagem de erro exata.\n\n## Causa\n\nPor que acontece.\n\n## Contorno\n\n1. O que fazer agora\n\n## Solução definitiva\n\nO que falta para o problema não voltar.\n',
  },
  politica: {
    nome: 'Política ou processo', descricao: 'Regra, responsáveis e exceções.',
    corpo: '## Regra\n\nO que vale e para quem.\n\n## Responsáveis\n\n| Papel | Responsabilidade |\n| --- | --- |\n| Quem pede | |\n| Quem aprova | |\n\n## Exceções\n\nQuando a regra não vale e quem autoriza.\n',
  },
} as const;
export type Modelo = keyof typeof MODELOS;
export const ehModelo = (v: unknown): v is Modelo => typeof v === 'string' && Object.hasOwn(MODELOS, v);
