import { expect, it } from 'vitest';
import { comparar } from '@/lib/dominio/diferencas';
import { enderecoDe, etiqueta, lerEtiquetas } from '@/lib/dominio/etiquetas';
import { tipoDaImagem } from '@/lib/dominio/imagem';
import { artigosCitados, lerMarkdown, linkSeguro } from '@/lib/dominio/markdown/arvore';
import { artigoDoLink, numeroCanonico, registroCanonico } from '@/lib/dominio/numero';
import { celula, detalhesEmTexto } from '@/lib/dominio/trilha';
import { montarCsp } from '@/lib/seguranca/csp';
import { chaveDoIp, ipDoCliente } from '@/lib/seguranca/ip';
import { bearer, resumo, tokenNovo } from '@/lib/seguranca/segredo';
import { caminhoSeguro } from '@/lib/servidor/caminho';
import { filtroDaTrilha } from '@/lib/servidor/filtro-da-trilha';
import { acharBlocos } from '@/telas/editor/blocos';

it('número do artigo aceita as formas curtas e recusa o resto', () => {
  for (const t of ['kb-1', 'KB0000001', 'KB-1', ' kb1 ']) expect(numeroCanonico(t)).toBe('KB-0000001');
  for (const t of ['KB-0', 'KB-12345678', 'INC0000001', 'KB-1a', '']) expect(numeroCanonico(t)).toBeNull();
  expect(registroCanonico(' inc0001042 ')).toBe('INC0001042');
  expect(registroCanonico('INC1')).toBeNull();
  expect(artigoDoLink('/artigos/kb-2#passos')).toBe('KB-0000002');
  expect(artigoDoLink('/artigos/KB-0000002/editar')).toBeNull();
});
it('citação conta link e número solto, uma vez, e ignora código', () => {
  expect(artigosCitados(lerMarkdown('Veja [a](/artigos/KB-0000002), KB-0000003 e KB-0000003.\n\n`KB-0000004` KB0000005'))).toEqual(['KB-0000002', 'KB-0000003']);
});
it('link perigoso não passa', () => {
  for (const u of ['https://a.com/b', 'mailto:a@exemplo.com.br', '/artigos/KB-0000001', '#passos']) expect(linkSeguro(u)).toBe(u);
  for (const u of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java\tscript:alert(1)', 'data:text/html,x', '//mal.com', '/\\mal.com', 'vbscript:x', 'https://', '']) expect(linkSeguro(u)).toBeNull();
});
it('a volta do login fica neste site', () => {
  expect(caminhoSeguro('/artigos/KB-0000001?ver=atual')).toBe('/artigos/KB-0000001?ver=atual');
  for (const v of ['//mal.com', '/\\mal.com', 'https://mal.com', '/entrar?volta=/x', '/a\nb', null, 3, '/.//mal.com', `/${'a'.repeat(600)}`]) expect(caminhoSeguro(v)).toBe('/');
});
it('etiqueta e endereço', () => {
  expect(etiqueta('  Acesso  Remoto! ')).toBe('acesso-remoto');
  expect(lerEtiquetas('VPN, vpn, , Férias')).toEqual(['vpn', 'férias']);
  expect(lerEtiquetas(Array.from({ length: 20 }, (_, i) => `t${i}`).join(','))).toHaveLength(20);
  expect(enderecoDe('Jurídico & Contratos')).toBe('juridico-contratos');
});
it('comparação acha a palavra trocada e pula o que é igual', () => {
  const base = Array.from({ length: 30 }, (_, i) => `linha ${i}`).join('\n');
  const r = comparar(`${base}\nPrazo de 5 dias úteis\n`, `${base}\nPrazo de 7 dias úteis\n`)!;
  expect([r.entraram, r.sairam]).toEqual([1, 1]);
  expect(r.blocos[0]).toMatchObject({ tipo: 'pulo' });
  const linhas = r.blocos.flatMap((b) => (b.tipo === 'linhas' ? b.linhas : []));
  expect(linhas.filter((l) => l.tipo !== 'igual').map((l) => l.trechos.filter((t) => t.mudou).map((t) => t.texto).join(''))).toEqual(['5', '7']);
  expect(comparar('a', 'a')).toMatchObject({ entraram: 0, sairam: 0 });
});
it('tipo da imagem vem dos bytes', () => {
  expect(tipoDaImagem(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))).toBe('image/png');
  expect(tipoDaImagem(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe('image/jpeg');
  expect(tipoDaImagem(new TextEncoder().encode('RIFF1234WEBPVP8 '))).toBe('image/webp');
  for (const t of ['<svg xmlns="x"></svg>', '<html></html>', '', 'RIFF1234WAVEfmt ']) expect(tipoDaImagem(new TextEncoder().encode(t))).toBeNull();
});
it('CSV: fórmula vira texto, ponto e vírgula e aspas não quebram a linha', () => {
  expect(['=1+1', '+a', '-a', '@a', 'a;b', 'a"b', 'a\nb', null, 7].map(celula)).toEqual(["'=1+1", "'+a", "'-a", "'@a", '"a;b"', '"a""b"', '"a\nb"', '', '7']);
  expect(detalhesEmTexto({ revisao: 2, alcance: 'contas', rever_ate: '2027-06-20', comentario: '' })).toBe('revisão: 2; quem lê: quem tem conta; rever até: 20/06/2027');
});
it('filtro da trilha ignora o que não serve', () => {
  expect(filtroDaTrilha({ artigo: 'kb-1', acao: 'constructor', de: '2026-13-01', ate: '2026-12-01', antes: '-1' })).toEqual({ artigo: 'KB-0000001', ate: '2026-12-01' });
});
it('IP: vale o que o proxy escreveu, e o IPv6 conta pelo prefixo', () => {
  expect(ipDoCliente(new Headers({ 'x-forwarded-for': '1.1.1.1, 203.0.113.7' }), null)).toBe('203.0.113.7');
  expect(ipDoCliente(new Headers({ 'x-forwarded-for': 'mentira' }), null)).toBeNull();
  expect(chaveDoIp('2001:db8:0:1::9')).toBe(chaveDoIp('2001:db8:0:1:ffff::1'));
  expect(chaveDoIp('::ffff:203.0.113.7')).toBe('203.0.113.7');
});
it('token, resumo e CSP', () => {
  expect(tokenNovo()).toMatch(/^fwk_[\w-]{43}$/); expect(tokenNovo()).not.toBe(tokenNovo());
  expect(resumo('a')).toHaveLength(64);
  expect(bearer(new Headers({ authorization: 'bearer abc' }))).toBe('abc'); expect(bearer(new Headers({ authorization: 'Basic abc' }))).toBeNull();
  const csp = montarCsp('n', 'https://x.supabase.co/a');
  expect(csp).toContain("connect-src 'self' https://x.supabase.co;"); expect(csp).not.toMatch(/unsafe|\*/);
});
it('menu de blocos acha sem acento e pelo sinônimo', () => {
  expect(acharBlocos('citacao')[0]?.nome).toBe('Citação');
  expect(acharBlocos('checklist')[0]?.nome).toBe('Tarefas');
  expect(acharBlocos('zzz')).toEqual([]);
});
