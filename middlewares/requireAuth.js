import passport from 'passport';

// Middleware que asegura autenticación JWT y siempre responde JSON en caso de 401
export default function requireAuth(req, res, next) {
  return passport.authenticate('jwt', { session: false }, (err, user, info) => {
    if (err) return next(err);
    if (!user) {
      return res.status(401).json({ success: false, message: 'No autenticado' });
    }
    req.user = user;
    return next();
  })(req, res, next);
}
