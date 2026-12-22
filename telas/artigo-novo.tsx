'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Botao, Faixa, Selecao, Texto, type Opcao } from '@/components/ui';
import { MODELOS, type Modelo } from '@/lib/dominio/modelos';
import { criar } from '@/lib/servidor/acoes';
import { tentar } from './tentar';

export function ArtigoNovo({ espacos, inicial }: { espacos: Opcao[]; inicial: string }) {
  const router = useRouter();
  const [titulo, setTitulo] = useState('');
  const [espacoId, setEspaco] = useState(inicial);
  const [modelo, setModelo] = useState<Modelo>('procedimento');
  const [erro, setErro] = useState<{ erro: string; campo?: string } | null>(null);
  const [fazendo, comecar] = useTransition();
  const de = (c: string) => (erro?.campo === c ? erro.erro : undefined);
  return (
    <form className="pilha texto-corrido" onSubmit={(e) => { e.preventDefault(); comecar(async () => { const r = await tentar(criar({ titulo, espacoId, modelo })); if (r.ok) router.push(`/artigos/${r.numero}/editar`); else setErro(r); }); }}>
      {erro && !['titulo', 'espacoId'].includes(erro.campo ?? '') && <Faixa tom="critico" icone="erro"><span role="alert">{erro.erro}</span></Faixa>}
      <Texto rotulo="Título" ajuda="Escreva como a pessoa procuraria. Ex.: VPN não conecta." maxLength={200} autoFocus value={titulo} onValor={setTitulo} erro={de('titulo')} />
      <Selecao rotulo="Espaço" vazio="Escolha" opcoes={espacos} value={espacoId} onValor={setEspaco} erro={de('espacoId')} />
      <fieldset className="grupo-campos pilha-p"><legend>Começar com</legend>{Object.entries(MODELOS).map(([k, m]) => (
        <label key={k} className="opcao !items-start"><input type="radio" name="modelo" value={k} checked={modelo === k} onChange={() => setModelo(k as Modelo)} /><span><strong className="font-medium">{m.nome}</strong><span className="block sec">{m.descricao}</span></span></label>))}</fieldset>
      <div className="acoes"><Botao tipo="primario" type="submit" carregando={fazendo}>Criar rascunho</Botao></div>
    </form>
  );
}
