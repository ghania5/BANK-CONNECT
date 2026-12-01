const express = require('express');
const router = express.Router();
const expenseController = require('../controllers/expenseController');

// Vérification de connexion
const requireAuth = (req, res, next) => {
  if (!req.session?.user && !req.user) {
    return res.status(401).json({ success: false, message: 'Non authentifié. Veuillez vous connecter.' });
  }
  next();
};

router.use(requireAuth);

// Liste des clients à inviter
router.get('/clients', expenseController.getClients);

// Création d'un partage
router.post('/', expenseController.createExpense);
router.post('/create', expenseController.createExpense);

// Liste des partages du client
router.get('/', expenseController.getExpenses);

// Détails d'un partage
router.get('/:id', expenseController.getExpenseById);

// Paiement transactionnel
router.post('/:id/pay', expenseController.payShare);
router.post('/pay', expenseController.payShare);

module.exports = router;
