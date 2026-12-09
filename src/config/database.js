// Database settings for BOTH the running API and sequelize-cli.
// Values come from .env - nothing secret is written in this file.
const env = require('./env');

const settings = {
  dialect: 'postgres',
  logging: false,
  // Track seeders in a table, the same way migrations are tracked,
  // so running "db:seed:all" twice does not insert the data twice.
  seederStorage: 'sequelize',
  pool: { max: 10, min: 0, idle: 10000 },
};

if (env.db.url) {
  // On a server: one address.
  settings.url = env.db.url;
} else {
  // On your computer: five separate settings.
  Object.assign(settings, {
    username: env.db.user,
    password: env.db.password,
    database: env.db.name,
    host: env.db.host,
    port: env.db.port,
  });
}

// A hosted database wants an encrypted connection.
if (env.db.ssl) {
  settings.dialectOptions = { ssl: { require: true, rejectUnauthorized: false } };
}

module.exports = {
  development: settings,
  test: settings,
  production: settings,
};