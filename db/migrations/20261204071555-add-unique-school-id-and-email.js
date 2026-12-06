'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    // The Week 10 accounts have no school ID or email (NULL), and PostgreSQL
    // allows many NULLs in a unique column, so they are not a problem.
    await queryInterface.addConstraint('users', {
      type: 'unique',
      name: 'uq_users_school_id',
      fields: ['school_id'],
    });
    await queryInterface.addConstraint('users', {
      type: 'unique',
      name: 'uq_users_email',
      fields: ['email'],
    });
  },

  async down(queryInterface) {
    await queryInterface.removeConstraint('users', 'uq_users_email');
    await queryInterface.removeConstraint('users', 'uq_users_school_id');
  },
};