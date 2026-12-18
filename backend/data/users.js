const crypto = require('crypto');

// Admin and manager passwords come from the environment. If they are not set,
// a random password is generated and printed once by the seeder.
const generated = {};
const passwordFor = (envName, label) => {
  if (process.env[envName]) return process.env[envName];
  generated[label] = crypto.randomBytes(9).toString('base64url');
  return generated[label];
};

// The demo account is intentionally public. It is read-only on the server
// (see middleware/authMiddleware.js), so visitors can explore without changing data.
const DEMO_PASSWORD = 'demo1234';

const users = [
  { username: 'admin', password: passwordFor('SEED_ADMIN_PASSWORD', 'admin'), role: 'Admin' },
  { username: 'manager', password: passwordFor('SEED_MANAGER_PASSWORD', 'manager'), role: 'Manager' },
  { username: 'demo', password: DEMO_PASSWORD, role: 'Admin' },
];

module.exports = users;
module.exports.generatedPasswords = generated;
