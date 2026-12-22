/** Conteúdo fictício. Entra pelas funções da instalação, então a trilha e os selos são de verdade. */
import type { Tx } from '@/lib/dados/conexao';
import { PESSOAS_DA_DEMONSTRACAO } from './pessoas';

type Motor = <T>(leitura: boolean, f: (tx: Tx) => Promise<T>) => Promise<T>;
type Chave = (typeof PESSOAS_DA_DEMONSTRACAO)[number]['chave'];
type Artigo = { espaco: string; titulo: string; resumo: string; etiquetas: string[]; alcance: 'equipe' | 'contas' | 'publico' | null; quem: Chave; corpos: [texto: string, comentario: string][]; reverEm?: number; vinculos?: [string, boolean][]; pendente?: boolean };

const VPN = `## Quando usar

O chamado fala em VPN que não conecta, cai sozinha ou pede a senha de novo. Se o computador é novo, siga antes o KB-0000003.

## Antes de começar

- [ ] Confirmar o nome do computador e o usuário
- [ ] Perguntar se outra pessoa no mesmo lugar também está sem acesso
- [ ] Conferir se há incidente aberto para o serviço, como o INC0001042

> [!WARNING]
> Se mais de três pessoas relatarem a queda em dez minutos, pare aqui e abra um incidente maior.

## Passos

1. Peça para a pessoa fechar o cliente de VPN por completo, inclusive na bandeja.
2. Confira a hora do computador. Diferença maior que cinco minutos **derruba o certificado**.
3. Limpe o perfil salvo e importe de novo:

   \`\`\`powershell
   Remove-VpnConnection -Name "Empresa" -Force
   Add-VpnConnection -Name "Empresa" -ServerAddress "vpn.exemplo.com.br"
   \`\`\`
4. Peça para conectar e abrir a intranet.

## Códigos de erro mais comuns

| Código | O que significa | O que fazer |
| :-- | :-- | :-- |
| 691 | Usuário ou senha recusados | Seguir [Redefinir a própria senha](/artigos/KB-0000002) |
| 809 | A rede bloqueia a porta | Testar com o celular como roteador |
| 868 | O nome não resolve | Trocar o DNS para automático |

<details>
<summary>Como coletar o registro do cliente</summary>

No menu da bandeja, escolha **Exportar diagnóstico** e anexe o arquivo ao chamado. Ele não contém senha.

</details>

## Se não resolver

Encaminhe para Redes com o código de erro, a hora da tentativa e o arquivo de diagnóstico.
`;

const ARTIGOS: Artigo[] = [
  { espaco: 'infraestrutura', titulo: 'VPN não conecta: diagnóstico e correção', resumo: 'Passos do time para restabelecer a VPN de uma pessoa, com os códigos de erro mais comuns.', etiquetas: ['vpn', 'rede', 'acesso-remoto'], alcance: 'equipe', quem: 'rafael', reverEm: 90,
    corpos: [[VPN.replace(/\n<details>[\s\S]*<\/details>\n/, '').replace('| 868 | O nome não resolve | Trocar o DNS para automático |\n', ''), 'Primeira versão'], [VPN, 'Código 868 e coleta do registro']], vinculos: [['INC0001042', true], ['INC0001077', false]] },
  { espaco: 'atendimento', titulo: 'Redefinir a própria senha', resumo: 'Troque sua senha sem abrir chamado, em menos de dois minutos.', etiquetas: ['senha', 'acesso'], alcance: 'publico', quem: 'livia', reverEm: 180, vinculos: [['REQ0000310', true]],
    corpos: [[`## O que você precisa

O celular cadastrado, com sinal ou internet.

## Como fazer

1. Na tela de entrada, escolha **Esqueci minha senha**.
2. Informe seu e-mail de trabalho.
3. Digite o código que chegar no celular.
4. Crie uma senha nova, com pelo menos 14 caracteres.

> [!TIP]
> Uma frase com espaços é mais fácil de lembrar e mais difícil de adivinhar.

## Trocou de número de celular?

Abra uma solicitação de **Atualização de cadastro** e informe o número novo. Veja [Como abrir uma solicitação](/artigos/KB-0000004).
`, 'Primeira versão']] },
  { espaco: 'infraestrutura', titulo: 'Preparar um notebook novo', resumo: 'Da caixa até a entrega para a pessoa.', etiquetas: ['notebook', 'entrada-de-pessoas'], alcance: 'equipe', quem: 'rafael', reverEm: 7,
    corpos: [[`## Passos

- [ ] Registrar o patrimônio no FeedSM
- [ ] Aplicar a imagem padrão
- [ ] Instalar a VPN e testar, como em [VPN não conecta](/artigos/KB-0000001)
- [ ] Ativar a criptografia do disco

> [!IMPORTANT]
> Sem criptografia ativa, o equipamento não sai da bancada.
`, 'Primeira versão']] },
  { espaco: 'atendimento', titulo: 'Como abrir uma solicitação', resumo: 'O caminho no portal, o que informar e quanto tempo leva.', etiquetas: ['portal', 'solicitação'], alcance: 'publico', quem: 'livia', pendente: true,
    corpos: [[`## Para que serve

Pedir acesso, equipamento ou informação e acompanhar o andamento.

## Como fazer

1. Entre no portal e escolha **Nova solicitação**.
2. Procure o serviço pelo nome. Exemplo: *acesso a sistema*.
3. Preencha o formulário e confirme.

Você recebe o número da solicitação, como REQ0000310, e um e-mail a cada mudança.

## Prazos

| Tipo | Prazo |
| --- | --- |
| Acesso a sistema | 1 dia útil |
| Equipamento | 5 dias úteis |

Não sabe a senha do portal? Veja [Redefinir a própria senha](/artigos/KB-0000002).
`, 'Primeira versão'], [`## Para que serve

Pedir acesso, equipamento ou informação e acompanhar o andamento.

## Como fazer

1. Entre no portal e escolha **Nova solicitação**.
2. Procure o serviço pelo nome. Exemplo: *acesso a sistema*.
3. Anexe a aprovação da sua liderança, se o serviço pedir.
4. Preencha o formulário e confirme.

Você recebe o número da solicitação, como REQ0000310, e um e-mail a cada mudança.

## Prazos

| Tipo | Prazo |
| --- | --- |
| Acesso a sistema | 1 dia útil |
| Equipamento | 7 dias úteis |

Não sabe a senha do portal? Veja [Redefinir a própria senha](/artigos/KB-0000002).
`, 'Prazo novo de equipamento']] },
  { espaco: 'pessoas-e-rh', titulo: 'Pedido de férias: regra e prazos', resumo: 'Quem aprova, com quanta antecedência pedir e como dividir.', etiquetas: ['férias', 'processo'], alcance: 'contas', quem: 'livia', reverEm: 365,
    corpos: [[`## Regra

As férias podem ser divididas em até três períodos. Um deles precisa ter **14 dias ou mais**.

## Prazo

Peça com 45 dias de antecedência. A liderança responde em até 5 dias úteis.

## Como pedir

Abra a solicitação **Férias** no portal. O passo a passo está em KB-0000004.
`, 'Primeira versão']] },
  { espaco: 'infraestrutura', titulo: 'Reiniciar a fila de impressão', resumo: '', etiquetas: ['impressora'], alcance: null, quem: 'rafael', corpos: [['## Sintomas\n\nO documento fica como **Imprimindo** e nada sai.\n\n## Contorno\n\n```powershell\nRestart-Service Spooler\n```\n', 'Rascunho']] },
];

