// Demo sandbox.
//
// Portfolio visitors share one database. Instead of a "read-only" switch, every demo
// session gets its own sandbox id:
//   - records a visitor creates are tagged with that id and expire automatically
//     (MongoDB TTL index on demoExpiresAt),
//   - a visitor only sees shared records plus the records of their own sandbox,
//   - shared records (seeded sample data or real data) cannot be changed or deleted
//     from inside a sandbox.
//
// Enforcement happens in Mongoose middleware, so it does not depend on URLs or on
// each controller remembering to check.

const { AsyncLocalStorage } = require('async_hooks');
const crypto = require('crypto');

const storage = new AsyncLocalStorage();

const SANDBOX_TTL_HOURS = Number(process.env.DEMO_SANDBOX_TTL_HOURS) || 6;
const SANDBOX_ID_PATTERN = /^[a-f0-9]{32}$/;

class DemoProtectedError extends Error {
  constructor(message = 'Sample data is protected in the demo. Create your own record to try editing or deleting.') {
    super(message);
    this.name = 'DemoProtectedError';
    this.status = 403;
    // Lets sandboxStatusMiddleware answer 403 even when a controller reports the error as 400/500.
    const store = storage.getStore();
    if (store) store.protectedHit = true;
  }
}

// Turn duplicate-key errors into a readable message instead of a raw E11000 string.
const friendlyDuplicateKey = (error, _res, next) => {
  if (error && (error.code === 11000 || error.code === 11001)) {
    const field = Object.keys(error.keyValue || error.keyPattern || {})[0] || 'value';
    const readable = field.replace(/([A-Z])/g, ' $1').toLowerCase();
    const err = new Error(`A record with this ${readable} already exists. Please use a different ${readable}.`);
    err.status = 409;
    return next(err);
  }
  next(error);
};

const newSandboxId = () => crypto.randomBytes(16).toString('hex');
const isValidSandboxId = (id) => typeof id === 'string' && SANDBOX_ID_PATTERN.test(id);

const currentSandbox = () => storage.getStore()?.sandboxId || null;

// Run fn (and everything it awaits) inside a sandbox.
const runInSandbox = (sandboxId, fn) => storage.run({ sandboxId }, fn);

const sandboxExpiry = () => new Date(Date.now() + SANDBOX_TTL_HOURS * 60 * 60 * 1000);

// Shared records have no sandbox id; a sandbox sees those plus its own. Outside any sandbox
// (real staff, anonymous visitors without a sandbox) only shared records are visible, so
// visitor data never affects anyone else, including availability for real guests.
// Maintenance code that must see everything passes the query option { allSandboxes: true }.
const visibleTo = (sandboxId) => (sandboxId
  ? { $or: [{ demoSessionId: null }, { demoSessionId: sandboxId }] }
  : { demoSessionId: null });
const seesAllSandboxes = (query) => Boolean(query.getOptions && query.getOptions().allSandboxes);

const PROTECTED_FIELDS = ['demoSessionId', 'demoExpiresAt', 'demoSeed', 'demoKey'];

const stripProtectedFields = (update) => {
  if (!update || typeof update !== 'object') return;
  for (const field of PROTECTED_FIELDS) {
    delete update[field];
    for (const op of ['$set', '$setOnInsert', '$unset', '$inc', '$push', '$rename']) {
      if (update[op]) delete update[op][field];
    }
  }
};

const SINGLE_TARGET_WRITES = ['findOneAndUpdate', 'findOneAndDelete', 'findOneAndReplace', 'updateOne', 'deleteOne', 'replaceOne'];
const MULTI_TARGET_WRITES = ['updateMany', 'deleteMany'];
const READS = ['find', 'findOne', 'countDocuments', 'distinct'];

