const gameSessionRepository = require('../repositories/game-session.repository');
const questionSetRepository = require('../repositories/question-set.repository');
const questionRepository = require('../repositories/question.repository');
const { notFound, forbidden, conflict } = require('../errors/app-error');

// The service holds the rules. It says no by THROWING. It never touches req or res.

// Status moves forward only. A game still in the lobby may also be closed.
const ALLOWED_CHANGES = {
  LOBBY: ['RUNNING', 'CLOSED'],
  RUNNING: ['CLOSED'],
  CLOSED: [],
};

async function findOrFail(code) {
  const session = await gameSessionRepository.findByCode(code);
  if (!session) {
    throw notFound('SESSION_NOT_FOUND', `No game has the code ${code}.`);
  }
  return session;
}

function isOwner(session, user) {
  return session.user_id === user.user_id || user.role === 'ADMIN';
}

// A random six-digit code, from 100000 to 999999.
function makeCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// Try a few times to find a code nobody uses. The UNIQUE constraint on
// join_code is the last guard if two requests pick the same code together.
async function freeCode() {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = makeCode();
    if (!(await gameSessionRepository.findByCode(code))) return code;
  }
  throw conflict('JOIN_CODE_TAKEN', 'Could not make a free join code. Please try again.');
}

// Rule: the question set must exist and belong to the caller (or an admin).
// Rule: the host is the caller, and a new game always starts in the lobby.
async function create(data, user) {
  const questionSet = await questionSetRepository.findById(data.question_set_id);
  if (!questionSet) {
    throw notFound('QUESTION_SET_NOT_FOUND',
      `No question set has the id ${data.question_set_id}.`);
  }
  if (questionSet.user_id !== user.user_id && user.role !== 'ADMIN') {
    throw forbidden('This question set belongs to another host.');
  }
  return gameSessionRepository.create({
    question_set_id: questionSet.question_set_id,
    user_id: user.user_id,
    join_code: await freeCode(),
    status: 'LOBBY',
  });
}

// Anyone with the code may read a game.
function get(code) {
  return findOrFail(code);
}

// Rule: only forward. Starting a game puts it on question 1 and starts the clock for it.
// The start and end times are recorded when the status changes.
function changeStatus(session, status) {
  if (!ALLOWED_CHANGES[session.status].includes(status)) {
    throw conflict('INVALID_STATUS_CHANGE',
      `A game that is ${session.status} cannot become ${status}.`);
  }
  const now = new Date();
  const changes = { status };
  if (status === 'RUNNING') {
    changes.started_at = now;
    changes.current_position = 1;
    changes.question_started_at = now;
  }
  if (status === 'CLOSED') changes.ended_at = now;
  return gameSessionRepository.update(session, changes);
}

// Rule: only the NEXT question, and not after the last one.
// The clock for the new question starts now, and the server keeps it.
async function moveToQuestion(session, position) {
  if (session.status !== 'RUNNING') {
    throw conflict('GAME_NOT_RUNNING', 'The game is not running, so it has no question to move to.');
  }
  const total = await questionRepository.countBySet(session.question_set_id);
  if (session.current_position >= total) {
    throw conflict('NO_MORE_QUESTIONS', 'That was the last question. Close the game.');
  }
  if (position !== session.current_position + 1) {
    throw conflict('NOT_NEXT_QUESTION',
      `Only question ${session.current_position + 1} can come next.`);
  }
  return gameSessionRepository.update(session, {
    current_position: position,
    question_started_at: new Date(),
  });
}

// Rule: only the host (or an admin) moves the game, with ONE change at a time.
async function change(code, changes, user) {
  const session = await findOrFail(code);
  if (!isOwner(session, user)) {
    throw forbidden('This game belongs to another host.');
  }
  if (changes.status !== undefined) return changeStatus(session, changes.status);
  return moveToQuestion(session, changes.current_position);
}

module.exports = { findOrFail, create, get, change };