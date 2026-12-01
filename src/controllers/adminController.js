const pool = require('../config/db');
const bcrypt = require('bcrypt');

// 1. Indicateurs clés en direct depuis MySQL
exports.getStats = async (req, res) => {
  try {
    const [[clients]] = await pool.query('SELECT COUNT(*) AS total FROM clients');
    const [[employees]] = await pool.query('SELECT COUNT(*) AS total FROM employees');
    const [[accounts]] = await pool.query('SELECT COUNT(*) AS total FROM accounts');
    const [[transactions]] = await pool.query('SELECT COUNT(*) AS total FROM transactions');
    const [[balance]] = await pool.query('SELECT COALESCE(SUM(balance), 0) AS totalBalance FROM accounts');

    res.json({
      success: true,
      stats: {
        totalClients: clients.total,
        totalEmployees: employees.total,
        totalAccounts: accounts.total,
        totalTransactions: transactions.total,
        totalDeposits: parseFloat(balance.totalBalance)
      }
    });
  } catch (error) {
    console.error('Erreur stats admin :', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des statistiques.' });
  }
};

// 2. Registre global des utilisateurs
exports.getUsers = async (req, res) => {
  try {
    const [users] = await pool.query(`
      SELECT u.id, u.email, u.role, u.is_active, u.created_at,
             c.first_name AS client_fn, c.last_name AS client_ln,
             e.first_name AS emp_fn, e.last_name AS emp_ln
      FROM users u
      LEFT JOIN clients c ON c.user_id = u.id
      LEFT JOIN employees e ON e.user_id = u.id
      ORDER BY u.id ASC
    `);

    const formatted = users.map(u => ({
      id: u.id,
      email: u.email,
      role: u.role,
      isActive: Boolean(u.is_active),
      createdAt: u.created_at,
      name: u.client_fn ? `${u.client_fn} ${u.client_ln}` : (u.emp_fn ? `${u.emp_fn} ${u.emp_ln}` : 'Administrateur')
    }));

    res.json({ success: true, users: formatted });
  } catch (error) {
    console.error('Erreur liste utilisateurs :', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des utilisateurs.' });
  }
};

// 3. Activer ou suspendre un utilisateur
exports.toggleUserStatus = async (req, res) => {
  try {
    const { id } = req.params;

    if (parseInt(id, 10) === req.session.user.id) {
      return res.status(400).json({ success: false, message: 'Action interdite : vous ne pouvez pas suspendre votre propre compte.' });
    }

    const [rows] = await pool.query('SELECT is_active FROM users WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Utilisateur introuvable.' });
    }

    const newStatus = rows[0].is_active ? 0 : 1;
    await pool.query('UPDATE users SET is_active = ? WHERE id = ?', [newStatus, id]);

    res.json({
      success: true,
      message: newStatus ? 'Compte réactivé avec succès.' : 'Compte suspendu avec succès.',
      isActive: Boolean(newStatus)
    });
  } catch (error) {
    console.error('Erreur changement statut :', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour du statut.' });
  }
};

// 4. Liste des employés (conseillers bancaires)
exports.getEmployees = async (req, res) => {
  try {
    const [employees] = await pool.query(`
      SELECT e.id, e.employee_code, e.first_name, e.last_name, e.position, e.created_at,
             u.id AS user_id, u.email, u.is_active
      FROM employees e
      JOIN users u ON e.user_id = u.id
      ORDER BY e.id DESC
    `);

    res.json({ success: true, employees });
  } catch (error) {
    console.error('Erreur liste employés :', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des employés.' });
  }
};

// 5. Création / Recrutement d'un nouvel employé
exports.createEmployee = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { firstName, lastName, email, position, employeeCode } = req.body;

    if (!firstName || !lastName || !email) {
      return res.status(400).json({ success: false, message: 'Prénom, nom et e-mail sont obligatoires.' });
    }

    // Vérification de l'unicité de l'e-mail
    const [existing] = await conn.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'Cette adresse e-mail existe déjà.' });
    }

    // Génération automatique du code employé si absent
    const code = employeeCode || `EMP-2026-${Math.floor(100 + Math.random() * 900)}`;

    await conn.beginTransaction();

    // Création de l'utilisateur avec rôle 'employee' (mot de passe initial : Password123!)
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const [userRes] = await conn.query(
      'INSERT INTO users (email, password_hash, role, is_active) VALUES (?, ?, "employee", 1)',
      [email, passwordHash]
    );

    // Profil employé
    await conn.query(
      'INSERT INTO employees (user_id, employee_code, first_name, last_name, position) VALUES (?, ?, ?, ?, ?)',
      [userRes.insertId, code, firstName, lastName, position || 'Conseiller de clientèle']
    );

    await conn.commit();

    res.status(201).json({
      success: true,
      message: `Conseiller ${firstName} ${lastName} enregistré avec succès (Code : ${code}).`
    });
  } catch (error) {
    await conn.rollback();
    console.error('Erreur createEmployee :', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la création de l\'employé.' });
  } finally {
    conn.release();
  }
};

// 6. Journal global d'audit de toutes les transactions bancaires
exports.getAllTransactions = async (req, res) => {
  try {
    const [transactions] = await pool.query(`
      SELECT 
        t.id, 
        t.reference, 
        t.type, 
        t.amount, 
        t.description, 
        t.status, 
        t.created_at,
        src.account_number AS source_account,
        dest.account_number AS dest_account,
        u.email AS operator_email
      FROM transactions t
      LEFT JOIN accounts src ON t.source_account_id = src.id
      LEFT JOIN accounts dest ON t.destination_account_id = dest.id
      JOIN users u ON t.created_by_user_id = u.id
      ORDER BY t.created_at DESC
      LIMIT 100
    `);

    res.json({ success: true, transactions });
  } catch (error) {
    console.error('Erreur audit transactions :', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération du journal des transactions.' });
  }
};
