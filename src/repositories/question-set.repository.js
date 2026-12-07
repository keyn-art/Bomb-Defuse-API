const { Op } = require('sequelize');
const { QuestionSet, Question, Choice, GameSession } = require('../models');

// The only file that queries question_sets. It decides nothing:
// it returns a row, a list, or null.

// sort may only name one of these keys: the client never chooses a column.
const SORT_COLUMNS = { id: 'question_set_id', title: 'title' };

function findAll() {
  return QuestionSet.findAll({ order: [['question_set_id', 'ASC']] });
}

function findAllByOwner(userId) {
  return QuestionSet.findAll({
    where: { user_id: userId },
    order: [['question_set_id', 'ASC']],
  });
}

// One page of sets, with the total, for the { data, meta } envelope.
// ownerId is left out for an admin, who sees every set.
function findAndCount({ ownerId, q, sort = 'id', order = 'asc', limit, offset }) {
  const where = {};
  if (ownerId) where.user_id = ownerId;
  if (q) where.title = { [Op.iLike]: `%${q}%` };
  return QuestionSet.findAndCountAll({
    where,
    order: [[SORT_COLUMNS[sort], order.toUpperCase()]],
    limit,
    offset,
  });
}

function findById(id) {
  return QuestionSet.findByPk(id); // a row, or null
}

// One query loads the set, its questions and their choices (no N+1 loop).
function findByIdWithQuestions(id) {
  return QuestionSet.findByPk(id, {
    include: [{ model: Question, as: 'questions', include: [{ model: Choice, as: 'choices' }] }],
    order: [
      [{ model: Question, as: 'questions' }, 'question_id', 'ASC'],
      [{ model: Question, as: 'questions' }, { model: Choice, as: 'choices' }, 'choice_index', 'ASC'],
    ],
  });
}

function create(data) {
  return QuestionSet.create(data);
}

function update(questionSet, changes) {
  return questionSet.update(changes);
}

function remove(questionSet) {
  return questionSet.destroy();
}

// true when at least one game was started from this set
async function isUsedByGame(questionSetId) {
  const games = await GameSession.count({ where: { question_set_id: questionSetId } });
  return games > 0;
}

module.exports = {
  findAll,
  findAllByOwner,
  findAndCount,
  findById,
  findByIdWithQuestions,
  create,
  update,
  remove,
  isUsedByGame,
};