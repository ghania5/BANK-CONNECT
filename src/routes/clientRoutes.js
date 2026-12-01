const express = require('express');
const router = express.Router();
const clientController = require('../controllers/clientController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

// Sécurisation stricte : réservé aux clients connectés
router.use(requireAuth, requireRole('client'));

// Données du tableau de bord (profil, comptes, transactions récentes)
router.get('/dashboard', clientController.getDashboard);

// Exécution d'un virement sécurisé
router.post('/transfer', clientController.makeTransfer);

// Consultation du reçu numérique
router.get('/receipt/:reference', clientController.getReceipt);

module.exports = router;