function demoSandboxPlugin(schema) {
  schema.add({
    demoSeed: { type: Boolean, default: undefined },
    // Stable key of a seeded sample record; the seeder upserts by it and never touches other records.
    demoKey: { type: String, default: undefined, index: { sparse: true } },
    demoSessionId: { type: String, default: undefined, index: true },
    demoExpiresAt: { type: Date, default: undefined },
  });
  // Visitor records disappear on their own. Shared records never have demoExpiresAt.
  schema.index({ demoExpiresAt: 1 }, { expireAfterSeconds: 0 });

  schema.pre(READS, function () {
    if (seesAllSandboxes(this)) return;
    this.and([visibleTo(currentSandbox())]);
  });

  // Writes that target a single document: refuse when that document is shared.
  schema.pre(SINGLE_TARGET_WRITES, async function () {
    if (seesAllSandboxes(this)) return;
    const sandboxId = currentSandbox();
    this.and([visibleTo(sandboxId)]);
    if (!sandboxId) return;
    stripProtectedFields(this.getUpdate && this.getUpdate());
    const target = await this.model.findOne(this.getFilter()).select('demoSessionId').lean();
    if (target && target.demoSessionId !== sandboxId) throw new DemoProtectedError();
  });

  // Bulk writes (for example "unfeature all other posts") only touch the sandbox's own records.
  schema.pre(MULTI_TARGET_WRITES, function () {
    if (seesAllSandboxes(this)) return;
    const sandboxId = currentSandbox();
    this.and([{ demoSessionId: sandboxId || null }]);
    if (!sandboxId) return;
    stripProtectedFields(this.getUpdate && this.getUpdate());
  });

  schema.pre('save', function () {
    const sandboxId = currentSandbox();
    if (!sandboxId) return;
    if (this.isNew) {
      this.demoSessionId = sandboxId;
      this.demoExpiresAt = sandboxExpiry();
      this.demoSeed = undefined;
      this.demoKey = undefined;
      return;
    }
    if (this.demoSessionId !== sandboxId) throw new DemoProtectedError();
    if (['demoSessionId', 'demoExpiresAt', 'demoSeed', 'demoKey'].some(f => this.isModified(f))) {
      throw new DemoProtectedError('Sandbox fields cannot be changed.');
    }
  });

  schema.pre('deleteOne', { document: true, query: false }, function () {
    const sandboxId = currentSandbox();
    if (sandboxId && this.demoSessionId !== sandboxId) throw new DemoProtectedError();
  });

  schema.pre('insertMany', function (next, docs) {
    const sandboxId = currentSandbox();
    if (sandboxId && Array.isArray(docs)) {
      const expiresAt = sandboxExpiry();
      docs.forEach(doc => { doc.demoSessionId = sandboxId; doc.demoExpiresAt = expiresAt; delete doc.demoSeed; delete doc.demoKey; });
    }
    next();
  });

  schema.pre('aggregate', function () {
    if (this.options && this.options.allSandboxes) return;
    this.pipeline().unshift({ $match: visibleTo(currentSandbox()) });
  });

  schema.post('save', friendlyDuplicateKey);
  schema.post('insertMany', friendlyDuplicateKey);
  schema.post(['findOneAndUpdate', 'updateOne', 'updateMany'], friendlyDuplicateKey);
}

// Controllers report errors in different ways (400, 500 ...). When a request was refused
// because it touched protected sample data, answer 403 consistently.
const sandboxStatusMiddleware = (req, res, next) => {
  const json = res.json.bind(res);
  res.json = (body) => {
    const store = storage.getStore();
    if (store && store.protectedHit && res.statusCode >= 400) res.status(403);
    return json(body);
  };
  next();
};

// Save a document that a workflow updates as a side effect (for example a room's
// status when a booking is checked in). Inside a sandbox, shared documents are left
// unchanged instead of failing the whole request.
const saveUnlessShared = async (doc) => {
  try {
    return await doc.save();
  } catch (err) {
    if (err instanceof DemoProtectedError) {
      const store = storage.getStore();
      if (store) store.protectedHit = false; // expected and handled, not a refusal
      return doc;
    }
    throw err;
  }
};

const isProtectedError = (err) => err instanceof DemoProtectedError || err?.name === 'DemoProtectedError';

module.exports = {
  demoSandboxPlugin,
  runInSandbox,
  currentSandbox,
  newSandboxId,
  isValidSandboxId,
  saveUnlessShared,
  isProtectedError,
  sandboxStatusMiddleware,
  DemoProtectedError,
  SANDBOX_TTL_HOURS,
};
