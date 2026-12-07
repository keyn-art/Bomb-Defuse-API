const fs = require('fs');
const path = require('path');
const questionSetRepository = require('../repositories/question-set.repository');
const { toOffset } = require('../utils/paginate');
const { notFound, forbidden } = require('../errors/app-error');

// The service holds the rules. It says no by THROWING. It never touches req or res.

async function findOrFail(id) {
  const questionSet = await questionSetRepository.findById(id);
  if (!questionSet) {
    throw notFound('QUESTION_SET_NOT_FOUND', `No question set has the id ${id}.`);
  }
  return questionSet;
}

function isOwner(questionSet, user) {
  return questionSet.user_id === user.user_id || user.role === 'ADMIN';
}

// Rule: a host sees their own sets. An admin sees every set.
async function list(user, query) {
  const page = query.page || 1;
  const limit = query.limit || 10;
  const { rows, count } = await questionSetRepository.findAndCount({
    ownerId: user.role === 'ADMIN' ? undefined : user.user_id,
    q: query.q,
    sort: query.sort,
    order: query.order,
    ...toOffset({ page, limit }),
  });
  return { rows, count, page, limit };
}

// Rule: a set can be read by its owner or by an admin.
// With options.includeQuestions, the questions and choices come in the same query.
async function get(id, user, options = {}) {
  const questionSet = options.includeQuestions
    ? await questionSetRepository.findByIdWithQuestions(id)
    : await questionSetRepository.findById(id);
  if (!questionSet) {
    throw notFound('QUESTION_SET_NOT_FOUND', `No question set has the id ${id}.`);
  }
  if (!isOwner(questionSet, user)) {
    throw forbidden('This question set belongs to another host.');
  }
  return questionSet;
}

// Rule: the owner is the caller. A client can never choose user_id.
function create(data, user) {
  return questionSetRepository.create({ ...data, user_id: user.user_id });
}

// Rule: only the owner (or an admin) may change a set.
async function update(id, changes, user) {
  const questionSet = await findOrFail(id);
  if (!isOwner(questionSet, user)) {
    throw forbidden('This question set belongs to another host.');
  }
  return questionSetRepository.update(questionSet, changes);
}

// Rule: only the owner (or an admin) may delete a set.
async function remove(id, user) {
  const questionSet = await findOrFail(id);
  if (!isOwner(questionSet, user)) {
    throw forbidden('This question set belongs to another host.');
  }
  await questionSetRepository.remove(questionSet);
}

// The upload middleware saves the file BEFORE we know who owns the set,
// so a refused upload must delete the file again.
function discard(file) {
  fs.unlink(file.path, () => {});
}

// Rule: only the owner (or an admin) may change a set's cover. A new cover
// replaces the old one, and the old file is deleted.
async function setCover(id, file, user) {
  let questionSet;
  try {
    questionSet = await findOrFail(id);
    if (!isOwner(questionSet, user)) {
      throw forbidden('This question set belongs to another host.');
    }
  } catch (error) {
    discard(file);
    throw error;
  }
  const oldFile = questionSet.cover_file;
  const updated = await questionSetRepository.update(questionSet, { cover_file: file.filename });
  if (oldFile) {
    fs.unlink(path.join(file.destination, oldFile), () => {});
  }
  return updated;
}

module.exports = { list, get, create, update, remove, setCover };