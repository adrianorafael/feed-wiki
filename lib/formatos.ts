/** Datas e números como o FeedSM escreve: 03/12/2026 às 17:31. */
const FUSO = 'America/Sao_Paulo';
const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric' });
const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
const horaCheia = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const data = (d: Date) => dia.format(d);
export const dataHora = (d: Date, segundos = false) => `${dia.format(d)} às ${(segundos ? horaCheia : hora).format(d)}`;
/** Data sem hora, `2026-12-22`, sem passar por fuso. */
export const dataSimples = (v: string) => v.split('-').reverse().join('/');
export const plural = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
/** Hoje em São Paulo, `2026-12-22`. */
export const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
