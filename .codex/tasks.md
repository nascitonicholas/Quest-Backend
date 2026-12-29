# Tarefas do servidor

A ordem numérica indica a sequência de integração. Esforço P é uma frente curta, M envolve várias regras e G atravessa camadas. O responsável pela integração final registra a execução dos controles e os impedimentos.

| ID | Objetivo e categoria | Esforço | Dependência | Estado | Arquivos e aceite |
| --- | --- | --- | --- | --- | --- |
| B01 | S1–S6, especificação | P | — | Concluída | `.codex/*.md` definem limites, fluxo e verificações |
| B02 | S6, conteúdo | M | B01 | Concluída | `src/data/questions.ts` e testes do catálogo, quatro alternativas, resposta válida, explicação e fonte |
| B03 | S1–S4, regras | G | B01 | Concluída | `src/application/core/`, `test/unit/` demonstram rotação, confiança, privacidade, expiração e revanche |
| B04 | S1–S6, integração | G | B02, B03 | Concluída | `src/adapters/in/`, `src/server.ts`, `src/index.ts`, `test/integration/` confirmam saúde, autorização, sessões e isolamento |
| B05 | S1–S5, jornada | M | B04 | Concluída | `test/client.mjs`, `test/e2e/` conduz dois clientes do saguão ao placar final e mede o fluxo |
| B06 | S1–S6, entrega | G | B05 | Local concluído, SonarQube pendente | README, manifesto, lockfile, configuração, imagem e controles do projeto. Verificar build, arquitetura, quatro suítes, segurança e inventário final |

## Evidências e retomada

No legado de 2021, `src/config/dataAccess.js` em `58b227a` exportava uma variável cuja declaração estava comentada. As regras de `src/models/stateMachine.js` divergiam do exemplo do contrato e não ofereciam uma partida completa para comparação. Preservar a referência histórica fora do servidor de produção.

### Verificação de B02 a B05 em 29/12/2026

O ambiente local usou Windows, Node.js 26.15.1 e npm 12.2.3. Os comandos `npm run typecheck` e `npm run build` passaram. `npm run test:architecture` passou em 2 de 2 verificações de fronteiras de importações ESM estáticas no código TypeScript. A verificação não substitui a leitura das dependências. O lint não encontrou problemas nas fontes ou nas suítes de arquitetura, unidade, integração e jornada. Três sugestões de estilo no teste da imagem foram encaminhadas à frente B06.

- **B02 e B03.** `npm run test:unit` passou em 10 de 10 testes. Inclui 200 enunciados únicos em oito temas, quatro alternativas, índice válido, explicação e campo de fonte preenchido. Os testes de regras cobrem três participantes por nove rodadas, mudança de anfitrião, expiração e revanche.
- **B04.** `npm run test:integration` passou em 2 de 2 testes. Cliente e servidor reais confirmaram saúde por HTTP, origem de navegador, rejeição de entrada inválida, isolamento e retomada. A primeira tentativa no sandbox bloqueou conexões locais com EACCES. A execução registrada usou acesso a 127.0.0.1 autorizado fora do sandbox.
- **B05.** `npm run test:e2e` passou em 1 de 1 partida completa. Dois clientes Socket.IO percorreram oito rodadas até o placar e a revanche. Foram verificados o sigilo individual, a revisão crescente e a distribuição dos votos. O navegador é avaliado no frontend.

### Achados corrigidos

A revisão detectou que o saldo de outra pessoa poderia antecipar a aposta de confiança. `Match.view` preserva o saldo alheio anterior até a revelação. O teste de jornada compara os dois estágios. A saída de um participante após o encerramento também poderia removê-lo do placar. `Games.remove` retém o resultado até a revanche. `Games.refresh` aplica o prazo individual de uma vaga mesmo se a última conexão cair depois. As duas regressões de sessão têm testes unitários. A validação de apelidos agora rejeita duplicação sem distinguir caixa após limpeza de espaços e normalização, verificada na integração.

### Referência de desempenho local

Uma execução do cenário do plano em loopback registrou 71 eventos de sala com 54.183 bytes de JSON somados para os dois clientes, excluídos os cabeçalhos. A jornada com intervalos de revelação de 100 ms levou 9,91 s. A medição contempla a espera pelo retorno do comando. Os testes de integração incluem rejeições esperadas.

