# Plano do servidor

1. **S1 a S5.** Definir as mensagens tipadas e uma máquina de estados com um prazo por sala. Aplicar as ações sequencialmente no processo Node. Cada comando passa por validação, vínculo à sessão, autorização e verificação da fase. Verificar o prazo mesmo se o temporizador do processo atrasar.
2. **S6.** Usar um catálogo local verificado e selecionar sem reposição entre os temas com perguntas disponíveis. Assim o jogo independe do banco MySQL ausente no legado. A lista é somente de leitura para o motor.
3. **S1 a S5.** Ligar o motor a Fastify e Socket.IO. A fábrica fornece tempo, geração de identificadores, sorteio e agendamento. Uma sessão pertence a um único socket por vez. Projetar o estado individualmente para até quatro destinatários, sem copiar credenciais para os eventos de sala.
4. **S1 a S6.** Compilar e validar regras com tempo determinístico. Exercitar HTTP, WebSocket, isolamento e reconexão sobre a rede local. Percorrer uma partida completa com dois clientes e prazos reduzidos. Verificar a imagem final e os controles de qualidade.

## Contrato de integração

`GET /health` responde `{"ok":true}`. Socket.IO usa transporte WebSocket em `/socket.io`. O cliente envia `command` e espera confirmação `{ok:true}` ou `{ok:false,error}`. Criar, entrar e retomar também devolvem `code` e `token` na confirmação privada. A identificação de quem age é sempre a ligação do servidor com o socket.

| Fase | Ações | Saída |
| --- | --- | --- |
| Sem sala | `create`, `join`, `resume` | Estado privado em `room` |
| `lobby` | `kick`, `start` | `removed` para quem saiu por decisão do anfitrião ou começo de partida |
| `category` | `choose` com partida e rodada | Pergunta por escolha ou pelo relógio |
| `question` | `answer` com partida, rodada, índice de 0 a 3 e confiança | Confirmação individual e, ao encerrar, resultado |
| `reveal` | Avanço automático | Nova escolha ou fim após a última rodada |
| `finished` | `rematch` | Retorno ao saguão |

Em qualquer fase, `leave` abandona a sala. O evento `room` inclui `me`, `match`, `revision`, `serverNow`, `deadline` em milissegundos de época ou nulo, jogadores, placar e dados da fase. `mine` mostra apenas a própria resposta. `result` existe apenas na revelação. O navegador calcula a exibição do tempo com base nesses campos. O servidor decide quando um prazo termina.

## Regras de execução

Os tipos em `src/application/core/contracts.ts` definem o formato exato. `Games` administra as salas e as ligações com cada jogador. `Match` controla rodadas e projeta apenas o que a pessoa pode ver. O adaptador rejeita comandos malformados e ignora campos externos às mensagens válidas. Os horários e o identificador do jogador nunca são aceitos como autoridade do cliente. O relógio de produção verifica as salas a cada 100 ms. Os testes de rede reduzem o intervalo para 5 ms. A resposta e a aposta de confiança são indivisíveis.

O catálogo inclui 200 perguntas em oito temas. A validação de início exige no mínimo três temas com nove perguntas cada, o que garante três opções mesmo que o mesmo tema seja escolhido em todas as rodadas. A API gera os códigos de cinco caracteres com um alfabeto de 32 símbolos. Uma credencial aleatória de 32 bytes, separada do identificador público, permite retomar o assento e sobrepor a conexão anterior. Ela permanece válida até a saída, remoção ou expiração, evitando perda de acesso quando uma confirmação se perde. Use TLS ao sair do ambiente local.

## Riscos e operação

O estado é transitório. A alternativa de persistência externa exigiria restaurar prazos, proteger credenciais e garantir coordenação entre processos. Um reinício encerra as partidas, por isso deve ocorrer entre sessões. Para reverter, restaurar em conjunto os artefatos correspondentes do servidor e cliente. O protocolo antigo de múltiplos eventos não é compatível.

O limite é de 500 salas por processo, 4 KiB por mensagem e 40 comandos por segundo por conexão. Conferir as origens autorizadas do navegador e evitar exposição pública sem limites no proxy para conexões novas. Evitar dados de identificação além do apelido. Não reter as respostas individuais depois da rodada. Permitir recuperação de quedas sem que um cliente inativo bloqueie a partida. O frontend cuida do foco, acessibilidade e apresentação dos erros. A API não possui UI, banco relacional, índices ou consultas remotas.

## Verificação e desempenho

O fluxo novo terá referência em laboratório local. Usar build compilado, servidor em porta efêmera, dois clientes Socket.IO em loopback, catálogo da entrega, uma partida de oito rodadas com prazos reduzidos, sem espera humana. Registrar amostra e latência mediana e p95 de confirmações por ação, estados perdidos e volume recebido. Gerar também um cenário de retomada após queda. Comparar futuras execuções na mesma máquina, versões e carga. Investigar perda de mensagens, aumento de estados redundantes ou piora repetida acima da variação observada. Não extrapolar para a internet nem comparar a partida completa com o protótipo que não iniciava.

## Versões e manutenção

Em 29/12/2026 conferimos o [canal LTS do Node.js](https://nodejs.org/en/download), o [registro npm](https://registry.npmjs.org/), os metadados de compatibilidade e os avisos de segurança. Fixamos Node.js 26.15.1, npm 12.2.3, TypeScript 7.1.2, Biome 2.6.12 e Socket.IO 4.8.4 no conjunto de desenvolvimento. O gerenciador não precisa integrar a imagem de produção. Use o manifesto, `.node-version`, lockfile e Dockerfile em conjunto. Antes de atualizar, reverifique suporte, patches e peers. O lockfile cobre as dependências transitivas e os digests fixam as imagens de base. Dependabot configurado diariamente para npm e Docker. A configuração entra em operação na branch padrão do GitHub. Analise cada proposta com as suítes completas, sem merge automático. Verifique a linha LTS, o npm e os pacotes Alpine também a cada mudança de base.

A aplicação usa Fastify 5.12.10. As imagens de execução mantêm só o necessário para iniciar o serviço. A construção usa npm ci e TypeScript e remove dependências de desenvolvimento antes da cópia.