export async function semear(motor: Motor): Promise<void> {
  const como = <T>(chave: Chave, f: (tx: Tx) => Promise<T>) => motor(false, async (tx) => {
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: PESSOAS_DA_DEMONSTRACAO.find((p) => p.chave === chave)!.usuarioId })}, true)`;
    await tx`set local role wiki_pessoa`;
    return f(tx);
  });
  const espacos = new Map<string, string>();
  await como('marina', async (tx) => {
    for (const [endereco, nome, descricao, publico] of [
      ['infraestrutura', 'Infraestrutura', 'Procedimentos internos de rede, servidores e estações.', false],
      ['atendimento', 'Atendimento', 'Orientações para quem usa os serviços e roteiros da central.', true],
      ['pessoas-e-rh', 'Pessoas e RH', 'Regras, prazos e processos de pessoas.', false],
    ] as const) espacos.set(endereco, (await tx<{ v: string }>`select wiki.gravar_espaco(null, ${endereco}, ${nome}, ${descricao}, ${publico}::boolean, false) as v`)[0]!.v);
    const pessoas = new Map((await tx<{ id: string; nome: string }>`select id, nome from wiki.listar_pessoas()`).map((p) => [p.nome, p.id]));
    for (const [e, p, papel] of [['infraestrutura', 'Rafael Nunes', 'editor'], ['atendimento', 'Rafael Nunes', 'leitor'], ['atendimento', 'Lívia Campos', 'editor'], ['pessoas-e-rh', 'Lívia Campos', 'editor']] as const) await tx`select wiki.definir_membro(${espacos.get(e)!}::uuid, ${pessoas.get(p)!}::uuid, ${papel})`;
  });
  // Os números saem na ordem: os textos citam KB-0000001 a KB-0000005. Todos nascem antes, para as referências se acharem.
  const numeros: string[] = [];
  for (const a of ARTIGOS) numeros.push(await como(a.quem, async (tx) => (await tx<{ v: string }>`select wiki.criar_artigo(${espacos.get(a.espaco)!}::uuid, ${a.titulo}, ${''}) as v`)[0]!.v));
  for (const [i, a] of ARTIGOS.entries()) {
    const numero = numeros[i]!;
    let base = 1;
    for (const [j, [corpo, comentario]] of a.corpos.entries()) {
      await como(a.quem, async (tx) => {
        base = (await tx<{ v: number }>`select wiki.gravar_revisao(${numero}, ${base}::int, ${a.titulo}, ${a.resumo}, ${corpo}, ${JSON.stringify(a.etiquetas)}::text::jsonb, ${comentario}) as v`)[0]!.v;
        if (a.alcance && !(a.pendente && j === a.corpos.length - 1)) await tx`select wiki.publicar(${numero}, ${base}::int, ${a.alcance}, current_date + ${a.reverEm ?? 180}::int)`;
      });
    }
    for (const [registro, usado] of a.vinculos ?? []) await como(a.quem, (tx) => tx`select wiki.vincular(${numero}, ${registro}, ${usado}::boolean)`);
  }
  await como('clara', (tx) => tx`select wiki.gravar_avaliacao('KB-0000002', true, '')`);
  await como('rafael', (tx) => tx`select wiki.gravar_avaliacao('KB-0000004', false, 'Faltou dizer onde fica o botão no celular.')`);
}
