const { matchedData } = require('express-validator');
const questionSetService = require('../services/question-set.service');
const { toJson: questionToJson } = require('./question.controller');
const { envelope } = require('../utils/paginate');

// What a client is allowed to see of a question set.
function toJson(questionSet) {
  const json = {
    id: questionSet.question_set_id,
    title: questionSet.title,
    description: questionSet.description,
    user_id: questionSet.user_id,
    cover_url: questionSet.cover_file ? `/uploads/covers/${questionSet.cover_file}` : null,
  };
  // Only present when the request asked for ?include=questions
  if (questionSet.questions) json.questions = questionSet.questions.map(questionToJson);
  return json;
}

async function list(req, res) {
  const query = matchedData(req, { locations: ['query'] });
  const result = await questionSetService.list(req.user, query);
  res.status(200).json(
    envelope(result.rows.map(toJson), result.count, { page: result.page, limit: result.limit })
  );
}

async function get(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const { include } = matchedData(req, { locations: ['query'] });
  const questionSet = await questionSetService.get(id, req.user, {
    includeQuestions: include === 'questions',
  });
  res.status(200).json(toJson(questionSet));
}

async function create(req, res) {
  const data = matchedData(req, { locations: ['body'] }); // only fields that passed a rule
  const questionSet = await questionSetService.create(data, req.user);
  res.status(201).json(toJson(questionSet));
}

async function update(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const changes = matchedData(req, { locations: ['body'] });
  const questionSet = await questionSetService.update(id, changes, req.user);
  res.status(200).json(toJson(questionSet));
}

async function remove(req, res) {
  const { id } = matchedData(req);
  await questionSetService.remove(id, req.user);
  res.status(204).end();
}

async function cover(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const questionSet = await questionSetService.setCover(id, req.file, req.user);
  res.status(200).json(toJson(questionSet));
}

module.exports = { list, get, create, update, remove, cover };