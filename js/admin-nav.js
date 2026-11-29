(function () {
  'use strict';

  var AUTH_KEY = 'novgorod_map_admin_auth';

  function isAdmin() {
    try {
      var value = localStorage.getItem(AUTH_KEY);
      if (value !== '1' && sessionStorage.getItem(AUTH_KEY) === '1') {
        localStorage.setItem(AUTH_KEY, '1');
        value = '1';
      }
      return value === '1';
    } catch (error) {
      return false;
    }
  }

  function apply() {
    var admin = isAdmin();
    var links = document.querySelectorAll('.admin-nav-link');
    for (var i = 0; i < links.length; i += 1) {
      links[i].hidden = !admin;
    }
    document.documentElement.classList.toggle('is-admin', admin);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply);
  } else {
    apply();
  }

  window.addEventListener('storage', apply);
  window.addEventListener('pageshow', apply);
  window.addEventListener('focus', apply);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) apply();
  });
})();
