const jwt = require('jsonwebtoken');
const db = require('../models/db');

const JWT_SECRET = process.env.JWT_SECRET || 'corpkeeper-dev-secret-change-in-production';

const auth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    let token;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.query.token) {
      // Allow token via query param for direct download links
      token = req.query.token;
    }

    if (!token) {
      return res.status(401).json({ error: 'No token provided. Authorization header must be: Bearer <token>' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    const user = await db.users.findOne({ _id: decoded.userId });

    if (!user) {
      return res.status(401).json({ error: 'User not found. Token may be invalid.' });
    }

    // Attach user to request (exclude password hash)
    req.user = {
      _id: user._id,
      name: user.name,
      email: user.email,
    };

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token.' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token has expired.' });
    }
    return res.status(500).json({ error: 'Authentication error.' });
  }
};

module.exports = auth;
