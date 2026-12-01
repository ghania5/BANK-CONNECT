const { pool } = require('../config/db');

// Recherche d'un utilisateur par son email (avec requête préparée anti-injection SQL)
async function findByEmail(email) {
  const query = `
    SELECT u.id, u.email, u.password_hash, u.role, u.is_active,
           c.id AS client_id, c.first_name AS client_first_name, c.last_name AS client_last_name,
           e.id AS employee_id, e.first_name AS emp_first_name, e.last_name AS emp_last_name
    FROM users u
    LEFT JOIN clients c ON u.id = c.user_id
    LEFT JOIN employees e ON u.id = e.user_id
    WHERE u.email = ?
  `;
  const [rows] = await pool.execute(query, [email]);
  return rows[0] || null;
}

// Recherche par ID pour rafraîchir le profil en session
async function findById(id) {
  const query = `
    SELECT u.id, u.email, u.role, u.is_active,
           c.id AS client_id, c.first_name AS client_first_name, c.last_name AS client_last_name,
           e.id AS employee_id, e.first_name AS emp_first_name, e.last_name AS emp_last_name
    FROM users u
    LEFT JOIN clients c ON u.id = c.user_id
    LEFT JOIN employees e ON u.id = e.user_id
    WHERE u.id = ?
  `;
  const [rows] = await pool.execute(query, [id]);
  return rows[0] || null;
}

module.exports = {
  findByEmail,
  findById
};
