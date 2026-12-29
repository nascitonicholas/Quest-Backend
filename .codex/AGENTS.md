# Guia do servidor Quest

Este repositório responde pelo jogo em memória, o catálogo de perguntas e a API que o Quest-Frontend consome. O cliente não decide resultados, identidade ou prazos. Preserve a separação entre o transporte e as regras em TypeScript.

- `src/index.ts` inicia o servidor. `src/server.ts` compõe Fastify e Socket.IO e expõe uma fábrica para os testes.
- `src/application/core/` contém contratos, transições e projeções privadas. Relógio, sorteio e identificadores são injetáveis. Não importe Fastify, Socket.IO ou os dados concretos nesse diretório.
- `src/adapters/in/` valida o formato dos comandos, limita a frequência e liga a sessão ao transporte.
- `src/data/questions.ts` fornece as questões, respectivas explicações, alternativas, gabaritos de índice zero e fontes. Não envie o catálogo ao navegador.
- `test/{unit,integration,e2e}` contém testes públicos em JavaScript ESM que usam o código compilado. Use nomes fictícios, clientes locais e portas efêmeras.

Use Node.js na versão declarada no repositório e instale com `npm ci`. Execute `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:architecture`, `npm run test:unit`, `npm run test:integration`, `npm run test:e2e` e `npm run test:container`. O teste de contêiner precisa de Docker ativo. Use `npm start` após a compilação. Os comandos valem no PowerShell e no CI.

O endereço padrão é `127.0.0.1:8787`. Defina `HOST`, `PORT` e a lista de origens completas separadas por vírgula em `CLIENT_ORIGINS` quando necessário. O proxy deve encaminhar WebSocket em `/socket.io`. A aplicação não compartilha salas entre processos. Não registre tokens, respostas individuais nem conteúdos de pacotes.

Consulte a [especificação](spec.md), o [plano](plan.md) e as [tarefas](tasks.md) antes de mudar o contrato ou o comportamento.
