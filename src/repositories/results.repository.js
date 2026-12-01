// Hub Contract rule 7: one row per player per finished game.
//
// A game is finished when its status is CLOSED.
// A player "completed" the game when they answered every question in the
// game's question set (and the set has at least one question).
// If "since" is given, only games that ended after that time are returned.

const { QueryTypes } = require('sequelize');
const { sequelize } = require('../models');

async function findFinishedGamePlayers(since) {
  const sinceFilter = since ? 'AND gs.ended_at > :since' : '';

  const sql = `
    SELECT
      gs.join_code AS session_code,
      gs.started_at,
      gs.ended_at,
      COALESCE(u.school_id, u.username) AS school_id,
      p.nickname,
      p.score,
      CASE
        WHEN COUNT(DISTINCT q.question_id) > 0
         AND COUNT(DISTINCT a.question_id) >= COUNT(DISTINCT q.question_id)
        THEN true
        ELSE false
      END AS completed
    FROM game_sessions AS gs
    INNER JOIN players AS p
      ON p.session_id = gs.session_id
    INNER JOIN users AS u
      ON u.user_id = p.user_id
    LEFT JOIN questions AS q
      ON q.question_set_id = gs.question_set_id
    LEFT JOIN answers AS a
      ON a.player_id = p.player_id
      AND a.question_id = q.question_id
    WHERE gs.status = 'CLOSED'
      ${sinceFilter}
    GROUP BY
      gs.join_code,
      gs.started_at,
      gs.ended_at,
      u.username,
      u.school_id,
      p.player_id,
      p.nickname,
      p.score
    ORDER BY
      gs.join_code,
      p.score DESC,
      p.nickname ASC;
  `;

  return sequelize.query(sql, {
    type: QueryTypes.SELECT,
    replacements: since ? { since } : {},
  });
}

module.exports = {
  findFinishedGamePlayers,
};