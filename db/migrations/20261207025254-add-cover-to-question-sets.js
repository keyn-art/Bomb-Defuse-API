'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Only the file name is stored. The picture itself lives in uploads/covers.
    await queryInterface.addColumn('question_sets', 'cover_file', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('question_sets', 'cover_file');
  },
};