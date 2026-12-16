
# Alinhamento dos contratos de pedidos

- **Elaborado por:** Yasmim Ferreira Marcolino
- **Squad:** 4
- **Função:** Integrante 4 — Pedidos e cálculos financeiros
- **Data:** 09/12/2026
- **Branch:** feat/pedidos-alinhamento-models

## 1. Objetivo

Alinhar os contratos das regras de negócio dos pedidos com os models Sequelize, preservando as implementações realizadas nas PRs #4 e #16.

## 2. Adaptações realizadas

Foi criado o arquivo `src/services/pedidoMapper.js`, contendo as seguintes funções:

- `paraItemCalculo()`: adapta o campo `preco_unitario` para `precoUnitario`.
- `paraCupomCalculo()`: adapta o campo `valor_minimo` para `valorMinimo`.
- `paraDadosFinanceiros()`: adapta o campo `descontos` para `desconto` e prepara os dados financeiros para a futura persistência.

As regras de negócio existentes foram preservadas.

## 3. Contratos validados

| Sequelize | Service |
| --- | --- |
| preco_unitario | precoUnitario |
| valor_minimo | valorMinimo |
| desconto | descontos |
| quantidade | quantidade |
| subtotal | subtotal |
| frete | frete |
| tributos | tributos |
| total | total |

## 4. Relacionamentos

Foram analisados os models disponibilizados na PR #20 e identificados os relacionamentos entre pedidos, clientes, itens, produtos, categorias, vendedores e cupons.

Os relacionamentos existentes poderão ser reaproveitados durante a integração definitiva dos pedidos.

Para o escopo desta atividade, não foi identificada a necessidade de criar novos relacionamentos.

## 5. Alinhamento financeiro

Durante a comparação entre o arquivo `regras.js`, os seeders e a rubrica, foram identificados os seguintes pontos de alinhamento:

- Equivalência dos nomes das categorias.
- Diferenças nas comissões de casa e vestuário, considerando as possíveis equivalências entre as categorias cadastradas.
- Disponibilidade da categoria livros para reproduzir o pedido de referência da rubrica.
- Definição da fonte oficial das taxas financeiras.
- Compatibilidade da representação percentual: 0.12 no código corresponde a 12.00 no banco.

Os pontos identificados foram registrados como sugestões de alinhamento entre as implementações, visando garantir a compatibilidade das regras financeiras com os models e a rubrica do projeto.

As taxas existentes no `regras.js` foram preservadas por estarem de acordo com a rubrica.

## 6. Dependências para as próximas etapas

- Conversão de UF em região de entrega.
- Compatibilidade com a política de validade dos cupons durante a integração definitiva.
- Política de arredondamento dos preços legados com mais de duas casas decimais.
- Identificação do cliente autenticado na futura implementação do POST /pedidos.
- Preservação dos preços e taxas históricas nos registros de itens.
- Persistência dos resultados financeiros.

Esses pontos foram identificados durante a análise de compatibilidade e registrados para contribuir com as próximas etapas de integração do squad, respeitando a divisão de atividades estabelecida no planejamento.

## 7. Evidências dos testes

| Verificação | Resultado |
| --- | --- |
| Testes unitários do mapper | 7 aprovados |
| Compatibilidade com Sequelize em memória | 3 aprovados |
| Total de novos testes | 10 aprovados |
| Suíte geral do projeto | 252 aprovados |
| ESLint dos três novos arquivos JavaScript | Aprovado |
| Prettier dos três novos arquivos JavaScript | Aprovado |
| Suíte geral após a formatação | 252 aprovados |

Os testes foram executados para verificar a compatibilidade dos campos e a preservação das funcionalidades existentes.

## 8. Arquivos desenvolvidos

- `src/services/pedidoMapper.js`
- `test/pedidoMapper.test.js`
- `test/pedidoContratoSequelize.test.js`
- `docs/contratos-pedidos.md`

## 9. Limitações e delimitação do escopo

Os testes utilizaram objetos simulados e instâncias reais dos models Sequelize construídas em memória, sem conexão com o banco de dados.

A persistência no PostgreSQL e a utilização do mapper pelos endpoints definitivos ainda não foram realizadas.

A implementação da criação, confirmação e cancelamento de pedidos pertence às próximas atividades.

As alterações desta atividade foram restritas ao escopo de pedidos e cálculos financeiros, preservando as implementações dos demais integrantes do squad.

## 10. Situação atual

