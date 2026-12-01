const bcrypt = require('bcrypt');
const userModel = require('../models/userModel');

// Connexion de n'importe quel utilisateur (Admin, Employé ou Client)
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email et mot de passe requis.'
      });
    }

    const user = await userModel.findByEmail(email);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Identifiants incorrects.'
      });
    }

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Ce compte est désactivé.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Identifiants incorrects.'
      });
    }

    // Détermination dynamique du nom selon les données réelles en base
    let fullName = user.email.split('@')[0];
    if (user.client_first_name) {
      fullName = `${user.client_first_name} ${user.client_last_name}`.trim();
    } else if (user.emp_first_name) {
      fullName = `${user.emp_first_name} ${user.emp_last_name}`.trim();
    } else if (user.role === 'admin') {
      fullName = 'Administrateur';
    }

    // Initialisation de la session utilisateur
    req.session.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: fullName
    };

    return res.json({
      success: true,
      message: 'Connexion réussie.',
      user: req.session.user
    });
  } catch (error) {
    console.error('Erreur lors de la connexion :', error);
    return res.status(500).json({
      success: false,
      message: 'Erreur serveur lors de la connexion.'
    });
  }
};

// Déconnexion de l'utilisateur
exports.logout = (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de la déconnexion.'
      });
    }
    res.clearCookie('connect.sid');
    return res.json({
      success: true,
      message: 'Déconnexion réussie.'
    });
  });
};

// Récupération de l'utilisateur connecté
exports.getCurrentUser = (req, res) => {
  if (!req.session || !req.session.user) {
    return res.status(401).json({
      success: false,
      message: 'Non authentifié.'
    });
  }
  return res.json({
    success: true,
    user: req.session.user
  });
};
