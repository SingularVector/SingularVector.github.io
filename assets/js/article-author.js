(function () {
  'use strict';

  var author = document.currentScript.previousElementSibling;
  if (!author || !author.classList.contains('article-author')) return;
  var toggle = author.querySelector('.article-author__toggle');
  var desktop = window.matchMedia('(min-width: 1024px)');

  function resetAuthorPanel() {
    author.classList.remove('is-expanded');
    toggle.hidden = desktop.matches;
    toggle.setAttribute('aria-expanded', 'false');
  }

  toggle.addEventListener('click', function () {
    toggle.setAttribute('aria-expanded', String(author.classList.toggle('is-expanded')));
  });
  if (desktop.addEventListener) desktop.addEventListener('change', resetAuthorPanel);
  else desktop.addListener(resetAuthorPanel);

  // Set the compact layout before the parser reaches the article.
  author.classList.add('is-enhanced');
  resetAuthorPanel();
})();
