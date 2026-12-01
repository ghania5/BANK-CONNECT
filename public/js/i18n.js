const translations = {
  fr: {
    brand_name: "ITHMAR",
    brand_ar: "إثمار",
    brand_subtitle: "Banque Numérique Sécurisée",
    admin_title: "ITHMAR — Espace Administrateur",
    welcome_title: "Tableau de bord de supervision",
    welcome_subtitle: "Indicateurs en direct de MySQL et gestion des accès.",
    clients_stat: "Clients enregistrés",
    employees_stat: "Conseillers / Employés",
    accounts_stat: "Comptes bancaires",
    tx_stat: "Transactions totales",
    deposits_stat: "Volume total des dépôts",
    users_management: "Gestion des utilisateurs et statuts",
    col_id: "ID",
    col_name: "Nom & Prénom",
    col_email: "Email",
    col_role: "Rôle",
    col_status: "Statut",
    col_actions: "Actions",
    status_active: "Actif",
    status_suspended: "Suspendu",
    btn_suspend: "Suspendre",
    btn_activate: "Activer",
    btn_logout: "Déconnexion",
    your_account: "(Votre compte)",
    currency: "DA",
    loading: "Chargement...",
    confirm_toggle: "Confirmez-vous le changement de statut ?",
    login_title: "Connexion — ITHMAR",
    login_header: "Connexion sécurisée",
    login_email: "Adresse e-mail",
    login_password: "Mot de passe",
    login_btn: "Se connecter",
    demo_accounts: "Comptes de test (clic rapide) :",
    admin: "Admin",
    employee: "Employé",
    client: "Client"
  },
  en: {
    brand_name: "ITHMAR",
    brand_ar: "إثمار",
    brand_subtitle: "Secure Digital Banking",
    admin_title: "ITHMAR — Administrator Portal",
    welcome_title: "Supervision Dashboard",
    welcome_subtitle: "Real-time indicators from MySQL and access control.",
    clients_stat: "Registered Clients",
    employees_stat: "Advisors / Employees",
    accounts_stat: "Bank Accounts",
    tx_stat: "Total Transactions",
    deposits_stat: "Total Deposits Volume",
    users_management: "Users & Status Management",
    col_id: "ID",
    col_name: "Full Name",
    col_email: "Email",
    col_role: "Role",
    col_status: "Status",
    col_actions: "Actions",
    status_active: "Active",
    status_suspended: "Suspended",
    btn_suspend: "Suspend",
    btn_activate: "Activate",
    btn_logout: "Log Out",
    your_account: "(Your account)",
    currency: "DZD",
    loading: "Loading...",
    confirm_toggle: "Do you confirm changing this user status?",
    login_title: "Sign In — ITHMAR",
    login_header: "Secure Login",
    login_email: "Email address",
    login_password: "Password",
    login_btn: "Sign In",
    demo_accounts: "Test accounts (quick click):",
    admin: "Admin",
    employee: "Employee",
    client: "Client"
  },
  ar: {
    brand_name: "إثمار",
    brand_ar: "ITHMAR",
    brand_subtitle: "بنك رقمي آمن",
    admin_title: "إثمار — فضاء الإدارة",
    welcome_title: "لوحة التحكم والمراقبة",
    welcome_subtitle: "مؤشرات مباشرة من MySQL وإدارة الحسابات والصلاحيات.",
    clients_stat: "العملاء المسجلون",
    employees_stat: "المستشارون / الموظفون",
    accounts_stat: "الحسابات البنكية",
    tx_stat: "إجمالي العمليات",
    deposits_stat: "إجمالي حجم الودائع",
    users_management: "إدارة المستخدمين والحسابات",
    col_id: "المعرف",
    col_name: "الاسم واللقب",
    col_email: "البريد الإلكتروني",
    col_role: "الدور",
    col_status: "الحالة",
    col_actions: "الإجراءات",
    status_active: "نشط",
    status_suspended: "معلق",
    btn_suspend: "تعليق",
    btn_activate: "تنشيط",
    btn_logout: "تسجيل الخروج",
    your_account: "(حسابك)",
    currency: "د.ج",
    loading: "جاري التحميل...",
    confirm_toggle: "هل تؤكد تغيير حالة هذا المستخدم؟",
    login_title: "تسجيل الدخول — إثمار",
    login_header: "تسجيل دخول آمن",
    login_email: "البريد الإلكتروني",
    login_password: "كلمة المرور",
    login_btn: "دخول",
    demo_accounts: "حسابات تجريبية (نقرة سريعة):",
    admin: "مسؤول",
    employee: "موظف",
    client: "عميل"
  }
};

function getLanguage() {
  return localStorage.getItem('ithmar_lang') || 'fr';
}

function setLanguage(lang) {
  localStorage.setItem('ithmar_lang', lang);
  applyLanguage(lang);
  if (typeof onLanguageChanged === 'function') {
    onLanguageChanged(lang);
  }
}

function t(key) {
  const lang = getLanguage();
  return (translations[lang] && translations[lang][key]) || (translations['fr'][key]) || key;
}

function applyLanguage(lang) {
  const current = lang || getLanguage();
  const isRtl = current === 'ar';
  document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
  document.documentElement.lang = current;

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (translations[current] && translations[current][key]) {
      el.textContent = translations[current][key];
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (translations[current] && translations[current][key]) {
      el.placeholder = translations[current][key];
    }
  });

  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-lang') === current);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  applyLanguage();
});
