# MercadoÁgil 2.0 — API REST de Marketplace

API REST de gerenciamento de pedidos de marketplace, desenvolvida com Node.js, Express, PostgreSQL e Sequelize, como projeto final do Módulo 2 do Programadores do Amanhã.

O sistema permite o gerenciamento de usuários, clientes, vendedores, produtos, pedidos, cupons e relatórios financeiros, com autenticação, validação de dados e regras de negócio.

![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Sequelize](https://img.shields.io/badge/Sequelize-6-52B0E7)
![Zod](https://img.shields.io/badge/Zod-4-3E67B1)
![OpenAPI](https://img.shields.io/badge/OpenAPI-3.0.3-6BA539)
![Projeto](https://img.shields.io/badge/Projeto-Final%20M2-blue)

---

## Sumário

- [Visão geral](#visão-geral)
- [Tecnologias](#tecnologias)
- [Arquitetura](#arquitetura)
- [Banco de dados](#banco-de-dados)
- [Funcionalidades](#funcionalidades)
- [Autenticação e segurança](#autenticação-e-segurança)
- [Endpoints da API](#endpoints-da-api)
- [Regras financeiras](#regras-financeiras)
- [Instalação e execução](#instalação-e-execução)
- [Migrations e seeders](#migrations-e-seeders)
- [Testes e qualidade](#testes-e-qualidade)
- [Documentação da API](#documentação-da-api)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Histórico do projeto](#histórico-do-projeto)

---

## Visão geral

O MercadoÁgil 2.0 é a evolução do projeto desenvolvido no Módulo 1, migrando de uma aplicação executada pelo terminal com persistência local para uma API REST com banco de dados relacional.

O projeto foi desenvolvido colaborativamente pelo Squad 4.

A aplicação utiliza uma arquitetura organizada em rotas, controllers, middlewares, schemas, services e models, separando as responsabilidades de cada camada.

### Principais recursos

- Cadastro e autenticação de clientes e vendedores.
- Gerenciamento de pedidos.
- Aplicação e validação de cupons.
- Cálculo de descontos, frete, tributos e comissões.
- Confirmação e cancelamento de pedidos.
- Controle de acesso por perfil de usuário.
- Relatórios financeiros utilizando consultas SQL.
- Persistência relacional com PostgreSQL.
- Documentação dos contratos da API com OpenAPI.

## Tecnologias

| Tecnologia | Utilização |
|---|---|
| JavaScript / Node.js | Linguagem e ambiente de execução |
| Express 5 | Construção da API REST |
| PostgreSQL 16 | Banco de dados relacional |
| Sequelize 6 | ORM e persistência |
| Sequelize CLI | Migrations e seeders |
| PGlite | Ambiente PostgreSQL local |
| Zod 4 | Validação de dados |
| JWT | Autenticação |
| bcrypt | Proteção de senhas |
| express-rate-limit | Limitação de tentativas |
| ESLint | Análise estática |
| Prettier | Padronização do código |
| Node.js Test Runner | Testes automatizados |
| OpenAPI 3.0.3 | Documentação dos contratos |

## Arquitetura

A aplicação segue uma organização em camadas:

- **Routes:** definem os endpoints e os middlewares associados.
- **Controllers:** recebem as requisições e coordenam as respostas HTTP.
- **Services:** concentram as regras de negócio e operações.
- **Middlewares:** tratam autenticação, autorização, validação, limitação de requisições e erros.
- **Schemas:** definem os formatos e as regras de validação.
- **Models:** representam as entidades e os relacionamentos do banco.
- **Config:** concentra configurações de banco e regras de negócio.

Fluxo geral:

```text
Cliente HTTP
     |
     v
   Express
     |
     v
   Routes
     |
     v
 Middlewares
     |
     v
 Controllers
     |
     v
  Services
     |
     v
 Sequelize
     |
     v
 PostgreSQL
```

## Banco de dados

O projeto utiliza PostgreSQL e Sequelize para gerenciar a persistência.

A modelagem é composta por nove tabelas:

1. usuarios
2. clientes
3. vendedores
4. categorias
5. produtos
6. pedidos
7. itens_pedido
8. cupons
9. pedidos_cupons

A estrutura utiliza chaves primárias, chaves estrangeiras, restrições de integridade e relacionamentos 1:1, 1:N e N:N.

### Modelagem e documentação

- [Diagrama Entidade-Relacionamento](docs/der-mercadoagil.png)
- [Código-fonte do DER](docs/der-mercadoagil.dbml)
- [Decisões de Banco de Dados](docs/decisoes-banco.md)
- [Consultas SQL](docs/queries.sql)

O histórico financeiro dos pedidos é preservado por meio dos valores e percentuais registrados nos itens no momento da compra.

## Funcionalidades

### Autenticação

- Registro de clientes.
- Registro de vendedores.
- Login com e-mail e senha.
- Geração e validação de tokens JWT.
- Controle de acesso por perfil.

O cadastro público não permite criar usuários administradores.

### Pedidos

- Criação de pedidos com múltiplos itens.
- Aplicação de cupons.
- Cálculo financeiro.
- Confirmação de pedidos.
- Cancelamento de pedidos.

### Relatórios

- Faturamento total.
- Quantidade de pedidos confirmados.
- Ticket médio.
- Faturamento por categoria.
- Repasse e comissões por vendedor.
- Top 3 produtos mais vendidos.

A listagem geral de pedidos está identificada na rota, mas ainda não possui implementação funcional no controller.

## Autenticação e segurança

A API utiliza autenticação baseada em JWT.

As rotas protegidas recebem o token pelo cabeçalho:

```http
Authorization: Bearer SEU_TOKEN
```

Os principais mecanismos de segurança incluem:

- Senhas protegidas com bcrypt.
- Validação de entradas com Zod.
- Autenticação com JWT.
- Autorização baseada em papéis (RBAC).
- Rate limiting nas rotas de autenticação.
- Proteção de informações pessoais nas respostas.

### Perfis de acesso

| Recurso | Cliente | Vendedor | Administrador |
|---|---|---|---|
| Cadastro e login | Público | Público | Não permitido pelo cadastro público |
| Operações de pedidos | Sim, próprios | Não | Conforme implementação das rotas |
| Relatórios de faturamento | Não | Não | Sim |
| Faturamento por categoria | Não | Não | Sim |
| Relatório de repasse | Não | Sim | Sim |
| Top produtos | Não | Não | Sim |

## Endpoints da API

Base local:

```text
http://localhost:3000
```

### Saúde

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/saude` | Verificação de funcionamento da API |

### Autenticação

| Método | Endpoint | Descrição |
|---|---|---|
| POST | `/auth/registro` | Cadastro de cliente ou vendedor |
| POST | `/auth/login` | Autenticação do usuário |

### Pedidos

As operações de pedidos exigem autenticação JWT.

| Método | Endpoint | Descrição |
|---|---|---|
| POST | `/pedidos` | Criar pedido |
| POST | `/pedidos/:pedidoId/cupons` | Aplicar cupom |
| POST | `/pedidos/:pedidoId/confirmar` | Confirmar pedido |
| POST | `/pedidos/:pedidoId/cancelar` | Cancelar pedido |

**Observação:** `GET /pedidos` está presente no roteamento, mas retorna HTTP 501 porque a funcionalidade ainda não foi implementada.

### Relatórios

| Método | Endpoint | Permissão |
|---|---|---|
| GET | `/relatorios/faturamento` | Administrador |
| GET | `/relatorios/por-categoria` | Administrador |
| GET | `/relatorios/repasse` | Administrador ou vendedor |
| GET | `/relatorios/top-produtos` | Administrador |

## Regras financeiras

Os cálculos financeiros são realizados pela camada de serviços.

Entre as regras implementadas estão:

- Aplicação de cupons percentuais e fixos.
- Limite de até dois cupons por pedido.
- Respeito à cumulatividade dos cupons.
- Limite máximo de desconto percentual.
- Cálculo de frete por região e quantidade.
- Possibilidade de frete grátis.
- Cálculo de tributos por categoria.
- Cálculo de comissão e repasse por vendedor.
- Preservação dos valores históricos dos itens.

Os valores financeiros são tratados com precisão decimal e arredondamento em centavos.

## Instalação e execução

### Pré-requisitos

- Node.js 22 ou superior.
- npm.
- Git.

### 1. Clonar o repositório

```bash
git clone https://github.com/azevaldo/mercadoagil-squad-4.git
cd mercadoagil-squad-4
```

### 2. Instalar dependências

```bash
npm install
```

### 3. Configurar variáveis de ambiente

Copie o arquivo de exemplo:

```powershell
Copy-Item .env.example .env
```

Configure as variáveis de acordo com o ambiente:

```env
PORT=3000
DATABASE_URL=postgres://USUARIO:SENHA@HOST:PORTA/BANCO
DB_LOCAL=pglite
JWT_SECRET=SUBSTITUA_POR_UMA_CHAVE_SEGURA
```

Não compartilhe o arquivo `.env` nem publique segredos no GitHub.

### 4. Iniciar o banco local

Com o ambiente PGlite configurado:

```bash
npm run db:start
```

### 5. Executar migrations

```bash
npx sequelize-cli db:migrate
```

### 6. Executar seeders

```bash
npx sequelize-cli db:seed:all
```

### 7. Iniciar a API

```bash
npm start
```

A API ficará disponível na porta configurada, por padrão `3000`.

Para verificar o funcionamento:

```http
GET http://localhost:3000/saude
```

Resposta esperada:

```json
{
  "status": "ok"
}
```

## Migrations e seeders

A persistência é gerenciada pelo Sequelize CLI.

O projeto possui:

- Nove migrations para criação e estruturação das tabelas.
- Nove models correspondentes às entidades.
- Associações entre os models.
- Seis seeders para dados iniciais.

As migrations permitem versionar a estrutura do banco de dados, enquanto os seeders disponibilizam registros iniciais para desenvolvimento e testes.

## Testes e qualidade

O projeto utiliza o Node.js Test Runner.

### Comandos

| Comando | Finalidade |
|---|---|
| `npm test` | Executar testes automatizados |
| `npm run lint` | Executar ESLint |
| `npm run format:check` | Verificar formatação |
| `npm run format` | Aplicar formatação |
| `npm run check` | Executar verificações de estilo e lint |

Na última validação realizada durante o desenvolvimento:

- 278 testes aprovados.
- 22 suítes aprovadas.
- ESLint sem erros.
- Prettier aprovado nos cinco arquivos JavaScript modificados.

Os resultados representam a validação realizada naquele momento e podem mudar conforme novas alterações no projeto.

## Documentação da API

A documentação dos contratos utiliza OpenAPI 3.0.3.

Arquivo:

```text
docs/openapi.yaml
```

A validação pode ser realizada com:

```bash
npx swagger-cli validate docs/openapi.yaml
```

## Estrutura do projeto

```text
mercadoagil-squad-4/
├── config/
│   └── database.cjs
├── docs/
│   ├── openapi.yaml
│   ├── arquitetura.md
│   ├── contratos-pedidos.md
│   ├── decisoes-banco.md
│   ├── queries.sql
│   ├── der-mercadoagil.png
│   └── der-mercadoagil.dbml
├── migrations/
├── seeders/
├── src/
│   ├── app.js
│   ├── config/
│   ├── controllers/
│   ├── middlewares/
│   ├── models/
│   │   └── sequelize/
│   ├── routes/
│   ├── schemas/
│   ├── services/
│   └── utils/
├── test/
├── tests/
├── index.js
├── package.json
├── .env.example
└── README.md
```

## Histórico do projeto

O MercadoÁgil foi desenvolvido inicialmente no Módulo 1 como uma aplicação de marketplace executada pelo terminal.

No Módulo 2, o projeto evoluiu para uma API REST, incorporando:

- Persistência relacional com PostgreSQL.
- Mapeamento objeto-relacional com Sequelize.
- Migrations e seeders.
- Autenticação e autorização.
- Validação de dados com Zod.
- Consultas SQL e relatórios financeiros.
- Documentação com OpenAPI.

A evolução preserva o contexto e as regras de negócio desenvolvidas anteriormente, ampliando a arquitetura e os recursos técnicos da aplicação.

---

## Repositório

[MercadoÁgil — Squad 4](https://github.com/azevaldo/mercadoagil-squad-4)

Projeto acadêmico desenvolvido colaborativamente no Programadores do Amanhã — Projeto Final do Módulo 2.