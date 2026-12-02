(function () {
  'use strict';

  // Редактор открыт всем: ссылка «Редактировать карту» видна всегда.
  function apply() {
    var links = document.querySelectorAll('.admin-nav-link');
    for (var i = 0; i < links.length; i += 1) {
      links[i].hidden = false;
    }
    document.documentElement.classList.add('is-admin');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply);
  } else {
    apply();
  }
})();
