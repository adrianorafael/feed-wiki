/** Erros que o servidor pode mostrar à pessoa. O resto é falha interna. */
export class AcessoNegado extends Error {
  constructor(mensagem = 'Você não tem permissão para isto.') { super(mensagem); this.name = 'AcessoNegado'; }
}
export class NaoEncontrado extends Error {
  constructor(mensagem = 'Não encontramos o que você pediu. Atualize a página.') { super(mensagem); this.name = 'NaoEncontrado'; }
}
/** Outra pessoa gravou antes. */
export class Conflito extends Error {
  constructor(mensagem = 'Outra pessoa gravou este artigo enquanto você editava.') { super(mensagem); this.name = 'Conflito'; }
}
/** Regra do banco com mensagem para a pessoa. */
export class Recusado extends Error {
  constructor(mensagem: string) { super(mensagem); this.name = 'Recusado'; }
}

/** Traduz o erro do Postgres. Só a mensagem de WK422, que nós escrevemos, chega à pessoa. */
export function traduzir(erro: unknown): unknown {
  const e = erro as { code?: string; message?: string; constraint_name?: string; constraint?: string };
  const regra = e.constraint_name ?? e.constraint;
  switch (e.code) {
    case '42501': return new AcessoNegado();
    case 'WK404': return new NaoEncontrado();
    case 'WK409': return new Conflito();
    case 'WK422': return new Recusado(e.message ?? 'Confira os dados.');
    case '23505': return new Recusado(regra === 'pessoas_email' ? 'Outra pessoa já usa este e-mail.' : regra === 'espacos_endereco' ? 'Já existe um espaço com este endereço.' : 'Este registro já existe. Atualize a página.');
    case '23514': case '22001': case '23502': return new Recusado('Algum campo está fora do tamanho ou do formato aceito. Confira e tente de novo.');
    case '55P03': case '57014': return new Recusado('O sistema está ocupado. Tente de novo.');
    default: return erro;
  }
}
/** Erro cuja mensagem pode ir para a tela. */
export const paraAPessoa = (e: unknown): e is Error => e instanceof AcessoNegado || e instanceof NaoEncontrado || e instanceof Conflito || e instanceof Recusado;
