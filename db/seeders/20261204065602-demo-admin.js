'use strict';
const bcrypt = require('bcryptjs');

// Must be the SAME demo password as in the demo-passwords seeder.
const DEMO_PASSWORD = 'keyn123';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
    await queryInterface.bulkInsert('users', [
      {
        username: 'demo_admin',
        school_id: '2099-0003',
        full_name: 'Demo Admin',
        email: 'demo.admin@example.com',
        role: 'ADMIN',
        password_hash: hash,
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('users', { school_id: '2099-0003' });
  },
};