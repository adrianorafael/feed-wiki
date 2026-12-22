import Link from 'next/link';

export default function NaoEncontrado() {
  return <main className="miolo mx-auto items-start"><h1 className="t-titulo-2">Não encontramos esta página</h1><p className="sec">Confira o endereço.</p><Link className="link-texto" href="/">Ir para o início</Link></main>;
}
