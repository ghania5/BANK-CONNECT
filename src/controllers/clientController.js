const db = require('../config/db');
const pool = db.pool || db;



// Récupérer le tableau de bord du client connecté (profil, comptes, solde global, dernières opérations)
exports.getDashboard = async (req, res) => {
  try {
    const userId = req.session.user.id;

    // 1. Profil client
    const [clients] = await pool.query('SELECT * FROM clients WHERE user_id = ?', [userId]);
    if (!clients.length) {
      return res.status(404).json({ success: false, message: 'Profil client introuvable.' });
    }
    const client = clients[0];

    // 2. Liste de ses comptes
    const [accounts] = await pool.query(
      'SELECT id, account_number, account_type, balance, currency, status, created_at FROM accounts WHERE client_id = ? ORDER BY id ASC',
      [client.id]
    );

    const accountIds = accounts.map(a => a.id);
    const totalBalance = accounts.reduce((sum, a) => sum + parseFloat(a.balance || 0), 0);

    // 3. Transactions récentes liées à ses comptes
    let transactions = [];
    if (accountIds.length > 0) {
      const placeholders = accountIds.map(() => '?').join(',');
      const query = `
        SELECT t.id, t.reference, t.type, t.amount, t.description, t.status, t.created_at,
               t.source_account_id, t.destination_account_id,
               sa.account_number AS source_acc,
               da.account_number AS dest_acc
        FROM transactions t
        LEFT JOIN accounts sa ON t.source_account_id = sa.id
        LEFT JOIN accounts da ON t.destination_account_id = da.id
        WHERE t.source_account_id IN (${placeholders}) OR t.destination_account_id IN (${placeholders})
        ORDER BY t.created_at DESC
        LIMIT 10
      `;
      const [txRows] = await pool.query(query, [...accountIds, ...accountIds]);
      transactions = txRows;
    }

    return res.json({
      success: true,
      client,
      accounts,
      totalBalance: totalBalance.toFixed(2),
      transactions
    });
  } catch (error) {
    console.error('Erreur getDashboard client :', error);
    return res.status(500).json({ success: false, message: 'Erreur lors du chargement de l\'espace client.' });
  }
};

