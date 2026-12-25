const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const { seedDemoData } = require('../services/demoSeed');

const api = () => request(app);

// YYYY-MM-DD, n days from today (UTC)
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

const seed = async () => {
  process.env.SEED_ADMIN_PASSWORD = 'Admin@12345';
  process.env.SEED_MANAGER_PASSWORD = 'Manager@12345';
  return seedDemoData({ log: () => {} });
};

const loginAs = async (username, password) => {
  const res = await api().post('/api/auth/login').send({ username, password });
  if (res.status !== 200) throw new Error(`login ${username} failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
};

const demoSession = async (sandboxId) => {
  const res = await api().post('/api/auth/demo').send(sandboxId ? { sandboxId } : {});
  if (res.status !== 200) throw new Error(`demo login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
};

const createStaff = async (username, role) => {
  await User.create({ username, password: 'Staff@12345', role });
  return loginAs(username, 'Staff@12345');
};

const auth = (session) => ({ Authorization: `Bearer ${session.token}` });

module.exports = { api, day, seed, loginAs, demoSession, createStaff, auth };
