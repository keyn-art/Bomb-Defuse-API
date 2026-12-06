const userRepository = require('../repositories/user.repository');
const password = require('../security/password');
const token = require('../security/token');
const { unauthorized } = require('../errors/app-error');

// Rule: register ALWAYS creates a PLAYER. A client never chooses its role.
// "username" is NOT NULL in the table, so it is made from the school ID.
async function register(data) {
  const passwordHash = await password.hash(data.password);
  return userRepository.create({
    username: data.school_id.replace('-', '_'),
    school_id: data.school_id,
    full_name: data.full_name,
    email: data.email,
    role: 'PLAYER',
    password_hash: passwordHash,
  });
}

// Rule: a wrong password and an unknown school ID get the SAME 401, so the
// login cannot be used to find out which school IDs have accounts.
async function login(schoolId, plainPassword) {
  const user = await userRepository.findForLogin(schoolId);
  const ok = await password.matches(plainPassword, user ? user.password_hash : null);
  if (!user || !ok) {
    throw unauthorized('The school ID or the password is wrong.', 'INVALID_CREDENTIALS');
  }
  const signed = token.issue(user);
  const payload = token.verify(signed);
  return { token: signed, expires_in: payload.exp - payload.iat, user };
}

module.exports = { register, login };