- Adaptações dos contratos implementadas e testadas.
- Regras de negócio existentes preservadas.
- Dez novos testes automatizados aprovados.
- Validação final da suíte geral com 252 testes aprovados.
- Pontos de alinhamento e dependências identificados.
- Revisão técnica dos quatro novos arquivos concluída.
- Alinhamento financeiro compartilhado pendente.
- Publicação, aprovação e integração da PR pendentes.

---

Documento elaborado por: Yasmim Ferreira Marcolino

## Integração dos endpoints de escrita com a autenticação

O middleware de autenticação do Lucas deve executar antes das rotas de escrita
de pedidos. O controller espera que o middleware preencha
`req.usuario = { id, papel }`. Para clientes, `papel` deve ser `cliente` e
`id` deve corresponder a `Cliente.usuario_id`. O serviço usa o ID interno do
cliente para verificar a propriedade do pedido e a UF cadastrada para calcular o
frete. Sem esse contexto, as operações retornam HTTP 401.

`POST /pedidos/:id/cupons` recebe `{"codigo":"BEMVINDO10"}`. O serviço vincula
o cupom ao pedido aberto do titular e recalcula os valores na mesma transação.
A resposta HTTP 200 contém o ID, o status e os valores atualizados do pedido.
O contexto de autenticação controlado existe apenas nos testes HTTP locais.

## Consulta de pedidos — issues #21 e #22

As seções de alinhamento inicial registram etapas anteriores. As consultas
agora leem o PostgreSQL via Sequelize. As duas rotas exigem um JWT válido
no cabeçalho `Authorization: Bearer <token>`.

| Papel | GET /pedidos | GET /pedidos/:id |
| --- | --- | --- |
| Cliente | Somente seus pedidos | Somente pedido próprio |
| Admin | Todos os pedidos | Qualquer pedido existente |
| Vendedor | 403 | 403 |

O ID do JWT identifica o usuário. O serviço resolve o cliente por
`Cliente.usuario_id` e verifica a titularidade por `Pedido.cliente_id`.
Um parâmetro como `?clienteId=15` não altera o acesso.

### GET /pedidos

Retorna 200 com um array de resumos, inclusive para pedidos abertos,
confirmados e cancelados. A ordem é decrescente por data de criação e,
em caso de empate, por ID. Sem pedidos acessíveis, retorna 200 com `[]`.

```json
[
  {
    "id": 1,
    "status": "confirmado",
    "subtotal": 200,
    "descontos": 35,
    "frete": 28,
    "tributos": 14.4,
    "total": 193,
    "dataCriacao": "2026-12-14T12:00:00.000Z"
  }
]
```

### GET /pedidos/:id

O parâmetro interno `pedidoId` deve ser inteiro de 1 a 2147483647.
Uma consulta autorizada a `GET /pedidos/1` retorna 200 com um objeto.

```json
{
  "id": 1,
  "status": "confirmado",
  "subtotal": 200,
  "descontos": 35,
  "frete": 28,
  "tributos": 14.4,
  "total": 193,
  "dataCriacao": "2026-12-14T12:00:00.000Z",
  "itens": [
    { "produtoId": 1, "quantidade": 1, "precoUnitario": 120 },
    { "produtoId": 2, "quantidade": 1, "precoUnitario": 80 }
  ]
}
```

Os valores em reais são números JSON. O resumo lê os valores gravados em
`Pedido`, incluindo `desconto` como `descontos`. Os tributos são informativos.
O detalhe usa `ItemPedido.preco_unitario` mesmo após alterações de preço,
taxas ou disponibilidade do produto. As consultas não recalculam valores.
Somente os campos dos exemplos são públicos.

### Erros de consulta

Todos os erros seguem o formato `{"erros":["Pedido não encontrado."]}`.

| HTTP | Condição |
| --- | --- |
| 400 | Identificador inválido |
| 401 | Token ausente, inválido ou expirado |
| 403 | Papel sem permissão, cliente sem cadastro ou pedido de outro cliente |
| 404 | Pedido inexistente na consulta individual |
| 500 | Falha interna com mensagem genérica |

### Verificação local

Use uma instância PGlite exclusiva para testes em `127.0.0.1:5544/postgres`
com as migrations e os seeders aplicados e `DB_LOCAL=pglite`. A integração
confere o destino antes das gravações e remove os registros temporários.

```sh
node --test test/pedidosRoutes.test.js
node --test --test-concurrency=1 tests/database/pedidos-endpoints.integration.mjs tests/database/confirmacao.integration.mjs
npm test
```
