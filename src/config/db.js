const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'bank_connect',
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true
});

async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✅ Connecté avec succès à la base de données MySQL : ' + (process.env.DB_NAME || 'bank_connect'));
    connection.release();
  } catch (error) {
    console.error('❌ Erreur de connexion à MySQL :', error.message);
  }
}

if (require.main === module) {
  testConnection();
}

module.exports = {
  pool,
  testConnection
};
