#  ANALYSE DES PARADIGMES DE PROGRAMMATION
## Projet Universitaire : BANK CONNECT (ITHMAR • إثمار)
**Auteur :** Ghania Beldjouher  Bousta Aya


---

## Introduction
Une application bancaire d'envergure industrielle comme **BANK CONNECT** ne repose pas sur une approche monolithique ou un paradigme unique. Elle mobilise une synergie de **six paradigmes fondamentaux** afin de répondre aux exigences de modularité, de sécurité transactionnelle, de maintenabilité et de rigueur mathématique.

Ce document présente l'analyse formelle et critique de chaque paradigme tel qu'implémenté dans le code source réel du projet.

---

## 1. Le Paradigme Impératif

### 1.1 Définition
Le paradigme impératif est un modèle d'exécution centré sur la **mutation explicite de l'état** de la machine à travers une séquence ordonnée d'instructions et d'affectations (`état initial → affectation 1 → état intermédiaire → affectation 2 → état final`).

### 1.2 Exemple réel dans BANK CONNECT
Le calcul et l'ajustement du reliquat des parts lors d'une répartition personnalisée ou égale d'une dépense commune.

### 1.3 Chemin du fichier
`src/controllers/expenseController.js`

### 1.4 Extrait de code
```javascript
let sum = 0;
participants.forEach(p => {
  const share = parseFloat(p.amount_due) || 0;
  sum += share; // Mutation séquentielle de la variable d'état
  membersToInsert.push({
    clientId: parseInt(p.client_id || p.id),
    amountDue: share
  });
});
const creatorShare = Math.max(0, total - sum); // Calcul impératif du solde restant
membersToInsert.push({ clientId: creatorId, amountDue: creatorShare });
```

### 1.5 Justification théorique
Ce bloc illustre le paradigme impératif par l'utilisation de variables mutables en mémoire (`sum`, `membersToInsert`) dont la valeur est recalculée pas à pas au fur et à mesure du parcours séquentiel. Le programme décrit explicitement *comment* la mémoire doit évoluer à chaque étape de calcul.

### 1.6 Limites
- **Effets de bord :** La mutation de variables partagées peut introduire des comportements inattendus lors d'exécutions asynchrones non maîtrisées.
- **Difficulté de traçabilité :** En cas d'exception au milieu de la boucle, l'état intermédiaire de `membersToInsert` devient incohérent.

---

## 2. Le Paradigme Structuré

### 2.1 Définition
Corollaire du théorème de Böhm-Jacopini (1966), la programmation structurée stipule que tout algorithme peut s'exprimer uniquement à l'aide de trois structures de contrôle élémentaires : **la séquence**, **la sélection** (conditions `if / else`) et **l'itération** (boucles `while / for`), sans recours aux branchements inconditionnels (`goto`). Elle repose également sur la décomposition modulaire en fonctions et sous-routines.

### 2.2 Exemple réel dans BANK CONNECT
La chaîne de vérifications strictes des conditions d'éligibilité d'un virement bancaire avant toute mutation en base de données.

### 2.3 Chemin du fichier
`src/controllers/clientController.js` (méthode `makeTransfer`)

### 2.4 Extrait de code
```javascript
// 1. Sélection conditionnelle hiérarchisée
if (isNaN(transferAmount) || transferAmount <= 0) {
  conn.release();
  return res.status(400).json({ success: false, message: 'Montant invalide.' });
}

if (!destinationAccountNumber || !destinationAccountNumber.trim()) {
  conn.release();
  return res.status(400).json({ success: false, message: 'Compte destinataire requis.' });
}

// 2. Vérification des états du compte émetteur
if (!srcRows.length) {
  await conn.rollback();
  conn.release();
  return res.status(404).json({ success: false, message: 'Compte émetteur introuvable.' });
}

if (sourceAccount.status !== 'active') {
  await conn.rollback();
  conn.release();
  return res.status(400).json({ success: false, message: 'Votre compte est inactif.' });
}

if (parseFloat(sourceAccount.balance) < transferAmount) {
  await conn.rollback();
  conn.release();
  return res.status(400).json({ success: false, message: 'Solde insuffisant.' });
}
```

