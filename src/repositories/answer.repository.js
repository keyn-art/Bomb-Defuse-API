const { sequelize, Answer, Player } = require('../models');

// The only file that writes answers. It decides nothing.

// The answer and the player's new score are saved together or not at all.
// increment() adds in the database itself, so two answers at once never lose points.
// If the player already answered this question, the UNIQUE rule fails, nothing is saved,
// and the error handler turns it into 409 ALREADY_ANSWERED.
function createAndScore({ playerId, questionId, choiceId, correct, points }) {
  return sequelize.transaction(async (t) => {
    const answer = await Answer.create(
      { player_id: playerId, question_id: questionId, choice_id: choiceId, correct, points },
      { transaction: t }
    );
    await Player.increment('score', { by: points, where: { player_id: playerId }, transaction: t });
    const player = await Player.findByPk(playerId, { transaction: t });
    return { answer, player };
  });
}

module.exports = { createAndScore };