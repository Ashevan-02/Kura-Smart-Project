const jwt = require('jsonwebtoken');

const PUBLIC_KEY = process.env.JWT_PUBLIC_KEY?.replace(/\\n/g, '\n');
const PRIVATE_KEY = process.env.JWT_PRIVATE_KEY?.replace(/\\n/g, '\n');
const EXPIRY = process.env.JWT_EXPIRY || '7d';

/**
 * Sign a JWT for a parent.
 */
function signToken(parentId) {
  return jwt.sign({ sub: parentId }, PRIVATE_KEY, {
    algorithm: 'RS256',
    expiresIn: EXPIRY,
  });
}

/**
 * Middleware: verify JWT and attach parent to req.
 * Implements sliding window by issuing a refreshed token in the response header.
 */
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, PUBLIC_KEY, { algorithms: ['RS256'] });
    req.parentId = payload.sub;

    // Sliding window: issue a fresh token on each authenticated request
    const newToken = signToken(payload.sub);
    res.setHeader('X-Refreshed-Token', newToken);

    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token invalid or expired' });
  }
}

module.exports = { authenticate, signToken };
