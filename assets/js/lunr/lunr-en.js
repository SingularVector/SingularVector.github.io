---
layout: none
---

var idx = lunr(function () {
  this.field('title', { boost: 8 })
  this.field('excerpt')
  this.field('categories', { boost: 2 })
  this.field('tags', { boost: 2 })
  this.ref('id')

  for (var item in store) {
    this.add({
      title: store[item].title,
      excerpt: store[item].excerpt,
      categories: store[item].categories,
      tags: store[item].tags,
      id: item
    })
  }
});

function searchArchive(query) {
  var terms = idx.pipeline.run(lunr.tokenizer(query)).map(function (token) {
    return token.toString();
  });
  terms = terms.filter(function (term, index) {
    return terms.indexOf(term) === index;
  });
  if (!terms.length) return [];

  function findMatches(requireAll, prefix) {
    return idx.query(function (q) {
      terms.forEach(function (term, index) {
        q.term(term, {
          usePipeline: false,
          presence: requireAll ? lunr.Query.presence.REQUIRED : lunr.Query.presence.OPTIONAL,
          wildcard: prefix && index === terms.length - 1
            ? lunr.Query.wildcard.TRAILING
            : lunr.Query.wildcard.NONE
        });
      });
    });
  }

  // Prefer complete matches, then try the final word as a prefix while typing.
  var results = findMatches(true, false);
  if (!results.length && terms[terms.length - 1].length >= 2) {
    results = findMatches(true, true);
  }

  // Fall back to overlapping terms without returning pages that share only one word.
  if (!results.length && terms.length > 2) {
    results = findMatches(false, false).filter(function (result) {
      return Object.keys(result.matchData.metadata).length >= terms.length - 1;
    });
  }
  var phrase = query.trim().toLowerCase();
  var exactIndex = results.findIndex(function (result) {
    return store[result.ref].title.toLowerCase() === phrase;
  });
  if (exactIndex > 0) results.unshift(results.splice(exactIndex, 1)[0]);
  return results;
}

// Keep the existing index and ranking; render the archive as accessible text-first rows.
$(document).ready(function() {
  $('input#search').on('input', function () {
    var results = document.getElementById('results');
    var status = document.getElementById('search-status');
    if (!results) return;
    var query = $(this).val().trim();
    results.textContent = '';
    if (status) status.textContent = '';
    if (!query) return;

    var matches = searchArchive(query);
    var message = matches.length === 0
      ? 'No results. Try a different command, topic or error message.'
      : matches.length + (matches.length === 1 ? ' result' : ' results');
    if (status) {
      status.textContent = message;
    } else {
      var count = document.createElement('p');
      count.className = 'results__found';
      count.textContent = message;
      results.appendChild(count);
    }

    var fragment = document.createDocumentFragment();
    matches.forEach(function (match) {
      var entry = store[match.ref];
      var row = document.createElement('article');
      row.className = 'search-result';

      var categories = Array.isArray(entry.categories) ? entry.categories : [];
      if (categories.length) {
        var category = document.createElement('p');
        category.className = 'search-result__category';
        category.textContent = categories[0].replace(/_/g, ' ');
        row.appendChild(category);
      }

      var heading = document.createElement('h2');
      var link = document.createElement('a');
      link.href = entry.url;
      link.rel = 'permalink';
      link.textContent = entry.title;
      heading.appendChild(link);
      row.appendChild(heading);

      var words = (entry.excerpt || '').trim().split(/\s+/);
      if (words[0]) {
        var excerpt = document.createElement('p');
        excerpt.className = 'search-result__excerpt';
        excerpt.textContent = words.slice(0, 20).join(' ') + (words.length > 20 ? '…' : '');
        row.appendChild(excerpt);
      }
      fragment.appendChild(row);
    });
    results.appendChild(fragment);
  });
});
