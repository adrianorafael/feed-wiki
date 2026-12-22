import Link from 'next/link';
import { Vazio } from '@/components/ui';

export default function NaoEncontrado() {
  return <Vazio pagina icone="busca" titulo="Não encontramos esta página"><p className="sec">Ela pode não existir, estar arquivada ou ser só para outra equipe.</p><Link className="link-texto" href="/buscar">Procurar nos artigos</Link></Vazio>;
}
