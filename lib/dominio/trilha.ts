/** Nomes das ações da trilha, como a pessoa lê. */
export const ACOES: Record<string, string> = {
  'artigo.criado': 'Criou o artigo', 'artigo.gravado': 'Gravou uma revisão', 'artigo.publicado': 'Publicou', 'artigo.restaurado': 'Voltou a uma revisão', 'artigo.alcance': 'Mudou quem lê', 'artigo.conferido': 'Reviu e renovou o prazo', 'artigo.arquivado': 'Arquivou', 'artigo.reaberto': 'Reabriu',
  'artigo.movido': 'Moveu de espaço', 'artigo.imagem': 'Enviou imagem', 'artigo.vinculado': 'Ligou a um registro', 'artigo.desvinculado': 'Desligou de um registro',
  'pessoa.cadastrada': 'Cadastrou pessoa', 'pessoa.alterada': 'Alterou pessoa', 'espaco.criado': 'Criou espaço', 'espaco.alterado': 'Alterou espaço', 'espaco.permissao': 'Mudou a equipe do espaço', 'integracao.criada': 'Criou integração', 'integracao.revogada': 'Revogou integração',
};
const CAMPOS: Record<string, string> = { revisao: 'revisão', comentario: 'comentário', alcance: 'quem lê', rever_ate: 'rever até', restaurada_de: 'texto da revisão', de: 'de', para: 'para', nome: 'nome', registro: 'registro', usado_na_resolucao: 'usado na resolução', papel: 'papel', ativa: 'ativa', endereco: 'endereço', permite_publico: 'aceita público', arquivado: 'arquivado', vincula: 'liga registros', pessoa: 'pessoa', titulo: 'título', email_trocado: 'e-mail trocado', nome_anterior: 'nome anterior' };
const VALORES: Record<string, string> = { equipe: 'só a equipe', contas: 'quem tem conta', publico: 'público', tudo: 'todos os publicados', editor: 'edita', leitor: 'só lê' };
const valor = (v: unknown): string => (typeof v === 'string' && Object.hasOwn(VALORES, v) ? VALORES[v]! : typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split('-').reverse().join('/') : typeof v === 'boolean' ? (v ? 'sim' : 'não') : v === null ? 'nenhum' : typeof v === 'object' ? JSON.stringify(v) : String(v));
export const detalhesEmTexto = (d: Record<string, unknown>): string => Object.entries(d).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${CAMPOS[k] ?? k}: ${valor(v)}`).join('; ');

/** Célula de CSV. Planilha executa célula que começa com = + - @: o apóstrofo a mantém como texto. */
export const celula = (v: string | number | null): string => { const t = String(v ?? ''); const s = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t; return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
