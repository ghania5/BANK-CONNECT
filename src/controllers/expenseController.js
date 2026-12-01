const db = require('../config/db');
const pool = db.pool || db;

// Récupérer le client connecté
async function getConnectedClientId(req) {
  const userId = req.session?.user?.id || req.user?.id;
  if (!userId) return null;
  const [rows] = await pool.query('SELECT id FROM clients WHERE user_id = ? LIMIT 1', [userId]);
  return rows.length > 0 ? rows[0].id : null;
}

// 1. Liste des clients pour invitation
exports.getClients = async (req, res) => {
  try {
    const currentClientId = await getConnectedClientId(req);
    const [clients] = await pool.query(`
      SELECT c.id, c.first_name, c.last_name, c.phone, u.email 
      FROM clients c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE c.id != ?
      ORDER BY c.last_name ASC
    `, [currentClientId || 0]);

    return res.json({ success: true, clients });
  } catch (error) {
    console.error('Erreur getClients:', error);
    return res.status(500).json({ success: false, message: 'Erreur serveur lors de la récupération des clients' });
  }
};
exports.getAvailableClients = exports.getClients;

// 2. Créer un partage de dépenses
exports.createExpense = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const creatorId = await getConnectedClientId(req);
    if (!creatorId) {
      connection.release();
      return res.status(401).json({ success: false, message: 'Client non authentifié' });
    }

    const { title, description, total_amount, totalAmount, distribution_type, distributionType, participants, participantIds, customShares } = req.body;
    const finalTitle = title ? title.trim() : '';
    const rawTotal = total_amount !== undefined ? total_amount : totalAmount;
    const total = parseFloat(rawTotal);
    const distType = distribution_type || distributionType || 'equal';

    if (!finalTitle || isNaN(total) || total <= 0) {
      connection.release();
      return res.status(400).json({ success: false, message: 'Titre et montant total valide obligatoires' });
    }

    await connection.beginTransaction();

    const [groupResult] = await connection.query(`
      INSERT INTO expense_groups (creator_id, title, description, total_amount, distribution_type, status)
      VALUES (?, ?, ?, ?, ?, 'pending')
    `, [creatorId, finalTitle, description || null, total, distType]);

    const expenseGroupId = groupResult.insertId;
    let membersToInsert = [];

    if (Array.isArray(participants) && participants.length > 0) {
      let sum = 0;
      participants.forEach(p => {
        const share = parseFloat(p.amount_due) || 0;
        sum += share;
        membersToInsert.push({
          clientId: parseInt(p.client_id || p.id),
          amountDue: share
        });
      });
      const creatorShare = Math.max(0, total - sum);
      membersToInsert.push({ clientId: creatorId, amountDue: creatorShare });
    } else if (Array.isArray(participantIds)) {
      const pids = participantIds.map(Number).filter(id => id !== creatorId);
      const totalPeople = pids.length + 1;
      const equalShare = total / totalPeople;

      pids.forEach(pid => {
        const share = distType === 'custom' && customShares ? (parseFloat(customShares[pid]) || 0) : equalShare;
        membersToInsert.push({ clientId: pid, amountDue: share });
      });
      const creatorShare = distType === 'custom' && customShares ? (parseFloat(customShares[creatorId]) || (total - membersToInsert.reduce((a, b) => a + b.amountDue, 0))) : equalShare;
      membersToInsert.push({ clientId: creatorId, amountDue: creatorShare });
    } else {
      connection.release();
      return res.status(400).json({ success: false, message: 'Veuillez sélectionner au moins un participant' });
    }

    for (const m of membersToInsert) {
      await connection.query(`
        INSERT INTO expense_members (expense_group_id, user_id, amount_due, amount_paid, payment_status)
        VALUES (?, ?, ?, 0.00, 'pending')
      `, [expenseGroupId, m.clientId, m.amountDue]);
    }

    await connection.commit();
    connection.release();
    return res.status(201).json({ success: true, message: 'Partage créé avec succès', expense_id: expenseGroupId });
  } catch (error) {
    await connection.rollback();
    connection.release();
    console.error('Erreur createExpense:', error);
    return res.status(500).json({ success: false, message: 'Erreur lors de la création du partage' });
  }
};
exports.createExpenseGroup = exports.createExpense;

// 3. Liste des partages
exports.getExpenses = async (req, res) => {
  try {
    const clientId = await getConnectedClientId(req);
    if (!clientId) {
      return res.status(401).json({ success: false, message: 'Non authentifié' });
    }

    const [expenses] = await pool.query(`
      SELECT eg.*, 
             CONCAT(c.first_name, ' ', c.last_name) AS creator_name,
             em.amount_due AS my_amount_due,
             em.amount_paid AS my_amount_paid,
             em.payment_status AS my_payment_status
      FROM expense_groups eg
      JOIN clients c ON eg.creator_id = c.id
      LEFT JOIN expense_members em ON em.expense_group_id = eg.id AND em.user_id = ?
      WHERE eg.creator_id = ? OR em.id IS NOT NULL
      ORDER BY eg.created_at DESC
    `, [clientId, clientId]);

    return res.json({ success: true, expenses, current_user_id: clientId });
  } catch (error) {
    console.error('Erreur getExpenses:', error);
    return res.status(500).json({ success: false, message: 'Erreur lors de la récupération des partages' });
  }
};
exports.getMyExpenseGroups = exports.getExpenses;

