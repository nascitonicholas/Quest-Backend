# Especificação do jogo em tempo real

O protótipo acadêmico permitia criar salas, mas dependia de uma conexão comentada e não conseguia concluir uma partida. O objetivo desta versão é permitir que um grupo jogue até o resultado final pelo navegador, sem cadastro ou banco externo. A experiência é original, com escolha rotativa do tema e respostas simultâneas.

| ID | Requisito e critério de aceite |
| --- | --- |
| S1 | Criar sala por código alfanumérico de cinco caracteres, com 15, 20 ou 30 segundos para resposta e padrão de 20. Aceitar apelidos de 2 a 16 caracteres únicos na sala após normalização Unicode NFC, remoção de espaços externos e comparação sem distinguir maiúsculas de minúsculas, distribuir quatro avatares sem repetição e permitir de dois a quatro participantes para iniciar. Só o anfitrião inicia ou remove alguém no saguão. |
| S2 | Alternar o responsável pelo tema na ordem de entrada, pulando ausentes. Oferecer três categorias disponíveis durante dez segundos e escolher automaticamente no fim do prazo. São oito perguntas para dois ou quatro participantes e nove para três. Nenhum enunciado se repete na partida. |
| S3 | Todos respondem uma vez, em segredo, a uma das quatro alternativas. O acerto vale 100 pontos ou 150 com confiança. Cada participante começa com duas fichas e gasta uma ao confirmar confiança, mesmo se errar. Erro e omissão valem zero. O gasto de ficha de outras pessoas só aparece ao encerrar a pergunta. Ao receber todas as respostas ou expirar o prazo, revelar por sete segundos gabarito, distribuição, explicação e pontos ganhos. |
| S4 | Manter no placar final a pontuação de todos, incluindo empates e jogadores que saírem. Aceitar revanche do anfitrião. Tratar quedas e retomadas por credencial opaca sem duplicar jogadores. O anfitrião ausente cede o papel. Uma conexão substituída perde acesso. Salas abandonadas devem ser descartadas. |
| S5 | Oferecer verificação HTTP de saúde, contrato WebSocket validado e avisos em português. Isolar salas, não enviar gabarito antes da revelação nem escolhas individuais a terceiros. Impedir comandos fora da fase ou de partida anterior. |
| S6 | Manter catálogo local com temas, alternativas, resposta, explicação e fontes. Verificar a integridade dos dados antes de iniciar. |

Decisões desta versão substituem a aposta sobre o próximo jogador do rascunho de 2021. As fichas pertencem a cada pessoa e não têm valor monetário. Não há penalidade por tempo, conta persistente, chat, aposta em dinheiro, histórico após reinicialização, escala horizontal ou migração de partidas antigas. A ordenação visual da classificação cabe à interface.

## Casos de borda

Uma queda mantém a vaga por dois minutos no saguão e no placar. Durante uma partida a vaga permanece recuperável enquanto a sala existir. Quem retorna usa o mesmo código e token, preserva pontos, fichas e a resposta já aceita, sem recuperar automaticamente o comando da sala. Uma saída explícita invalida a credencial na hora. Se restar uma única vaga ocupada após uma saída explícita, a partida termina. Se alguém apenas perder a conexão, os presentes continuam. A sala sem conexões expira em dois minutos e a que fica sem atividade por trinta minutos também expira.
