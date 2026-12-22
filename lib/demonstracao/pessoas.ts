/** Quem se pode ser na demonstração. Tudo fictício. */
export const PESSOAS_DA_DEMONSTRACAO = [
  { chave: 'marina', usuarioId: '11111111-1111-4111-8111-111111111111', nome: 'Marina Prado', papel: 'administrador', descricao: 'Administradora: tudo, inclusive pessoas e integrações' },
  { chave: 'rafael', usuarioId: '22222222-2222-4222-8222-222222222222', nome: 'Rafael Nunes', papel: 'pessoa', descricao: 'Editor de Infraestrutura, leitor de Atendimento' },
  { chave: 'livia', usuarioId: '33333333-3333-4333-8333-333333333333', nome: 'Lívia Campos', papel: 'pessoa', descricao: 'Editora de Atendimento e de Pessoas e RH' },
  { chave: 'otavio', usuarioId: '44444444-4444-4444-8444-444444444444', nome: 'Otávio Reis', papel: 'auditor', descricao: 'Auditor: lê tudo, não muda nada' },
  { chave: 'clara', usuarioId: '55555555-5555-4555-8555-555555555555', nome: 'Clara Dias', papel: 'pessoa', descricao: 'Colaboradora: lê o que é para quem tem conta' },
] as const;
export const VISITANTE = 'visitante';
export const COOKIE_DA_DEMONSTRACAO = 'feed-wiki-pessoa';
export const pessoaDaDemonstracao = (chave: string | undefined) => (chave === VISITANTE ? null : PESSOAS_DA_DEMONSTRACAO.find((p) => p.chave === chave) ?? PESSOAS_DA_DEMONSTRACAO[0]);