// Effectuer un virement sécurisé (ACID Transaction avec vérification du destinataire et du solde)
exports.makeTransfer = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const userId = req.session.user.id;
    const { sourceAccountId, destinationAccountNumber, amount, description } = req.body;

    const transferAmount = parseFloat(amount);
    if (isNaN(transferAmount) || transferAmount <= 0) {
      conn.release();
      return res.status(400).json({ success: false, message: 'Le montant du virement doit être supérieur à 0 DA.' });
    }

    if (!destinationAccountNumber || !destinationAccountNumber.trim()) {
      conn.release();
      return res.status(400).json({ success: false, message: 'Veuillez saisir le numéro de compte du destinataire.' });
    }

    await conn.beginTransaction();

    // 1. Vérifier que le compte émetteur appartient bien au client connecté et qu'il est actif
    const [clients] = await conn.query('SELECT id FROM clients WHERE user_id = ?', [userId]);
    if (!clients.length) {
      await conn.rollback();
      conn.release();
      return res.status(403).json({ success: false, message: 'Profil client non autorisé.' });
    }
    const clientId = clients[0].id;

    const [srcRows] = await conn.query(
      'SELECT id, account_number, balance, status FROM accounts WHERE id = ? AND client_id = ? FOR UPDATE',
      [sourceAccountId, clientId]
    );

    if (!srcRows.length) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ success: false, message: 'Compte émetteur introuvable ou non autorisé.' });
    }

    const sourceAccount = srcRows[0];
    if (sourceAccount.status !== 'active') {
      await conn.rollback();
      conn.release();
      return res.status(400).json({ success: false, message: 'Votre compte est suspendu ou inactif.' });
    }

    if (parseFloat(sourceAccount.balance) < transferAmount) {
      await conn.rollback();
      conn.release();
      return res.status(400).json({ success: false, message: 'Solde insuffisant pour effectuer ce virement.' });
    }

    // 2. Vérifier que le compte destinataire existe et est actif
    const [destRows] = await conn.query(
      'SELECT a.id, a.account_number, a.status, c.first_name, c.last_name FROM accounts a JOIN clients c ON a.client_id = c.id WHERE a.account_number = ? FOR UPDATE',
      [destinationAccountNumber.trim()]
    );

    if (!destRows.length) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ success: false, message: 'Numéro de compte destinataire introuvable.' });
    }

    const destAccount = destRows[0];
    if (destAccount.id === sourceAccount.id) {
      await conn.rollback();
      conn.release();
      return res.status(400).json({ success: false, message: 'Impossible d\'effectuer un virement vers le même compte.' });
    }

    if (destAccount.status !== 'active') {
      await conn.rollback();
      conn.release();
      return res.status(400).json({ success: false, message: 'Le compte du destinataire n\'est pas actif.' });
    }

    // 3. Effectuer le débit et le crédit
    await conn.query('UPDATE accounts SET balance = balance - ? WHERE id = ?', [transferAmount, sourceAccount.id]);
    await conn.query('UPDATE accounts SET balance = balance + ? WHERE id = ?', [transferAmount, destAccount.id]);

    // 4. Générer la référence et enregistrer la transaction
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randSuffix = Math.floor(1000 + Math.random() * 9000);
    const reference = `VIR-${dateStr}-${randSuffix}`;

    const [txResult] = await conn.query(
      `INSERT INTO transactions 
       (reference, source_account_id, destination_account_id, type, amount, description, status, created_by_user_id) 
       VALUES (?, ?, ?, 'transfer', ?, ?, 'completed', ?)`,
      [reference, sourceAccount.id, destAccount.id, transferAmount, description || 'Virement bancaire ITHMAR', userId]
    );

    // 5. Générer le reçu officiel
    const receiptNumber = `REC-${dateStr}-${randSuffix}`;
    const receiptData = JSON.stringify({
      reference,
      type: 'transfer',
      amount: transferAmount,
      currency: 'DA',
      sourceAccount: sourceAccount.account_number,
      destinationAccount: destAccount.account_number,
      recipientName: `${destAccount.first_name} ${destAccount.last_name}`,
      motif: description || 'Virement de fonds',
      date: new Date().toISOString()
    });

    await conn.query(
      'INSERT INTO receipts (receipt_number, transaction_id, receipt_data) VALUES (?, ?, ?)',
      [receiptNumber, txResult.insertId, receiptData]
    );

    await conn.commit();
    conn.release();

    return res.status(200).json({
      success: true,
      message: 'Virement effectué avec succès !',
      reference,
      receiptNumber,
      amount: transferAmount,
      recipientName: `${destAccount.first_name} ${destAccount.last_name}`
    });
  } catch (error) {
    await conn.rollback();
    conn.release();
    console.error('Erreur makeTransfer client :', error);
    return res.status(500).json({ success: false, message: 'Erreur lors de l\'exécution du virement.' });
  }
};

// Récupérer les détails d'un reçu officiel pour impression
exports.getReceipt = async (req, res) => {
  try {
    const { reference } = req.params;
    const [rows] = await pool.query(
      `SELECT r.receipt_number, r.receipt_data, r.generated_at, t.reference, t.amount, t.type
       FROM receipts r
       JOIN transactions t ON r.transaction_id = t.id
       WHERE t.reference = ?`,
      [reference]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Reçu introuvable.' });
    }

    const receipt = rows[0];
    const parsedData = typeof receipt.receipt_data === 'string' ? JSON.parse(receipt.receipt_data) : receipt.receipt_data;

    return res.json({
      success: true,
      receipt: {
        receiptNumber: receipt.receipt_number,
        generatedAt: receipt.generated_at,
        ...parsedData
      }
    });
  } catch (error) {
    console.error('Erreur getReceipt :', error);
    return res.status(500).json({ success: false, message: 'Impossible de récupérer le reçu.' });
  }
};
