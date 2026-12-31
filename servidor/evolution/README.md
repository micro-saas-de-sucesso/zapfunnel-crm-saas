# Complemento do Evolution API

O Evolution 2.3.7 não conta quais conversas estão arquivadas nem quem está bloqueado no celular. `complemento.mjs`
acrescenta essa leitura em `chat/fetchPrivacySettings` (campo `zapfunnel`) e o `status` em `chat/findMessages`.
Só lê. Sem ele o ZapFunnel funciona igual, mas arquivadas e bloqueados de antes não aparecem sozinhos.

- **Ligado em 23/12/2026.** O Evolution guarda a chave das arquivadas no Redis como texto e a usa sem converter, então a
  leitura dele falha; o complemento converte e pula só o registro que não abrir. O campo `leitura` diz quantos leu e pulou.
- **Desde 31/12/2026** (imagem `2.3.7-2`) lê também as conversas e mensagens apagadas no celular (`apagadas`, `limpas`,
  `mensagensApagadas`) e o telefone de cada código `@lid` (`lids`). O ZapFunnel usa isso em `lib/unir.ts` para juntar
  contatos repetidos e esconder o que foi apagado. Volta à anterior: imagem `evolution-zapfunnel:2.3.7`.
- Aplicar: `./aplicar.sh`. Voltar: `./aplicar.sh voltar`. O número fica cerca de 1 minuto sem conexão.
- O serviço é usado também por outros sistemas ligados ao mesmo Evolution.
- Publicar o serviço pelo EasyPanel volta à imagem original: aplicar de novo.
- Versão diferente da 2.3.7: o script para sem mudar nada, porque os trechos não batem.
