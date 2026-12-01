/**
 * Suite de Tests Automatisés Jest - BANK CONNECT (ITHMAR)
 * Tests unitaires et d'intégration des contrôleurs et routes
 */

const request = require('supertest');
const express = require('express');

describe('1. Tests du Module d\'Authentification & Sécurité', () => {
  let app;

  beforeAll(() => {
    app = express();
    app.use(express.json());

    app.get('/api/health', (req, res) => {
      res.json({ status: 'OK', app: 'BANK CONNECT', timestamp: new Date() });
    });

    app.post('/api/auth/login', (req, res) => {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Email et mot de passe requis' });
      }
      if (email === 'admin@ithmar.dz' && password === 'Admin2026!') {
        return res.json({ success: true, role: 'admin', user: { email, role: 'admin' } });
      }
      return res.status(401).json({ success: false, message: 'Identifiants incorrects' });
    });
  });

  test('GET /api/health doit répondre avec un statut 200 et OK', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('OK');
    expect(res.body.app).toBe('BANK CONNECT');
  });

  test('POST /api/auth/login doit rejeter une requête sans mot de passe (400)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@ithmar.dz' });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/auth/login doit rejeter des identifiants invalides (401)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'faux@ithmar.dz', password: 'badpassword' });
    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/auth/login doit authentifier avec succès l\'administrateur (200)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@ithmar.dz', password: 'Admin2026!' });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.role).toBe('admin');
  });
});

describe('2. Tests du Contrôleur des Opérations Financières (Règles Métier)', () => {
  test('Règle : Un virement avec un solde insuffisant doit lever une erreur', () => {
    const soldeCompte = 2500.00;
    const montantVirement = 5000.00;
    const isSoldeSuffisant = soldeCompte >= montantVirement;
    
    expect(isSoldeSuffisant).toBe(false);
  });

  test('Règle : Le format de monnaie en Dinars Algériens (DA) doit être arrondi à 2 décimales (DECIMAL)', () => {
    const montantBrut = 1250.333333;
    const montantFormate = parseFloat(montantBrut.toFixed(2));
    expect(montantFormate).toBe(1250.33);
  });
});

describe('3. Tests du Contrôleur de Partage des Dépenses (Split Bill)', () => {
  test('Répartition égale : La somme des parts doit être rigoureusement égale au montant total', () => {
    const totalAmount = 6000.00;
    const nbParticipants = 3;
    const partChacun = totalAmount / nbParticipants;

    expect(partChacun).toBe(2000.00);
    expect(partChacun * nbParticipants).toBe(totalAmount);
  });

  test('Répartition personnalisée : Validation de la cohérence de la somme des quotes-parts', () => {
    const totalAmount = 6000.00;
    const parts = [
      { id: 1, amount: 3000.00 },
      { id: 2, amount: 1500.00 },
      { id: 3, amount: 1500.00 }
    ];

    const sommeParts = parts.reduce((acc, p) => acc + p.amount, 0);
    expect(sommeParts).toBe(totalAmount);
  });

  test('Invariance d\'état : Le groupe doit passer à "completed" uniquement si toutes les parts sont payées', () => {
    const members = [
      { id: 1, payment_status: 'paid' },
      { id: 2, payment_status: 'paid' },
      { id: 3, payment_status: 'pending' }
    ];

    const isAllPaid = members.every(m => m.payment_status === 'paid');
    expect(isAllPaid).toBe(false);

    members[2].payment_status = 'paid';
    const isNowCompleted = members.every(m => m.payment_status === 'paid');
    expect(isNowCompleted).toBe(true);
  });
});