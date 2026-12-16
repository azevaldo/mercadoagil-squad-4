'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.bulkInsert('cupons', [
      {
        codigo: 'BEMVINDO10',
        tipo: 'percentual',
        valor: 10.00,
        validade: '2030-12-31',
        valor_minimo: 100.00,
        cumulativo: true,
        ativo: true,
      },
      {
        codigo: 'PDA15',
        tipo: 'fixo',
        valor: 15.00,
        validade: '2030-12-31',
        valor_minimo: 150.00,
        cumulativo: true,
        ativo: true,
      },
      {
        codigo: 'FRETEZERO',
        tipo: 'frete',
        valor: 0.00,
        validade: '2030-12-31',
        valor_minimo: 0.00,
        cumulativo: false,
        ativo: true,
      },
    ]);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('cupons', {
      codigo: {
        [Sequelize.Op.in]: [
          'BEMVINDO10',
          'PDA15',
          'FRETEZERO',
        ],
      },
    });
  },
};