// Only the browser knows the current query and heading fragment.
function syncLanguageLinks() {
  for (const link of document.querySelectorAll("header a[hreflang]")) {
    // These URLs already point at the paired page. Skip Zensical's sitemap redirect.
    link.target = "_self";
    link.search = location.search;
    link.hash = location.hash;
  }
}

syncLanguageLinks();
window.addEventListener("hashchange", syncLanguageLinks);
