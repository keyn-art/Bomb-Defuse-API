const { Op } = require('sequelize');
const { sequelize, Question, Choice } = require('../models');

// The only file that queries questions and choices. It decides nothing.
const CHOICES = { model: Choice, as: 'choices' };
const BY_POSITION = [CHOICES, 'choice_index', 'ASC'];
const SORT_COLUMNS = { id: 'question_id', text: 'question_text' };

function toRows(questionId, choiceTexts) {
  return choiceTexts.map((text, index) => ({
    question_id: questionId,
    choice_index: index,
    choice_text: text,
  }));
}

function findById(id, transaction) {
  return Question.findByPk(id, { include: [CHOICES], order: [BY_POSITION], transaction });
}

function findInSet(questionSetId, questionId) {
  return Question.findOne({
    where: { question_id: questionId, question_set_id: questionSetId },
    include: [CHOICES],
    order: [BY_POSITION],
  });
}

function countBySet(questionSetId) {
  return Question.count({ where: { question_set_id: questionSetId } });
}

// The question at position 1, 2, 3 ... of a set. The order is the order they were added.
async function findAtPosition(questionSetId, position) {
  const rows = await Question.findAll({
    attributes: ['question_id'],
    where: { question_set_id: questionSetId },
    order: [['question_id', 'ASC']],
    limit: 1,
    offset: position - 1,
  });
  if (rows.length === 0) return null;
  return findById(rows[0].question_id);
}

// One page of a set's questions, with the total, for the { data, meta } envelope.
function findAndCountBySet(questionSetId, { q, sort = 'id', order = 'asc', limit, offset }) {
  const where = { question_set_id: questionSetId };
  if (q) where.question_text = { [Op.iLike]: `%${q}%` };
  return Question.findAndCountAll({
    where,
    include: [CHOICES],
    distinct: true,
    order: [[SORT_COLUMNS[sort], order.toUpperCase()], BY_POSITION],
    limit,
    offset,
  });
}

// A question and its choices are saved together or not at all.
function createWithChoices(questionSetId, fields, choiceTexts) {
  return sequelize.transaction(async (t) => {
    const question = await Question.create(
      { ...fields, question_set_id: questionSetId },
      { transaction: t }
    );
    await Choice.bulkCreate(toRows(question.question_id, choiceTexts), { transaction: t });
    return findById(question.question_id, t);
  });
}

// choiceTexts is optional: when it is given, the old choices are replaced.
function updateWithChoices(question, fields, choiceTexts) {
  return sequelize.transaction(async (t) => {
    await question.update(fields, { transaction: t });
    if (choiceTexts) {
      await Choice.destroy({ where: { question_id: question.question_id }, transaction: t });
      await Choice.bulkCreate(toRows(question.question_id, choiceTexts), { transaction: t });
    }
    return findById(question.question_id, t);
  });
}

function remove(question) {
  return question.destroy();
}

module.exports = {
  findById,
  findInSet,
  countBySet,
  findAtPosition,
  findAndCountBySet,
  createWithChoices,
  updateWithChoices,
  remove,
};