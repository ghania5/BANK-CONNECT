# 🏦 BANK CONNECT • ITHMAR (إثمار)
> Plateforme Bancaire Numérique Moderne — Projet Universitaire Individuel  
> **Auteur :** Ghania Beldjouher  Bousta Aya
> **Technologies :** Node.js • Express • MySQL (XAMPP) • HTML5 / CSS3 / Vanilla JS • Jest  

---

## 🌟 Présentation Générale
**BANK CONNECT** est une application web bancaire complète conçue pour simuler les opérations financières d'un établissement bancaire moderne en Algérie, sous l'identité de marque **ITHMAR • إثمار**.

L'application intègre une expérience utilisateur trilingue (Français, Arabe avec support RTL complet, Anglais), inspirée de l'art géométrique traditionnel du **Zellige algérien** et des standards bancaires nationaux (cartes Dahabia / CIB, monnaie en Dinars Algériens DA).

---

## 🎯 Fonctionnalités Principales

### 1. Authentification & Contrôle d'Accès (RBAC)
- Gestion des rôles : **Administrateur**, **Employé d'agence**, **Client**.
- Hachage cryptographique sécurisé des mots de passe avec `bcrypt`.
- Sessions authentifiées côté serveur avec protection contre les accès non autorisés.

### 2. Espace Employé (Guichet d'Agence)
- **Ouverture de compte :** Création d'un client et attribution instantanée d'un compte bancaire officiel.
- **Opérations de caisse :** Dépôt d'espèces et retrait d'espèces en temps réel.
- **Historique et traçabilité :** Journalisation de toutes les opérations d'agence avec référence unique (`DEP-...`, `WTH-...`) et nom de l'agent guichetier.

### 3. Espace Client (Banque en Ligne)
- **Tableau de bord dynamique :** Visualisation des comptes bancaires sous forme de cartes élégantes (Compte Courant & Compte Épargne) avec solde actualisé en direct.
- **Virements instantanés :** Transfert de fonds de compte à compte avec validation transactionnelle ACID.
- **Reçus numériques officiels :** Génération et impression immédiate du bordereau de virement avec tampon électronique certifié.
- **Historique des flux :** Journal détaillé des débits (rouge) et crédits (vert).

### 4. Module Collaboratif : Partage des Dépenses (Split Bill)
- Création de dépenses communes (facture de restaurant, voyage, achat groupé).
- Choix du mode de calcul : **Répartition égale** ou **Répartition personnalisée**.
- Prélèvement direct de la part de chaque participant sur son compte bancaire.
- Clôture automatique du groupe (`completed`) dès règlement intégral des quotes-parts.

---

## 🏛️ Architecture Technique & Paradigmes

Le projet est conçu selon une architecture logicielle **MVC (Modèle - Vue - Contrôleur)** stricte :

```text
bank-connect/
├── public/                 # Vues Frontend (HTML5, CSS3, JS Vanilla)
│   ├── css/                # Feuilles de styles (thème Zellige ITHMAR)
│   ├── js/                 # Logique client & fetch() REST
│   ├── views/              # Tableaux de bord (admin, employé, client)
│   └── index.html          # Page de connexion principale
├── src/
│   ├── config/
│   │   ├── db.js           # Pool de connexions MySQL (mysql2/promise)
│   │   └── schema.sql      # Script de création des tables relationnelles
│   ├── controllers/        # Contrôleurs métier
│   │   ├── authController.js
│   │   ├── clientController.js
│   │   ├── employeeController.js
│   │   └── expenseController.js
│   ├── routes/             # Routes Express modulaires
│   │   ├── authRoutes.js
│   │   ├── clientRoutes.js
│   │   ├── employeeRoutes.js
│   │   └── expenseRoutes.js
│   └── app.js              # Point d'entrée du serveur Express
├── tests/                  # Tests unitaires & intégration (Jest)
│   └── bank.test.js
├── docs/
│   └── PARADIGMES.md       # Analyse formelle des 6 paradigmes de programmation
├── .env                    # Variables d'environnement
├── package.json
└── README.md
```

### 🧬 Les 6 Paradigmes de Programmation Démontrés
1. **Impératif :** Algorithmes pas à pas et calculs arithmétiques séquentiels (`expenseController.js`).
2. **Structuré :** Arborescences logiques modulaires et Guard Clauses (`clientController.js`).
3. **Fonctionnel :** Immutabilité et transformations pures avec `map()`, `reduce()` (`clientController.js`).
4. **Logique :** Contraintes d'intégrité relationnelle et déduction d'invariants (`schema.sql`).
5. **Déclaratif :** Requêtes SQL relationnelles et mise en page CSS Grid (`client-dashboard.html`).
6. **Concurrent :** Transactions ACID et verrous pessimistes `FOR UPDATE` (`expenseController.js`).

*(Consultez le fichier `docs/PARADIGMES.md` pour l'analyse académique détaillée).*

---

## ⚙️ Installation & Lancement sous Windows

### Prérequis
- [Node.js](https://nodejs.org/) (version 18 ou supérieure)
- [XAMPP](https://www.apachefriends.org/) (avec Apache et MySQL activés)
- [VS Code](https://code.visualstudio.com/)

### Étapes d'installation
1. **Démarrer MySQL :** Ouvrez le panneau de configuration **XAMPP Control Panel** et démarrez le module **MySQL**.
2. **Importer la base de données :**
   - Ouvrez phpMyAdmin : `http://localhost/phpmyadmin`
   - Créez la base `bank_connect` et exécutez le script SQL `src/config/schema.sql`.
3. **Installer les dépendances Node.js :**
   ```bash
   cd C:\Users\beldj\bank-connect
   npm install
   ```
4. **Configurer les variables d'environnement (`.env`) :**
   ```env
   PORT=3000
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=bank_connect
   SESSION_SECRET=ithmar_super_secret_key_2026
   ```
5. **Démarrer le serveur :**
   ```bash
   node src/app.js
   ```
6. **Accéder à l'application :**  
   Rendez-vous sur [http://localhost:3000](http://localhost:3000) dans votre navigateur.

---

## 🧪 Tests Automatisés avec Jest

Le projet inclut une suite complète de tests d'intégration simulant les flux critiques :

```bash
# Lancer tous les tests automatisés
npm test
```

### Scénarios couverts :
- [x] Vérification de l'état du serveur (`GET /api/health`)
- [x] Authentification avec identifiants valides et invalides
- [x] Opération de dépôt et validation de l'incrément de solde
- [x] Rejet d'un virement en cas de solde insuffisant
- [x] Création et règlement atomique d'un partage de dépenses

---

## 🔒 Sécurité & Bonnes Pratiques Bancaires
- **Protection contre les injections SQL :** Utilisation systématique de requêtes préparées avec paramètres typés `?`.
- **Intégrité financière :** Aucune opération comptable sans transaction `START TRANSACTION ... COMMIT / ROLLBACK` sur moteur InnoDB.
- **Types de données stricts :** Utilisation exclusive de `DECIMAL(15, 2)` pour éviter les imprécisions d'arrondi des nombres flottants.

---
*Projet réalisé individuellement avec rigueur par Ghania Beldjouher pour l'obtention de son module universitaire.*
