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

$(document).ready(function() {
  $('input#search').on('input', function () {
    var resultdiv = $('#results');
    var query = $(this).val().trim();
    var result = searchArchive(query);
    resultdiv.empty();
    if (!query) return;
    resultdiv.prepend('<p class="results__found">'+result.length+' {{ site.data.ui-text[site.locale].results_found | default: "Result(s) found" }}</p>');
    for (var item in result) {
      var ref = result[item].ref;
      if(store[ref].teaser){
        var searchitem =
          '<div class="list__item">'+
            '<article class="archive__item" itemscope itemtype="https://schema.org/CreativeWork">'+
              '<h2 class="archive__item-title" itemprop="headline">'+
                '<a href="'+store[ref].url+'" rel="permalink">'+store[ref].title+'</a>'+
              '</h2>'+
              '<div class="archive__item-teaser">'+
                '<img src="'+store[ref].teaser+'" alt="">'+
              '</div>'+
              '<p class="archive__item-excerpt" itemprop="description">'+store[ref].excerpt.split(" ").splice(0,20).join(" ")+'...</p>'+
            '</article>'+
          '</div>';
      }
      else{
    	  var searchitem =
          '<div class="list__item">'+
            '<article class="archive__item" itemscope itemtype="https://schema.org/CreativeWork">'+
              '<h2 class="archive__item-title" itemprop="headline">'+
                '<a href="'+store[ref].url+'" rel="permalink">'+store[ref].title+'</a>'+
              '</h2>'+
              '<p class="archive__item-excerpt" itemprop="description">'+store[ref].excerpt.split(" ").splice(0,20).join(" ")+'...</p>'+
            '</article>'+
          '</div>';
      }
      resultdiv.append(searchitem);
    }
  });
});
