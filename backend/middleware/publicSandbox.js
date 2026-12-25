const { runInSandbox, isValidSandboxId, newSandboxId } = require('../utils/demoSandbox');

// In demo deployments (DEMO_MODE=true), anonymous visitors of the public website also work
// inside a sandbox. The browser keeps a random sandbox id and sends it in X-Demo-Sandbox, so
// a booking made on the website shows up for the same visitor after the demo login, and
// never becomes shared data. Every request starts here, even one carrying a bearer token:
// protect/optionalAuth then move a genuinely signed-in user into their own context, while a
// missing, forged or expired token leaves the request confined like any anonymous visitor.
const isDemoMode = () => process.env.DEMO_MODE === 'true';

const publicSandbox = (req, res, next) => {
  if (!isDemoMode()) return next();

  const headerId = req.headers['x-demo-sandbox'];
  if (isValidSandboxId(headerId)) {
    req.sandboxId = headerId;
    return runInSandbox(headerId, () => next());
  }

  // No sandbox id: reads see only shared data; writes go into a throwaway sandbox.
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const throwaway = newSandboxId();
  req.sandboxId = throwaway;
  return runInSandbox(throwaway, () => next());
};

module.exports = { publicSandbox, isDemoMode };
