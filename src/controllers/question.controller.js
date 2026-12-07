const { matchedData } = require('express-validator');
const questionService = require('../services/question.service');
const { envelope } = require('../utils/paginate');

// What a client is allowed to see of a question. This is the host's view,
// so it shows which choice is correct.
function toJson(question) {
  return {
    id: question.question_id,
    question_set_id: question.question_set_id,
    question_text: question.question_text,
    choices: question.choices.map((choice) => ({
      id: choice.choice_id,
      choice_index: choice.choice_index,
      choice_text: choice.choice_text,
      is_correct: choice.choice_index === question.correct_index,
    })),
  };
}

// Only the two fields that have rules leave the controller.
function pickChoices(choices) {
  return choices.map((choice) => ({
    choice_text: choice.choice_text,
    is_correct: choice.is_correct,
  }));
}

async function list(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const query = matchedData(req, { locations: ['query'] });
  const result = await questionService.list(id, query, req.user);
  res.status(200).json(
    envelope(result.rows.map(toJson), result.count, { page: result.page, limit: result.limit })
  );
}

async function create(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const body = matchedData(req, { locations: ['body'] });
  const data = { question_text: body.question_text, choices: pickChoices(body.choices) };
  const question = await questionService.create(id, data, req.user);
  res.status(201).json(toJson(question));
}

async function update(req, res) {
  const { id, questionId } = matchedData(req, { locations: ['params'] });
  const body = matchedData(req, { locations: ['body'] });
  const changes = {};
  if (body.question_text !== undefined) changes.question_text = body.question_text;
  if (body.choices !== undefined) changes.choices = pickChoices(body.choices);
  const question = await questionService.update(id, questionId, changes, req.user);
  res.status(200).json(toJson(question));
}

async function remove(req, res) {
  const { id, questionId } = matchedData(req, { locations: ['params'] });
  await questionService.remove(id, questionId, req.user);
  res.status(204).end();
}

module.exports = { list, create, update, remove, toJson };