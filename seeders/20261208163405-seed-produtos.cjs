'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const vendedores = await queryInterface.sequelize.query(
      'SELECT id, cnpj FROM vendedores',
      {
        type: Sequelize.QueryTypes.SELECT,
      }
    );

    const categorias = await queryInterface.sequelize.query(
      'SELECT id, nome FROM categorias',
      {
        type: Sequelize.QueryTypes.SELECT,
      }
    );

    const buscarVendedor = (cnpj) => {
      return vendedores.find(vendedor => vendedor.cnpj === cnpj).id;
    };

    const buscarCategoria = (nome) => {
      return categorias.find(categoria => categoria.nome === nome).id;
    };

    await queryInterface.bulkInsert('produtos', [
      {
        vendedor_id: buscarVendedor('11222333000181'),
        categoria_id: buscarCategoria('eletronicos'),
        nome: 'Mouse',
        preco: 120.00,
        estoque: 10,
        ativo: true,
      },
      {
        vendedor_id: buscarVendedor('45723174000110'),
        categoria_id: buscarCategoria('livros'),
        nome: 'Livro de JavaScript',
        preco: 80.00,
        estoque: 8,
        ativo: true,
      },
      {
        vendedor_id: buscarVendedor('11222333000181'),
        categoria_id: buscarCategoria('eletronicos'),
        nome: 'Teclado Mecânico',
        preco: 250.00,
        estoque: 5,
        ativo: true,
      },
      {
        vendedor_id: buscarVendedor('11222333000181'),
        categoria_id: buscarCategoria('eletronicos'),
        nome: 'Fone Bluetooth',
        preco: 180.00,
        estoque: 7,
        ativo: true,
      },
      {
        vendedor_id: buscarVendedor('45723174000110'),
        categoria_id: buscarCategoria('livros'),
        nome: 'Livro de Algoritmos',
        preco: 95.00,
        estoque: 6,
        ativo: true,
      },
      {
        vendedor_id: buscarVendedor('04252011000110'),
        categoria_id: buscarCategoria('alimentos'),
        nome: 'Café Especial',
        preco: 28.00,
        estoque: 20,
        ativo: true,
      },
      {
        vendedor_id: buscarVendedor('04252011000110'),
        categoria_id: buscarCategoria('vestuario'),
        nome: 'Camiseta de Algodão',
        preco: 59.90,
        estoque: 12,
        ativo: true,
      },
      {
        vendedor_id: buscarVendedor('04252011000110'),
        categoria_id: buscarCategoria('casa'),
        nome: 'Caneca de Cerâmica',
        preco: 35.00,
        estoque: 15,
        ativo: true,
      },
    ]);
  },

  async down(queryInterface, Sequelize) {
    const vendedores = await queryInterface.sequelize.query(
      'SELECT id, cnpj FROM vendedores',
      {
        type: Sequelize.QueryTypes.SELECT,
      }
    );

    const buscarVendedor = (cnpj) => {
      return vendedores.find(vendedor => vendedor.cnpj === cnpj).id;
    };

    await queryInterface.bulkDelete('produtos', {
      [Sequelize.Op.or]: [
        {
          vendedor_id: buscarVendedor('11222333000181'),
          nome: {
            [Sequelize.Op.in]: [
              'Mouse',
              'Teclado Mecânico',
              'Fone Bluetooth',
            ],
          },
        },
        {
          vendedor_id: buscarVendedor('45723174000110'),
          nome: {
            [Sequelize.Op.in]: [
              'Livro de JavaScript',
              'Livro de Algoritmos',
            ],
          },
        },
        {
          vendedor_id: buscarVendedor('04252011000110'),
          nome: {
            [Sequelize.Op.in]: [
              'Café Especial',
              'Camiseta de Algodão',
              'Caneca de Cerâmica',
            ],
          },
        },
      ],
    });
  },
};