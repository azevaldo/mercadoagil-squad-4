'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const usuarios = await queryInterface.sequelize.query(
      "SELECT id, email FROM usuarios WHERE papel = 'vendedor'",
      {
        type: Sequelize.QueryTypes.SELECT,
      }
    );

    const buscarId = (email) => {
      return usuarios.find(usuario => usuario.email === email).id;
    };

    await queryInterface.bulkInsert('vendedores', [
      {
        usuario_id: buscarId('contato@techbahia.example.com'),
        nome_loja: 'TechBahia',
        cnpj: '11222333000181',
      },
      {
        usuario_id: buscarId('contato@livrariasol.example.com'),
        nome_loja: 'Livraria Sol',
        cnpj: '45723174000110',
      },
      {
        usuario_id: buscarId('contato@casaverde.example.com'),
        nome_loja: 'Casa Verde',
        cnpj: '04252011000110',
      },
    ]);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('vendedores', {
      cnpj: {
        [Sequelize.Op.in]: [
          '11222333000181',
          '45723174000110',
          '04252011000110',
        ],
      },
    });
  },
};