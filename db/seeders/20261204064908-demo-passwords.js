'use strict';
const bcrypt = require('bcryptjs');

// The demo password for every seeded account. Choose your own: 8 to 72
// characters with a letter and a number. Write it in the README under
// "Demo accounts". It is only for demo data, never for a real account.
const DEMO_PASSWORD = 'keyn123';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
    // Only accounts that have no password yet.
    await queryInterface.bulkUpdate('users', { password_hash: hash }, { password_hash: null });
  },

  async down(queryInterface) {
    await queryInterface.bulkUpdate('users', { password_hash: null }, {});
  },
};