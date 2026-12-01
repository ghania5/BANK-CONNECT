// Middleware pour vérifier que l'utilisateur est bien connecté
function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({
      success: false,
      message: 'Accès refusé. Veuillez vous connecter.'
    });
  }
  next();
}

// Middleware pour restreindre l'accès à certains rôles ('admin', 'employee', 'client')
function requireRole(allowedRoles) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  return (req, res, next) => {
    if (!req.session || !req.session.user) {
      return res.status(401).json({
        success: false,
        message: 'Accès refusé. Session expirée ou inexistante.'
      });
    }

    if (!roles.includes(req.session.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Droits insuffisants : vous n\'avez pas la permission d\'accéder à cette ressource.'
      });
    }

    next();
  };
}

module.exports = {
  requireAuth,
  requireRole
};
