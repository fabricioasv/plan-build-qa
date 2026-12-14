# Contract: Package 1

Estado: concluido

## Package

1

## Objetivo

Tratar como iguais, no `merge` e no `record`, os valores de `description` e `acceptanceCriteria` que so diferem pela reformatacao do Azure Boards.

## Arquivos Permitidos

- `bin/azure-links.mjs`
- `tests/pbq-mcp.mjs`
- Artefatos desta spec e sua linha no roadmap.

## Mudancas Permitidas

- Forma canonica de `description` e `acceptanceCriteria` usada so na comparacao: CRLF para LF; espaco em branco imediatamente antes de tag de fechamento **de bloco** (`p`, `li`, `ul`, `ol`, `h1`-`h6`, `div`, `table`, `thead`, `tbody`, `tr`, `td`, `th`, `blockquote`) removido; `&quot;`, `&#34;`, `&#39;`, `&#x27;` e `&apos;` decodificados. Tags inline (`strong`, `em`, `a`, `code`...), `pre`, `&amp;`, `&lt;`, `&gt;` e `&nbsp;` ficam como estao.
- Igualdade com a baseline: o valor local ou remoto equivale a baseline se o digest **exato ou canonico** casar com `before.local` (lado local) e com `before.remote` (lado remoto). `desired` e `observed` iguais quando os digests canonicos casam.
- `verified` passa a gravar o digest canonico; o formato do `azure-links.json` (sha256 hex) nao muda.

## Mudancas Proibidas

Alterar o valor enviado no patch (continua o valor local original, byte a byte), comparar outros campos por forma canonica, mudar o formato do `azure-links.json`, skills, templates e a constitution.

## Criterios de Aceite

1. `record` com remoto igual ao local salvo pela reformatacao do Azure (espaco antes de `</p>`/`</li>`/`</ul>` e `&quot;`) grava `sincronizado`; `merge` no mesmo caso devolve patch e conflitos vazios.
2. Diferenca real de texto no HTML continua gerando conflito ou patch; `title` com `&quot;` no remoto e `"` no local continua em conflito (comparacao exata).
3. Com baseline semeada no de-para com o digest **exato** de um valor que a forma canonica altera, uma mudanca local seguinte vira patch, sem conflito falso.
4. O `patch.description` e igual, byte a byte, ao `local.description` com `&quot;` e espaco antes de `</li>`.
5. Testes existentes de `tests/pbq-mcp.mjs` continuam passando.
## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| npm-run-test | global | npm run test | Suite de integracao com os casos novos |
| pbq-analyze | global | node ./bin/pbq.mjs analyze . | Coerencia do harness |

## Testes Planejados

Em `tests/pbq-mcp.mjs`, numa spec propria: record e merge com remoto reformatado; diferenca real em conflito; `title` exato; patch byte a byte; baseline exata semeada no de-para seguida de mudanca local virando patch.

## Riscos

- Remover espaco antes de tag de bloco torna iguais `<p>a </p>` e `<p>a</p>`: aceito, a diferenca nao aparece na tela. Tags inline ficam fora para nao esconder `foo bar` x `foobar`.

## Rollback

Reverter o commit do package. O formato do de-para nao muda; baselines gravadas com digest canonico podem acusar conflito falso na versao anterior so nos valores que a canonicalizacao altera (resolvido relendo o work item, como hoje).