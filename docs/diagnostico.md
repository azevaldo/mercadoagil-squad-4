# Diagnóstico do projeto herdado

> Código recebido: `azevaldo/mercadoagil-squad-4` (M1, **SQUAD 4**, a quem damos os créditos). Este diagnóstico aponta problemas do código, não das pessoas: quem o escreveu estava aprendendo, assim como nós.

## 1. O que o projeto faz e como está organizado

Serviço de pedidos de marketplace que roda no **terminal** (JavaScript, Node.js). Cadastra clientes, vendedores, produtos e cupons, monta pedidos e calcula frete, tributos, comissão e repasse. A organização é por camadas: `src/cli` e `src/commands` (interface), `src/services` (regras), `src/models` (classes de domínio), `src/schemas` (Zod), `src/config/regras.js` (taxas) e `src/data` (persistência).

## 2. O que já funciona bem

- O **pedido de exemplo já fechava certo** (veja a seção 4).
- Regras e taxas **centralizadas** em `src/config/regras.js`, fáceis de mudar.
- Schemas Zod, incluindo CPF e CNPJ com dígitos verificadores.
- Mais de 200 testes (216 no início), ESLint, Prettier, CI e `CONTRIBUTING.md`.
- Histórico com branches e Pull Requests revisados.

## 3. Problemas encontrados e decisões

| Problema | Decisão | Por quê | Issue |
|---|---|---|---|
| Dados em **arquivo SQLite**, regravando o estado completo a cada operação. Não é banco relacional com Sequelize. | **Reescrever** | PostgreSQL com Sequelize, migrations e seeders. O `schema.sql` serviu de base para o DER. | #21, #22 |
| **Sem login nem papéis**: qualquer pessoa faz tudo. | **Criar** | bcrypt, JWT, papéis, 401 e 403. | #7 |
| Relatórios **em memória**, com `reduce` e `Map` sobre a lista de pedidos. | **Reescrever** | Passaram a ser SQL com `JOIN`, `SUM` e `GROUP BY` (`docs/queries.sql`). | #8 |
| Interface só de terminal. | **Substituir** | Rotas HTTP com Express. As regras foram **mantidas** e migradas para serviços. | #14 |
| **Limite de 30%**: o arredondamento deixava passar do teto (R$ 49,95 permitia R$ 14,99; o máximo é R$ 14,98). | **Corrigir** | Cálculo em centavos inteiros (PR #4). | #2 |
| **Comissão e repasse** arredondados separadamente: R$ 5,00 + R$ 44,96 = R$ 49,96 para uma venda de R$ 49,95. | **Corrigir** | O repasse passou a ser o bruto menos a comissão já arredondada (PR #4). | #3 |
| **Tributos** com erro de arredondamento (5% de R$ 80,30 dava R$ 4,01, e o certo é R$ 4,02). | **Corrigir** | Valores monetários tratados sem ponto flutuante. | #12 |
| **Estoque** baixado antes de terminar o cálculo: uma falha na confirmação deixava o estoque reduzido sem venda. | **Corrigir** | Ordem das operações corrigida, com testes de que o estoque não muda em caso de falha. | #13 |
| Cancelar pedido de **produto excluído** informava sucesso, mas não devolvia o estoque. | **Corrigir** | Devolução registrada no banco. | #1 |
| Cadastro de cupom com **dois bugs** comprovados por teste no terminal (`z.coerce` do Zod converte em vez de recusar): **#17**, a validade `2099-02-30` é aceita e vira 02/03/2099; **#18**, `valor: true` vira 1 e `valorMinimo: null` vira 0. | **Corrigir** | Validar que a data existe antes de converter, mantendo a exigência de data futura; rejeitar booleanos e definir os tipos aceitos em `valor` e `valorMinimo`. Testes para datas válidas, passadas e inexistentes. | #17, #18 |
| Validação Zod acoplada às classes. | **Adaptar** | Schemas mantidos, com middleware reutilizável que responde 400 em `{ "erros": [...] }`. | #26 |
| Nomes parecidos e código repetido (`relatorios.js` e `relatoriosService.js`; `pedidoService.js` e `pedidoTransacaoService.js`), além de `teste-PR/` e do script de terminal. | **Corrigir** | Remover o legado que a API não usa, em commits pequenos e com testes verdes. | #35 |
| README só do terminal. | **Reescrever** | Como rodar a API, banco, variáveis, DER, deploy e créditos. | #36 |

## 4. Pedido de exemplo no código original

Cliente do Nordeste, Mouse de R$ 120,00 e Livro de R$ 80,00, cupons `BEMVINDO10` e `PDA15`. No código recebido, o resultado **já estava de acordo com o enunciado**: subtotal R$ 200,00, descontos R$ 35,00, frete R$ 28,00, tributos R$ 14,40, **total R$ 193,00**, comissão R$ 21,60 e repasses de **R$ 110,40** (TechBahia) e **R$ 68,00** (Livraria Sol). Os valores foram recuperados dos registros do SQUAD, porque o log original do terminal não foi guardado. Os problemas estavam nos **casos de borda** (arredondamento e estoque), e o pedido de exemplo continua dando os mesmos valores depois das correções, agora também pela API.

## 5. O que mantivemos

Regras de negócio e taxas, cálculo de dinheiro (com as correções acima), schemas Zod e a suíte de testes, adaptada onde dependia do SQLite.