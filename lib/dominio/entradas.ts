/** O que chega da tela, conferido no servidor. O banco confere de novo tamanho e permissão. */
import { z } from 'zod';
import { aninhaDemais, TAMANHO_MAXIMO } from './markdown/arvore';
import { MODELOS, type Modelo } from './modelos';
import { numeroCanonico, registroCanonico } from './numero';

const linha = (t: z.ZodString) => t.trim().transform((v) => v.replace(/\s+/g, ' '));
const Titulo = linha(z.string().max(200, 'O título vai até 200 caracteres.')).pipe(z.string().min(3, 'O título precisa de 3 letras ou mais.'));
const Id = z.uuid();
const Numero = z.string().max(20).transform((v, c) => numeroCanonico(v) ?? (c.addIssue('Número inválido.'), z.NEVER));
const Base = z.int().min(1);
const Dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(v)), 'Confira a data.');

export const Criar = z.object({ titulo: Titulo, espacoId: z.uuid('Escolha um espaço.'), modelo: z.enum(Object.keys(MODELOS) as [Modelo, ...Modelo[]]) });
export const Gravar = z.object({
  numero: Numero, base: Base, titulo: Titulo, resumo: linha(z.string().max(500, 'O resumo vai até 500 caracteres.')),
  // NUL não entra em texto do Postgres. A quebra do Windows vira a comum, para a comparação não acusar o texto inteiro.
  corpo: z.string().transform((v) => v.replaceAll('\0', '').replace(/\r\n?/g, '\n')).pipe(z.string().max(TAMANHO_MAXIMO, 'O artigo vai até 200 mil caracteres. Divida em dois.').refine((v) => !aninhaDemais(v), 'Há listas ou citações dentro de outras em níveis demais.')),
  etiquetas: z.array(z.string().max(40)).max(12, 'Use até 12 etiquetas.'), comentario: linha(z.string().max(300, 'O comentário vai até 300 caracteres.')),
});
export const Publicar = z.object({ numero: Numero, base: Base, alcance: z.enum(['equipe', 'contas', 'publico']), reverAte: Dia.nullable() });
export const Restaurar = z.object({ numero: Numero, base: Base, revisao: Base });
export const Arquivar = z.object({ numero: Numero, arquivar: z.boolean() });
export const Mover = z.object({ numero: Numero, espacoId: Id });
export const Avaliar = z.object({ numero: Numero, ajudou: z.boolean(), comentario: linha(z.string().max(500, 'O comentário vai até 500 caracteres.')) });
const Registro = z.string().max(20).transform((v, c) => registroCanonico(v) ?? (c.addIssue('Use o número completo do registro, como INC0001234.'), z.NEVER));
export const Vincular = z.object({ numero: Numero, registro: Registro, usado: z.boolean() });
export const Desvincular = z.object({ numero: Numero, registro: Registro });
export const Pessoa = z.object({ id: Id.nullable(), nome: linha(z.string().max(120)).pipe(z.string().min(2, 'Informe o nome.')), email: z.string().trim().toLowerCase().max(254).pipe(z.email('Confira o e-mail.')), papel: z.enum(['pessoa', 'auditor', 'administrador']), ativa: z.boolean() });
export const Espaco = z.object({
  id: Id.nullable(), nome: linha(z.string().max(80)).pipe(z.string().min(2, 'Informe o nome.')), endereco: z.string().trim().min(2, 'Informe o endereço.').max(60).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use letras minúsculas sem acento, números e hífen.'),
  descricao: linha(z.string().max(300, 'A descrição vai até 300 caracteres.')), permitePublico: z.boolean(), arquivado: z.boolean(),
});
export const Membro = z.object({ espacoId: Id, pessoaId: Id, papel: z.enum(['leitor', 'editor']).nullable() });
export const Integracao = z.object({ nome: linha(z.string().max(80)).pipe(z.string().min(2, 'Informe o nome.')), alcance: z.enum(['publico', 'contas', 'tudo']), vincula: z.boolean() });
export const SoId = z.object({ id: Id });
export const SoNumero = Numero;
