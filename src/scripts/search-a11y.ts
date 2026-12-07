/**
Pagefind's search box names each result link by its title alone (and describes
it with the excerpt) while showing both, which fails WCAG 2.5.3 (Label in Name).
An option takes its name from its content, so dropping the two references makes
the name equal what is shown, without announcing the excerpt twice.
*/
const wrapper = document.querySelector(".search-wrapper");

function nameResults() {
  for (const link of document.querySelectorAll<HTMLAnchorElement>(
    "a.pf-searchbox-result"
  )) {
    link.removeAttribute("aria-labelledby");
    link.removeAttribute("aria-describedby");
  }
}

if (wrapper) {
  new MutationObserver(nameResults).observe(wrapper, {
    childList: true,
    subtree: true,
  });
}
