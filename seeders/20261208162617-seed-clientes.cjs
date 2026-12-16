'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const usuarios = await queryInterface.sequelize.query(
      "SELECT id, email FROM usuarios WHERE papel = 'cliente'",
      {
        type: Sequelize.QueryTypes.SELECT,
      }
    );

    const buscarId = (email) => {
      return usuarios.find(usuario => usuario.email === email).id;
    };

    await queryInterface.bulkInsert('clientes', [
      {
        usuario_id: buscarId('maria.santos@example.com'),
        nome: 'Maria Santos',
        cpf: '52998224725',
        uf: 'BA',
      },
      {
        usuario_id: buscarId('joao.lima@example.com'),
        nome: 'Joao Lima',
        cpf: '11144477735',
        uf: 'PR',
      },
      {
        usuario_id: buscarId('ana.costa@example.com'),
        nome: 'Ana Costa',
        cpf: '12345678909',
        uf: 'SP',
      },
    ]);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('clientes', {
      cpf: {
        [Sequelize.Op.in]: [
          '52998224725',
          '11144477735',
          '12345678909',
        ],
      },
    });
  },
};