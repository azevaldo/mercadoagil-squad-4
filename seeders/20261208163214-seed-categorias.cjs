'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.bulkInsert('categorias', [
      {
        nome: 'eletronicos',
        aliquota: 12.00,
        comissao: 8.00,
      },
      {
        nome: 'livros',
        aliquota: 0.00,
        comissao: 15.00,
      },
      {
        nome: 'alimentos',
        aliquota: 5.00,
        comissao: 10.00,
      },
      {
        nome: 'vestuario',
        aliquota: 8.00,
        comissao: 12.00,
      },
      {
        nome: 'casa',
        aliquota: 10.00,
        comissao: 10.00,
      },
    ]);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('categorias', {
      nome: {
        [Sequelize.Op.in]: [
          'eletronicos',
          'livros',
          'alimentos',
          'vestuario',
          'casa',
        ],
      },
    });
  },
};