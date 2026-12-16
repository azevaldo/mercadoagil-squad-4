# Decisões de Banco de Dados — MercadoÁgil 2.0

## 1. Modelagem do banco de dados

O banco de dados do MercadoÁgil 2.0 foi estruturado em nove tabelas:

- usuarios
- clientes
- vendedores
- categorias
- produtos
- pedidos
- itens_pedido
- cupons
- pedidos_cupons

A modelagem utiliza chaves primárias, chaves estrangeiras, restrições de integridade e relacionamentos 1:1, 1:N e N:N.

O Diagrama Entidade-Relacionamento (DER) está disponível em [der-mercadoagil.png](./der-mercadoagil.png).

## 2. Normalização — Terceira Forma Normal (3FN)

A estrutura foi planejada seguindo os princípios da normalização, buscando reduzir redundâncias e evitar inconsistências.

- **1FN:** os atributos possuem valores atômicos, sem listas ou grupos repetidos em uma mesma coluna.
- **2FN:** os atributos não-chave dependem integralmente da chave primária.
- **3FN:** os atributos não-chave não devem depender de outros atributos não-chave.

Os dados de autenticação foram centralizados na tabela `usuarios`, enquanto as informações específicas de clientes e vendedores foram separadas em suas respectivas tabelas.

As alíquotas e comissões vigentes foram centralizadas em `categorias`, evitando a repetição desnecessária desses valores no cadastro dos produtos.

As tabelas `itens_pedido` e `pedidos_cupons` representam os relacionamentos N:N.

Os totais financeiros armazenados em `pedidos` constituem uma redundância controlada, adotada para preservar os resultados financeiros das operações e facilitar consultas.

## 3. Preservação do histórico de preços

O preço atual de cada produto é armazenado na tabela `produtos`. Entretanto, alterações nesse preço não devem modificar os valores de compras realizadas anteriormente.

Por esse motivo, a tabela `itens_pedido` possui os seguintes atributos:

- `preco_unitario`: preço do produto registrado na compra.
- `aliquota_aplicada`: percentual de tributação aplicado.
- `comissao_aplicada`: percentual de comissão aplicado.
- `quantidade`: quantidade adquirida.

Esses atributos permitem preservar os valores históricos utilizados nos cálculos financeiros, independentemente de alterações posteriores no cadastro dos produtos e categorias.

Também foram implementadas restrições de exclusão para produtos e cupons vinculados a pedidos.

A preservação dos demais dados cadastrais históricos, como nome do produto e categoria original, não é integralmente garantida pela modelagem atual.

## 4. Dados armazenados e dados calculados

| Informação | Tratamento |
|---|---|
| Dados dos usuários, clientes e vendedores | Armazenados |
| Preço atual e estoque do produto | Armazenados |
| Alíquotas e comissões vigentes | Armazenadas |
| Preço e percentuais históricos | Armazenados nos itens do pedido |
| Região de entrega | Calculada a partir da UF |
| Subtotal, descontos, frete e tributos | Calculados e armazenados no pedido |
| Total do pedido | Calculado e armazenado |
| Valor bruto de cada item | Calculado |
| Comissão e repasse por vendedor | Calculados |
| Ticket médio e indicadores financeiros | Calculados por consultas |

Os cálculos financeiros são de responsabilidade da lógica de negócio da aplicação. O armazenamento dos resultados dos pedidos permite preservar seus valores e facilitar a geração de relatórios.

Para valores monetários, foi utilizado o tipo `DECIMAL(10,2)`. Para percentuais, foi utilizado `DECIMAL(5,2)`, considerando que o valor `12.00` representa 12%.

## 5. Comparação entre modelos de banco de dados

| Critério | Relacional | NoSQL (documental) | Semântico |
|---|---|---|---|
| Exemplo | PostgreSQL | MongoDB | GraphDB |
| Estrutura | Tabelas relacionadas | Documentos | Grafos e relações semânticas |
| Consultas | SQL | Consultas orientadas a documentos | SPARQL em bancos RDF |
| Esquema | Estruturado | Flexível | Baseado em vocabulários e ontologias |
| Principal vantagem | Integridade e consistência | Flexibilidade estrutural | Representação de conhecimento e relações complexas |
| Aplicação no MercadoÁgil | Adequada para pedidos, estoque e relatórios | Útil para catálogos com atributos variados | Útil para recomendações e classificação semântica de produtos |

Embora bancos NoSQL e semânticos ofereçam vantagens em determinados cenários, o modelo relacional atende melhor às necessidades centrais deste projeto, especialmente em relação à integridade referencial e às operações financeiras.

## 6. Justificativa da escolha do PostgreSQL

O PostgreSQL foi escolhido por oferecer:

- Suporte a transações ACID.
- Integridade referencial por meio de chaves estrangeiras.
- Restrições PRIMARY KEY, UNIQUE, NOT NULL e CHECK.
- Precisão decimal para valores monetários.
- Consultas SQL com JOIN, agregações e agrupamentos.
- Compatibilidade com o Sequelize.
- Possibilidade de implantação no Render.

Para o desenvolvimento local, foi adotado o PGlite, permitindo trabalhar com um ambiente PostgreSQL local sem a instalação de um servidor convencional.

## 7. Persistência e versionamento

A camada de persistência foi implementada utilizando Sequelize e Sequelize CLI.

Foram desenvolvidos:

- Nove migrations reversíveis, com métodos `up` e `down`.
- Nove models correspondentes às tabelas.
- Associações entre os models.
- Seis seeders contendo 29 registros iniciais, alinhados aos dados originais do projeto e às regras de negócio.
- Proteção das senhas utilizando bcrypt.
- Restrições de integridade no banco.
- Testes de conexão, associações, reversibilidade e integridade.

As classes de domínio originais foram preservadas, e os models do Sequelize foram organizados separadamente em `src/models/sequelize`.

A estrutura do banco é gerenciada por migrations, sem depender de `sequelize.sync()`.

## 8. Validação

A implementação foi testada no PGlite local, incluindo a criação e reversão das migrations e dos seeders, os relacionamentos entre tabelas e a proteção das senhas.

Após a integração com a branch main, os 242 testes gerais do projeto foram executados com sucesso, sem falhas.

A validação no PostgreSQL do Render e a integração completa dos endpoints com a camada de persistência constituem etapas adicionais de integração do projeto.

Após a revisão dos seeders, as cinco categorias foram alinhadas ao arquivo
`src/config/regras.js`, e os clientes, vendedores, produtos e cupons foram
adequados aos dados originais de `src/data/seed.js`.

O pedido de referência foi validado utilizando os dados do banco e o
`pedidoService.js`, obtendo o total de R$ 193,00, tributos de R$ 14,40,
comissão de R$ 21,60 e repasses de R$ 110,40 e R$ 68,00.

Os 278 testes gerais do projeto foram aprovados após as correções.

A validação foi realizada em um banco PGlite isolado, na porta 5545,
preservando o banco anterior.

Bancos que já receberam os seeders antigos não são atualizados
automaticamente. Recomenda-se criar um novo banco local para utilizar
os dados corrigidos, preservando os registros anteriores.
Não execute os métodos down corrigidos sobre os dados antigos.