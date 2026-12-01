document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  const alertBox = document.getElementById('alertBox');
  const submitBtn = document.getElementById('submitBtn');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');

  // Dictionnaires de messages selon la langue sélectionnée
  const authMessages = {
    fr: {
      emptyFields: "Veuillez renseigner votre adresse e-mail et votre mot de passe.",
      connecting: "Connexion sécurisée en cours...",
      success: "Authentification réussie ! Redirection en cours...",
      failed: "Identifiants invalides ou compte suspendu.",
      networkError: "Impossible de joindre le serveur bancaire ITHMAR.",
      btnText: "Accéder à mon espace sécurisé"
    },
    en: {
      emptyFields: "Please enter your email and password.",
      connecting: "Secure sign-in in progress...",
      success: "Authentication successful! Redirecting...",
      failed: "Invalid credentials or suspended account.",
      networkError: "Unable to reach ITHMAR banking server.",
      btnText: "Sign in to secure portal"
    },
    ar: {
      emptyFields: "يرجى إدخال البريد الإلكتروني وكلمة المرور.",
      connecting: "جاري تسجيل الدخول الآمن...",
      success: "تم التحقق بنجاح! جاري التوجيه...",
      failed: "بيانات الدخول غير صحيحة أو الحساب معلق.",
      networkError: "تعذر الاتصال بخادم إثمار المصرفي.",
      btnText: "الدخول إلى الفضاء الآمن"
    }
  };

  function getMsg(key) {
    const lang = localStorage.getItem('ithmar_lang') || 'fr';
    return authMessages[lang][key] || authMessages['fr'][key];
  }

  function showAlert(msg, isSuccess = false) {
    alertBox.textContent = msg;
    alertBox.className = isSuccess ? 'alert-message alert-success' : 'alert-message alert-error';
    alertBox.style.display = 'block';
  }

  function hideAlert() {
    alertBox.style.display = 'none';
    alertBox.textContent = '';
  }

  // Soumission sécurisée
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      showAlert(getMsg('emptyFields'), false);
      return;
    }

    submitBtn.disabled = true;
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = `<span>${getMsg('connecting')}</span>`;

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        showAlert(data.message || getMsg('failed'), false);
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
        return;
      }

      showAlert(getMsg('success'), true);

      // Redirection instantanée selon le profil
      setTimeout(() => {
        if (data.user.role === 'admin') {
          window.location.href = '/views/admin-dashboard.html';
        } else if (data.user.role === 'employee') {
          window.location.href = '/views/employee-dashboard.html';
        } else {
          window.location.href = '/views/client-dashboard.html';
        }
      }, 600);

    } catch (err) {
      console.error('Erreur authentification :', err);
      showAlert(getMsg('networkError'), false);
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalText;
    }
  });

  // Remplissage rapide des comptes de test
  window.fillLogin = function(email) {
    emailInput.value = email;
    passwordInput.value = 'Password123!';
    hideAlert();
    emailInput.focus();
  };

  // Bascule afficher / masquer le mot de passe
  window.togglePasswordVisibility = function() {
    const isPassword = passwordInput.type === 'password';
    passwordInput.type = isPassword ? 'text' : 'password';
    const toggleIcon = document.getElementById('togglePasswordIcon');
    if (toggleIcon) {
      toggleIcon.textContent = isPassword ? '👁️' : '🔒';
    }
  };
});