| Ação | Amostra | p50 em ms | p95 em ms |
| --- | --- | --- | --- |
| Criar | 1 | 22,21 | 22,21 |
| Entrar | 1 | 0,89 | 0,89 |
| Iniciar | 1 | 0,85 | 0,85 |
| Escolher tema | 8 | 0,57 | 1,25 |
| Responder | 16 | 0,48 | 173,31 |
| Revanche | 1 | 0,64 | 0,64 |
| Retomar, na integração | 3 | 0,39 | 1,22 |
| Remover, na integração | 1 | 1,22 | 1,22 |

A amostra é pequena. Os percentis de operações com uma observação representam essa observação. Em uma execução anterior aos ajustes finais de prazo houve 71 eventos, 55.169 bytes de JSON e p95 de 21,41 ms para as 16 respostas. O volume varia com os enunciados sorteados. O p95 variou mesmo em loopback. Repetir em hardware e carga controlados antes de atribuir a variação ao código ou estabelecer metas.

B06 consolida os controles a seguir.

### B06 e revisão de 29/12/2026

Revisei os arquivos de entrega incluindo documentação, diagrama histórico, manifesto, lockfile, código, catálogo, testes e configuração. O inventário vem de git ls-files com os arquivos novos e exclui módulos instalados, caches, build e arquivos pessoais. O diagrama fica como registro antigo. A confirmação das 200 perguntas é estrutural. A precisão editorial de cada texto ainda merece uma segunda leitura humana. O documento Word antigo e o arquivo temporário saíram da versão rastreada. Uma captura continha dados de acesso antigos. O histórico não foi reescrito. Rotacionar qualquer credencial ainda ativa depende do responsável por ela.

O servidor usa um processo com transições síncronas, sem banco, consultas, índices, fila ou migração de usuários. Um clique repetido não duplica pontos. A memória é limitada por sala e expira. O motor projeta o estado individual e o adaptador valida comandos. Não há retenção de tokens em logs nem armazenamento após reinício. A saúde é observável em GET /health. Não há implantação automática ou telemetria externa configurada.

- **Responsabilidade única.** Games coordena acesso, Match decide as transições, o adaptador interpreta entrada e o ponto de composição constrói dependências.
- **Aberto e fechado.** Novas perguntas e temporizações entram por dados sem alterar as regras. Um novo modo de jogo ainda exigiria especificação própria.
- **Substituição.** Relógio, aleatoriedade e publicação de teste respeitam a mesma forma dos adaptadores reais. Testes de rede complementam simulações de prazo.
- **Segregação.** Runtime e Events expõem somente as operações usadas pelo motor. Mensagens de entrada não aceitam identidade ou resultado como autoridade.
- **Inversão.** O núcleo depende dos contratos em TypeScript. O teste de fronteiras confere o sentido de importação.

A checagem de tipos, build, lint sem diagnósticos, 2 verificações de arquitetura, 10 unitários, 2 de integração, 1 de container e 1 E2E passaram localmente. O teste de container criou a imagem, abriu /health e criou uma sala por WebSocket como usuário comum. Na repetição local, 71 eventos totalizaram 55.651 bytes de JSON. Para 16 respostas, p50 de 0,53 ms e p95 de 0,77 ms. A variação em relação à primeira medição ilustra a influência de outras cargas no computador.

npm audit sem vulnerabilidades. O primeiro Trivy sinalizou BusyBox e dependências do npm da imagem oficial. Atualizei os pacotes da distribuição e retirei o npm do estágio de execução. A repetição com Trivy 0.77.0 não apontou vulnerabilidades, segredos ou erros de configuração nas fontes, dependências de desenvolvimento e imagem final. Relatórios locais fora do Git em ../.runtime/scans/source-backend.json e image-backend.json. O scanner alertou que a versão Alpine 3.25 não figura em sua lista de fim de suporte. O resultado não atesta o ciclo de vida do sistema. O projeto não declara servidor ou chave SonarQube e não houve serviço na porta local 9000. Sem parecer do SonarQube ou pipeline configurada.

Próximo passo é associar o projeto ao SonarQube e reavaliar o commit. Antes de abrir o acesso público, provisionar TLS e controle de conexões no proxy.
