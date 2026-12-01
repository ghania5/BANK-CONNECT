const db = require('../config/db');
const pool = db.pool || db;
const bcrypt = require('bcrypt');

// 1. Liste de tous les clients avec leurs comptes
exports.getClients = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        c.id AS client_id, c.first_name, c.last_name, c.phone, c.address,
        u.id AS user_id, u.email, u.is_active,
        a.id AS account_id, a.account_number, a.account_type, a.balance, a.currency, a.status AS account_status
      FROM clients c
      JOIN users u ON c.user_id = u.id
      LEFT JOIN accounts a ON a.client_id = c.id
      ORDER BY c.id DESC
    `);

    const clientsMap = {};
    rows.forEach(r => {
      if (!clientsMap[r.client_id]) {
        clientsMap[r.client_id] = {
          id: r.client_id,
          name: `${r.first_name} ${r.last_name}`.trim(),
          email: r.email,
          phone: r.phone,
          address: r.address,
          isActive: Boolean(r.is_active),
          accounts: []
        };
      }
      if (r.account_id) {
        clientsMap[r.client_id].accounts.push({
          id: r.account_id,
          accountNumber: r.account_number,
          type: r.account_type,
          balance: Number(r.balance),
          currency: r.currency,
          status: r.account_status
        });
      }
    });

    return res.json({ success: true, clients: Object.values(clientsMap) });
  } catch (err) {
    console.error('Erreur getClients :', err);
    return res.status(500).json({ success: false, message: 'Erreur lors de la récupération des clients.' });
  }
};

// 2. Création d'un client avec son premier compte ITHMAR
exports.createClient = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { firstName, lastName, phone, address, email, initialDeposit } = req.body;
    const createdBy = (req.session && req.session.user) ? req.session.user.id : 1;

    if (!firstName || !lastName || !phone || !email) {
      return res.status(400).json({ success: false, message: 'Veuillez remplir tous les champs obligatoires.' });
    }

    const depositAmount = parseFloat(initialDeposit) || 0;
    if (depositAmount < 0) {
      return res.status(400).json({ success: false, message: 'Le montant initial ne peut être négatif.' });
    }

    const [existingUsers] = await conn.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existingUsers.length > 0) {
      return res.status(400).json({ success: false, message: 'Cette adresse e-mail existe déjà.' });
    }

    await conn.beginTransaction();

    const passwordHash = await bcrypt.hash('Password123!', 10);
    const [userResult] = await conn.query(
      'INSERT INTO users (email, password_hash, role, is_active) VALUES (?, ?, "client", 1)',
      [email, passwordHash]
    );
    const userId = userResult.insertId;

    const [clientResult] = await conn.query(
      'INSERT INTO clients (user_id, first_name, last_name, phone, address) VALUES (?, ?, ?, ?, ?)',
      [userId, firstName, lastName, phone, address || 'Algérie']
    );
    const clientId = clientResult.insertId;

    const accountNumber = `DZ00200${Math.floor(10000000000 + Math.random() * 90000000000)}`;

    const [accResult] = await conn.query(
      'INSERT INTO accounts (account_number, client_id, account_type, balance, currency, status) VALUES (?, ?, "courant", ?, "DA", "active")',
      [accountNumber, clientId, depositAmount]
    );

    if (depositAmount > 0) {
      const ref = `DEP-${Date.now()}`;
      await conn.query(
        'INSERT INTO transactions (reference, destination_account_id, type, amount, description, status, created_by_user_id) VALUES (?, ?, "deposit", ?, "Dépôt initial à l\'ouverture", "completed", ?)',
        [ref, accResult.insertId, depositAmount, createdBy]
      );
    }

    await conn.commit();
    return res.status(201).json({ success: true, message: 'Client créé avec succès !', accountNumber });
  } catch (err) {
    await conn.rollback();
    console.error('Erreur createClient :', err);
    return res.status(500).json({ success: false, message: 'Erreur lors de la création du client.' });
  } finally {
    conn.release();
  }
};

// 3. Dépôt d'argent en DA (au guichet)
exports.makeDeposit = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { accountNumber, amount } = req.body;
    const depAmount = parseFloat(amount);
    const createdBy = (req.session && req.session.user) ? req.session.user.id : 1;

    if (!accountNumber || isNaN(depAmount) || depAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Numéro de compte ou montant invalide.' });
    }

    await conn.beginTransaction();

    const [accRows] = await conn.query('SELECT * FROM accounts WHERE account_number = ? FOR UPDATE', [accountNumber]);
    if (!accRows.length) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Compte introuvable.' });
    }
    const acc = accRows[0];
    if (acc.status !== 'active') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Ce compte est suspendu ou inactif.' });
    }

    const newBalance = parseFloat(acc.balance) + depAmount;
    await conn.query('UPDATE accounts SET balance = ? WHERE id = ?', [newBalance, acc.id]);

    const ref = `DEP-${Date.now()}`;
    await conn.query(
      'INSERT INTO transactions (reference, destination_account_id, type, amount, description, status, created_by_user_id) VALUES (?, ?, "deposit", ?, "Dépôt d\'espèces au guichet", "completed", ?)',
      [ref, acc.id, depAmount, createdBy]
    );

    await conn.commit();
    return res.json({ success: true, message: 'Dépôt effectué avec succès.', newBalance, reference: ref });
  } catch (err) {
    await conn.rollback();
    console.error('Erreur makeDeposit :', err);
    return res.status(500).json({ success: false, message: 'Erreur lors du dépôt.' });
  } finally {
    conn.release();
  }
};

// 4. Retrait d'argent en DA (au guichet)
exports.makeWithdraw = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { accountNumber, amount } = req.body;
    const withAmount = parseFloat(amount);
    const createdBy = (req.session && req.session.user) ? req.session.user.id : 1;

    if (!accountNumber || isNaN(withAmount) || withAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Numéro de compte ou montant invalide.' });
    }

    await conn.beginTransaction();

    const [accRows] = await conn.query('SELECT * FROM accounts WHERE account_number = ? FOR UPDATE', [accountNumber]);
    if (!accRows.length) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Compte introuvable.' });
    }
    const acc = accRows[0];
    if (acc.status !== 'active') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Ce compte est suspendu ou inactif.' });
    }
    if (parseFloat(acc.balance) < withAmount) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: `Solde insuffisant. Solde actuel : ${parseFloat(acc.balance).toLocaleString('fr-FR')} DA` });
    }

    const newBalance = parseFloat(acc.balance) - withAmount;
    await conn.query('UPDATE accounts SET balance = ? WHERE id = ?', [newBalance, acc.id]);

    const ref = `RET-${Date.now()}`;
    await conn.query(
      'INSERT INTO transactions (reference, source_account_id, type, amount, description, status, created_by_user_id) VALUES (?, ?, "withdrawal", ?, "Retrait d\'espèces au guichet", "completed", ?)',
      [ref, acc.id, withAmount, createdBy]
    );

    await conn.commit();
    return res.json({ success: true, message: 'Retrait effectué avec succès.', newBalance, reference: ref });
  } catch (err) {
    await conn.rollback();
    console.error('Erreur makeWithdraw :', err);
    return res.status(500).json({ success: false, message: 'Erreur lors du retrait.' });
  } finally {
    conn.release();
  }
};
