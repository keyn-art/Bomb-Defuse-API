'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Which question the game is on (1, 2, 3 ...). 0 means it has not started.
    await queryInterface.addColumn('game_sessions', 'current_position', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 0,
    });
    // When the server showed the current question. The server times every answer from here.
    await queryInterface.addColumn('game_sessions', 'question_started_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });
    // One answer per player per question. Only a constraint is safe against two requests at once.
    await queryInterface.addConstraint('answers', {
      type: 'unique',
      name: 'uq_answer_player_question',
      fields: ['player_id', 'question_id'],
    });
  },

  async down(queryInterface) {
    await queryInterface.removeConstraint('answers', 'uq_answer_player_question');
    await queryInterface.removeColumn('game_sessions', 'question_started_at');
    await queryInterface.removeColumn('game_sessions', 'current_position');
  },
};