// 4. Détails d'un partage
exports.getExpenseById = async (req, res) => {
  try {
    const expenseId = req.params.id;
    const clientId = await getConnectedClientId(req);

    const [groups] = await pool.query(`
      SELECT eg.*, CONCAT(c.first_name, ' ', c.last_name) AS creator_name
      FROM expense_groups eg
      JOIN clients c ON eg.creator_id = c.id
      WHERE eg.id = ?
    `, [expenseId]);

    if (groups.length === 0) {
      return res.status(404).json({ success: false, message: 'Partage introuvable' });
    }

    const [members] = await pool.query(`
      SELECT em.*, CONCAT(c.first_name, ' ', c.last_name) AS client_name, c.id AS client_id
      FROM expense_members em
      JOIN clients c ON em.user_id = c.id
      WHERE em.expense_group_id = ?
    `, [expenseId]);

    return res.json({
      success: true,
      expense: groups[0],
      members: members.map(m => ({ ...m, is_current_user: m.user_id === clientId })),
      current_user_id: clientId
    });
  } catch (error) {
    console.error('Erreur getExpenseById:', error);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};
exports.getExpenseGroupDetails = exports.getExpenseById;

// 5. Payer sa part (Débit direct du compte bancaire)
exports.payShare = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const expenseId = req.params.id || req.body.expenseGroupId || req.body.expense_id;
    const clientId = await getConnectedClientId(req);
    const userId = req.session?.user?.id || req.user?.id || 1;

    if (!clientId) {
      connection.release();
      return res.status(401).json({ success: false, message: 'Client non authentifié' });
    }

    await connection.beginTransaction();

    const [memberRows] = await connection.query(`
      SELECT em.*, eg.creator_id, eg.title 
      FROM expense_members em
      JOIN expense_groups eg ON em.expense_group_id = eg.id
      WHERE em.expense_group_id = ? AND em.user_id = ?
      FOR UPDATE
    `, [expenseId, clientId]);

    if (memberRows.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(404).json({ success: false, message: 'Vous ne faites pas partie de ce partage' });
    }

    const member = memberRows[0];
    const remaining = parseFloat(member.amount_due) - parseFloat(member.amount_paid || 0);

    if (remaining <= 0 || member.payment_status === 'paid') {
      await connection.rollback();
      connection.release();
      return res.status(400).json({ success: false, message: 'Votre part est déjà entièrement réglée' });
    }

    const [payerAccounts] = await connection.query(`
      SELECT * FROM accounts 
      WHERE client_id = ? AND status = 'active' 
      ORDER BY balance DESC LIMIT 1
      FOR UPDATE
    `, [clientId]);

    if (payerAccounts.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(400).json({ success: false, message: 'Aucun compte bancaire actif trouvé pour effectuer le paiement' });
    }

    const payerAccount = payerAccounts[0];
    if (parseFloat(payerAccount.balance) < remaining) {
      await connection.rollback();
      connection.release();
      return res.status(400).json({ success: false, message: `Solde insuffisant (${parseFloat(payerAccount.balance).toLocaleString('fr-FR')} DA). Part à payer : ${remaining.toLocaleString('fr-FR')} DA.` });
    }

    // Débit direct du compte du client (le solde baisse immédiatement)
    await connection.query('UPDATE accounts SET balance = balance - ? WHERE id = ?', [remaining, payerAccount.id]);

    // Enregistrement de la transaction de paiement de facture
    const reference = 'EXP-' + Date.now();
    const description = `Paiement part de facture : ${member.title}`;
    const [txResult] = await connection.query(`
      INSERT INTO transactions (reference, source_account_id, destination_account_id, type, amount, description, status, created_by_user_id)
      VALUES (?, ?, NULL, 'payment', ?, ?, 'completed', ?)
    `, [reference, payerAccount.id, remaining, description, userId]);

    // Mise à jour de la part
    await connection.query(`
      UPDATE expense_members 
      SET amount_paid = amount_paid + ?, payment_status = 'paid', paid_at = NOW(), transaction_id = ?
      WHERE id = ?
    `, [remaining, txResult.insertId, member.id]);

    // Clôture du partage si toutes les parts sont réglées
    const [unpaid] = await connection.query(`
      SELECT COUNT(*) as count FROM expense_members 
      WHERE expense_group_id = ? AND payment_status != 'paid'
    `, [expenseId]);

    let isSettled = false;
    if (unpaid[0].count === 0) {
      await connection.query(`UPDATE expense_groups SET status = 'completed' WHERE id = ?`, [expenseId]);
      isSettled = true;
    }

    await connection.commit();
    connection.release();

    return res.json({
      success: true,
      message: `Votre part de ${remaining.toLocaleString('fr-FR')} DA a été prélevée avec succès !`,
      reference,
      isSettled
    });
  } catch (error) {
    await connection.rollback();
    connection.release();
    console.error('Erreur payShare:', error);
    return res.status(500).json({ success: false, message: 'Erreur lors du règlement de la part' });
  }
};
exports.payExpenseShare = exports.payShare;
