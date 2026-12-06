const questionRepository = require('../repositories/question.repository');
const questionSetRepository = require('../repositories/question-set.repository');
const questionSetService = require('./question-set.service');
const { toOffset } = require('../utils/paginate');
const { notFound, conflict } = require('../errors/app-error');

// The service holds the rules. It says no by THROWING. It never touches req or res.

// Rule: a set that a game already used is frozen, so a played game can be explained later.
async function ensureNotFrozen(questionSetId) {
  if (await questionSetRepository.isUsedByGame(questionSetId)) {
    throw conflict(
      'QUESTION_SET_IN_USE',
      'This question set was used in a game, so its questions can no longer be changed.'
    );
  }
}

async function findQuestionOrFail(questionSetId, questionId) {
  const question = await questionRepository.findInSet(questionSetId, questionId);
  if (!question) {
    throw notFound('QUESTION_NOT_FOUND', `This set has no question with the id ${questionId}.`);
  }
  return question;
}

// Rule: the server sets the positions. The first choice is 0, the next is 1, and so on.
function toPositions(choices) {
  return {
    correct_index: choices.findIndex((choice) => choice.is_correct),
    choice_texts: choices.map((choice) => choice.choice_text),
  };
}

// Rule: only the owner of the set (or an admin) may see or change its questions.
async function list(questionSetId, query, user) {
  await questionSetService.get(questionSetId, user);
  const page = query.page || 1;
  const limit = query.limit || 10;
  const { rows, count } = await questionRepository.findAndCountBySet(questionSetId, {
    q: query.q,
    sort: query.sort,
    order: query.order,
    ...toOffset({ page, limit }),
  });
  return { rows, count, page, limit };
}

async function create(questionSetId, data, user) {
  await questionSetService.get(questionSetId, user);
  await ensureNotFrozen(questionSetId);
  const { correct_index: correctIndex, choice_texts: choiceTexts } = toPositions(data.choices);
  return questionRepository.createWithChoices(
    questionSetId,
    { question_text: data.question_text, correct_index: correctIndex },
    choiceTexts
  );
}

async function update(questionSetId, questionId, changes, user) {
  await questionSetService.get(questionSetId, user);
  const question = await findQuestionOrFail(questionSetId, questionId);
  await ensureNotFrozen(questionSetId);
  const fields = {};
  let choiceTexts;
  if (changes.question_text !== undefined) fields.question_text = changes.question_text;
  if (changes.choices !== undefined) {
    const positions = toPositions(changes.choices);
    fields.correct_index = positions.correct_index;
    choiceTexts = positions.choice_texts;
  }
  return questionRepository.updateWithChoices(question, fields, choiceTexts);
}

async function remove(questionSetId, questionId, user) {
  await questionSetService.get(questionSetId, user);
  const question = await findQuestionOrFail(questionSetId, questionId);
  await ensureNotFrozen(questionSetId);
  await questionRepository.remove(question);
}

module.exports = { list, create, update, remove };