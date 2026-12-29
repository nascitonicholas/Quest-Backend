# Quest-Backend

Servidor do jogo de perguntas em tempo real para duas a quatro pessoas. Cada rodada tem escolha de tema, respostas simultâneas e revelação. O jogo usa 200 perguntas locais, distribuídas em oito temas. Os critérios e as decisões estão no [guia do projeto](.codex/AGENTS.md) e na [especificação](.codex/spec.md).

## Executar localmente

Na pasta `Quest-Backend`, use Node.js 26.15.1 e npm 12.2.3, conforme o manifesto e o arquivo de bloqueio. No Windows ou no CI, execute cada comando em sequência.

```sh
npm ci
npm run build
npm start
```

O servidor escuta em `127.0.0.1:8787`. Abra [a rota de saúde](http://127.0.0.1:8787/health) ou execute no PowerShell em outro terminal.

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:8787/health
```

A API responde com `{"ok":true}`. Inicie também o projeto `Quest-Frontend`. O navegador usa o proxy de mesma origem do frontend para abrir uma conexão WebSocket em `/socket.io`. A tela do jogo é servida pelo frontend. Para experimentar uma partida, abra duas sessões de navegador, crie uma sala e use o código de cinco caracteres para entrar com outro apelido.

As salas e credenciais de retomada ficam em memória. Uma queda permite retomar a vaga usando o mesmo código e token enquanto válidos. Reiniciar o processo encerra as partidas. Para rodar em rede, mantenha uma única instância do servidor, com proxy compatível com WebSocket e TLS.

## Configuração

| Variável | Valor padrão | Uso |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Endereço de escuta. No contêiner use `0.0.0.0` e restrinja a publicação da porta no host. |
| `PORT` | `8787` | Porta HTTP e WebSocket, de 1 a 65535. |
| `CLIENT_ORIGINS` | `http://localhost` e `http://127.0.0.1` nas portas 5173, 4173 e 8080 | Lista de origens permitidas do navegador, com esquema e porta e sem barra final, separadas por vírgula. Quando definida, substitui a lista padrão. |

O [plano](.codex/plan.md) explica os eventos, prazos e limites. Consulte os formatos de mensagem em [contracts.ts](src/application/core/contracts.ts). O servidor calcula os prazos e valida as ações. Credenciais de retomada não devem ser publicadas nem registradas nos logs.

## Executar com Docker

Com o Docker ativo, na raiz deste repositório, execute os comandos abaixo. O contêiner recebe conexões na porta 8787, publicada somente na interface local do host.

```sh
docker build -t quest-backend:local .
docker run --rm -p 127.0.0.1:8787:8787 -e HOST=0.0.0.0 quest-backend:local
```

## Verificação

Execute após `npm ci`. Os testes de unidade, integração e jornada usam `dist/`. Recompile após editar fontes. Os testes de integração e jornada abrem servidores reais em portas locais efêmeras. O teste de contêiner exige acesso ao Docker.

```sh
npm run typecheck
npm run lint
npm run build
npm run test:architecture
npm run test:unit
npm run test:integration
npm run test:e2e
npm run test:container
```

A jornada do servidor utiliza dois clientes Socket.IO e prazos reduzidos. Os testes com navegador pertencem ao frontend. Resultados, limitações e critérios de aceite ficam nas [tarefas](.codex/tasks.md).

## Origem acadêmica

Repositório para o trabalho de Engenharia de Software. Objetivo criação de uma versão similar ao jogo Quest de tabuleiro.