### 2.5 Justification théorique
Le flot de contrôle suit une arborescence décisionnelle déterministe (« Guard Clauses »). Chaque bloc conditionnel délimite un scope fermé, sans saut arbitraire. L'organisation en fonctions dédiées (`getDashboard`, `makeTransfer`) garantit une modularité descendante (top-down refinement).

### 2.6 Limites
- Si le nombre de règles de gestion bancaires augmente (plafonds journaliers, AML, conformité Banque d'Algérie), l'imbrication des structures conditionnelles devient volumineuse et difficile à refactoriser sans un moteur de règles.

---

## 3. Le Paradigme Fonctionnel

### 3.1 Définition
Le paradigme fonctionnel conçoit l'informatique comme l'évaluation de **fonctions mathématiques pures**, évitant la mutation d'état et privilégiant l'immutabilité, les fonctions de première classe (first-class citizens) et les fonctions d'ordre supérieur (`map`, `filter`, `reduce`).

### 3.2 Exemple réel dans BANK CONNECT
L'agrégation comptable du solde global d'un client et la projection des identifiants de comptes sans mutation des structures d'origine.

### 3.3 Chemin du fichier
`src/controllers/clientController.js`

### 3.4 Extrait de code
```javascript
// Projection pure (map)
const accountIds = accounts.map(a => a.id);

// Réduction pure (reduce) : calcul d'un total par accumulation sans effet de bord
const totalBalance = accounts.reduce((sum, a) => sum + parseFloat(a.balance || 0), 0);

// Transformation de collections sans mutation
const membersFormatted = members.map(m => ({
  ...m,
  is_current_user: m.user_id === clientId
}));
```

### 3.5 Justification théorique
Les méthodes `map` et `reduce` prennent en argument des expressions lambda pures. Elles ne modifient pas le tableau `accounts` original (principe d'immutabilité) mais produisent de nouvelles structures de données dérivées. Pour un même tableau `accounts`, l'expression `accounts.reduce(...)` retourne toujours strictement le même résultat (transparence référentielle).

### 3.6 Limites
- En JavaScript vanilla, l'immutabilité n'est pas forcée par le langage (un objet peut toujours être muté par accident, contrairement à Haskell ou Clojure).
- Sur de très volumineuses collections, la création systématique de copies en mémoire peut accroître le travail du Garbage Collector.

---

## 4. Le Paradigme Logique & Déduction sous Contraintes

### 4.1 Définition
Le paradigme logique exprime les programmes sous forme de **faits**, de **relations** et de **règles d'inférence déductives** (« Qu'est-ce qui est vrai ? » plutôt que « Comment exécuter ? »). Le système vérifie la consistance d'un ensemble de prédicats et résout les contraintes par unification.

### 4.2 Exemple réel dans BANK CONNECT
Dans une architecture full-stack JS/MySQL, la programmation logique s'exprime à deux niveaux :
1. **Moteur relationnel déclaratif MySQL :** Les contraintes d'intégrité référentielle (`FOREIGN KEY ... ON DELETE CASCADE`), d'unicité (`UNIQUE`), et d'invariants de domaine (`CHECK`, types `ENUM`).
2. **Moteur d'inférence de conformité (Prolog-like en JS) :** Le prédicat de résolution de clôture d'un partage de dépenses.

### 4.3 Chemin du fichier
`src/controllers/expenseController.js` et `src/config/schema.sql`

### 4.4 Extrait de code
```sql
-- Définition logique des invariants dans le schéma de la base
CONSTRAINT fk_expense_group FOREIGN KEY (expense_group_id) REFERENCES expense_groups(id) ON DELETE CASCADE,
CONSTRAINT chk_positive_amount CHECK (amount_due >= 0.00),
CONSTRAINT uq_member_group UNIQUE (expense_group_id, user_id)
```

```javascript
// Prédicat de clôture déductif :
// "Le partage est résolu (isSettled) SI ET SEULEMENT S'IL N'EXISTE AUCUN membre non soldé"
const [unpaid] = await connection.query(`
  SELECT COUNT(*) as count FROM expense_members 
  WHERE expense_group_id = ? AND payment_status != 'paid'
`, [expenseId]);

const isSettled = (unpaid[0].count === 0);
if (isSettled) {
  await connection.query(`UPDATE expense_groups SET status = 'completed' WHERE id = ?`, [expenseId]);
}
```

### 4.5 Justification théorique
Ce n'est pas une simple condition arithmétique : c'est un **système de validation d'invariants formels**. Si une opération viole le prédicat d'unicité (`uq_member_group`), le moteur relationnel rejette logiquement la proposition comme étant fausse (erreur d'intégrité). La déduction de l'état `completed` repose sur une preuve par l'absence de contre-exemple (`NOT EXISTS / COUNT = 0`).

### 4.6 Limites
- MySQL standard ne dispose pas d'un moteur d'unification symbolique complet comme SWI-Prolog. Les règles complexes doivent être partitionnées entre le SGBD et le contrôleur applicatif.

---

## 5. Le Paradigme Déclaratif

### 5.1 Définition
Le paradigme déclaratif décrit **ce que** le résultat doit être, en faisant abstraction de l'algorithme sous-jacent et des détails d'implémentation de la machine. Les langages déclaratifs par excellence sont **SQL** (pour les données), **HTML** (pour la structure documentaire) et **CSS** (pour la mise en forme).

### 5.2 Exemple réel dans BANK CONNECT
1. L'extraction multi-tables avec jointures et agrégats pour reconstituer la vue d'un partage et de son créateur.
2. Le layouting adaptatif avec CSS Grid et Flexbox sans calcul manuel de coordonnées graphiques.

### 5.3 Chemin du fichier
`src/controllers/expenseController.js` & `public/views/client-dashboard.html`

### 5.4 Extrait de code
```sql
-- Requête déclarative : on spécifie les relations voulues, le moteur optimise le plan d'exécution (EXPLAIN)
SELECT eg.*, 
       CONCAT(c.first_name, ' ', c.last_name) AS creator_name,
       em.amount_due AS my_amount_due,
       em.amount_paid AS my_amount_paid,
       em.payment_status AS my_payment_status
FROM expense_groups eg
JOIN clients c ON eg.creator_id = c.id
LEFT JOIN expense_members em ON em.expense_group_id = eg.id AND em.user_id = ?
WHERE eg.creator_id = ? OR em.id IS NOT NULL
ORDER BY eg.created_at DESC;
```

```css
/* Déclaration d'agencement visuel : aucun calcul de pixels par l'algorithme */
.action-grid {
  display: grid;
  grid-template-columns: 1fr 1.6fr;
  gap: 24px;
}
```

### 5.5 Justification théorique
En SQL, le développeur n'écrit aucune boucle `for` sur les disques ou dans la B-Tree : il déclare la projection, les critères de jointure et le filtrage. C'est l'optimiseur de requêtes du moteur MySQL (InnoDB) qui choisit les index et le plan d'exécution optimal. De même en CSS, l'état visuel est décrit de façon statique et le moteur de rendu du navigateur (Blink/V8) calcule les rendus rasterisés.

### 5.6 Limites
- L'optimiseur SQL est une « boîte noire » : sans index appropriés (`INDEX`), une requête déclarative mal conçue peut provoquer un scan complet de table (`Full Table Scan`) et dégrader la latence.

---

## 6. Le Paradigme Concurrent & Transactionnel (ACID)

### 6.1 Définition
La programmation concurrente gère l'exécution simultanée ou entrelacée de plusieurs flux de traitement accédant à des ressources critiques partagées (ex: un même compte bancaire ou une même table de solde). Elle vise à prévenir les interblocages (*deadlocks*) et les accès concurrents non synchronisés (*race conditions*).

### 6.2 Exemple réel dans BANK CONNECT
Le verrouillage pessimiste par ligne (`FOR UPDATE`) combiné à une transaction sérialisée (`START TRANSACTION ... COMMIT / ROLLBACK`) lors du paiement d'une part de dépense ou d'un virement interbancaire.

### 6.3 Chemin du fichier
`src/controllers/expenseController.js` (méthode `payShare`)

### 6.4 Extrait de code
```javascript
const connection = await pool.getConnection();
try {
  // 1. Début de la zone critique atomique
  await connection.beginTransaction();

  // 2. Verrouillage pessimiste en lecture (Pessimistic Row-Level Locking)
  // Empêche toute autre requête concurrente de lire ou modifier ce compte jusqu'au COMMIT
  const [payerAccounts] = await connection.query(`
    SELECT * FROM accounts 
    WHERE client_id = ? AND status = 'active' 
    ORDER BY balance DESC LIMIT 1
    FOR UPDATE
  `, [clientId]);

  const payerAccount = payerAccounts[0];
  if (parseFloat(payerAccount.balance) < remaining) {
    await connection.rollback();
    connection.release();
    return res.status(400).json({ success: false, message: 'Solde insuffisant.' });
  }

  // 3. Mutation garantie sans double-dépense
  await connection.query('UPDATE accounts SET balance = balance - ? WHERE id = ?', [remaining, payerAccount.id]);

  // 4. Trace d'audit
  await connection.query(`
    INSERT INTO transactions (reference, source_account_id, destination_account_id, type, amount, description, status, created_by_user_id)
    VALUES (?, ?, NULL, 'payment', ?, ?, 'completed', ?)
  `, [reference, payerAccount.id, remaining, description, userId]);

  // 5. Validation atomique de la transaction
  await connection.commit();
} catch (error) {
  // Annulation intégrale en cas d'erreur réseau ou système (Rollback)
  await connection.rollback();
} finally {
  connection.release(); // Libération du verrou et retour de la connexion au pool
}
```

### 6.5 Justification théorique
Ce bloc est l'illustration parfaite de la maîtrise de la concurrence bancaire :
- **Atomicité :** Le débit et l'enregistrement de la transaction réussissent tous les deux, ou aucun des deux n'est appliqué (`ROLLBACK`).
- **Cohérence :** Le solde ne peut jamais passer en dessous du seuil autorisé grâce à la vérification préalable sous verrou.
- **Isolation :** Grâce à `FOR UPDATE`, deux requêtes simultanées de paiement sur le même compte seront sérialisées par le moteur InnoDB, éliminant tout risque de « double dépense » (*Race Condition*).
- **Durabilité :** Une fois le `COMMIT` acté, les écritures sont persistées dans les journaux de transaction du disque.

### 6.6 Limites
- Les verrous pessimistes prolongés peuvent réduire le débit transactionnel global (*throughput*) sous très haute charge. Il est impératif de maintenir les transactions les plus courtes possibles et de toujours libérer la connexion (`connection.release()`) dans un bloc `finally`.

---

## 7. Synthèse Comparatiste pour la Soutenance

| Paradigme | Rôle dans BANK CONNECT | Fichier Clé | Concept Informatique Majeur |
| :--- | :--- | :--- | :--- |
| **Impératif** | Algorithmes pas à pas & calculs arithmétiques | `expenseController.js` | Mutation d'état séquentielle |
| **Structuré** | Validation des flux & Guard Clauses | `clientController.js` | Arborescence conditionnelle & fonctions modulaires |
| **Fonctionnel** | Agrégation de données comptables sans effets de bord | `clientController.js` | Immutabilité, `map()`, `reduce()` |
| **Logique** | Déduction d'invariants et clôture automatique | `schema.sql` / `expenseController.js` | Contraintes relationnelles & inférence formelle |
| **Déclaratif** | Extraction relationnelle & rendu UI | `views/*.html` / `queries SQL` | Abstraction algorithmique (SQL, CSS Grid) |
| **Concurrent** | Sécurité des transferts et isolation ACID | `expenseController.js` | Transactions ACID, `FOR UPDATE`, exclusion mutuelle |

---
*Document rédigé et certifié pour la soutenance de projet universitaire BANK CONNECT.*
