const express = require('express');
const router = express.Router();
const employeeController = require('../controllers/employeeController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

// Protection : seuls les employés et administrateurs y ont accès
router.use(requireAuth);
router.use(requireRole(['employee', 'admin']));

router.get('/clients', employeeController.getClients);
router.post('/clients', employeeController.createClient);
router.post('/deposit', employeeController.makeDeposit);
router.post('/withdraw', employeeController.makeWithdraw);

module.exports = router;
