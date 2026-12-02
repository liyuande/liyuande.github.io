const masthead = document.querySelector(".masthead");
const navigation = masthead.querySelector(".site-nav");
const menuButton = navigation.querySelector(".menu-toggle");
const extraLinks = navigation.querySelector(".nav-extra");
const sectionLinks = Array.from(navigation.querySelectorAll("a:not(.home-link)"));
const sections = sectionLinks.map(link => document.querySelector(link.hash));
document.documentElement.classList.add("js");

function setMenuOpen(open) {
  navigation.dataset.open = String(open);
  menuButton.setAttribute("aria-expanded", String(open));
}

menuButton.addEventListener("click", () => setMenuOpen(navigation.dataset.open !== "true"));
extraLinks.addEventListener("click", event => {
  const link = event.target.closest("a");
  if (link && navigation.dataset.open === "true") {
    setMenuOpen(false);
    document.querySelector(link.hash).focus({ preventScroll: true });
  }
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && navigation.dataset.open === "true") {
    setMenuOpen(false);
    menuButton.focus();
  }
});
document.addEventListener("click", event => {
  if (!navigation.contains(event.target) || event.target.closest(".site-nav > a")) setMenuOpen(false);
});
navigation.addEventListener("focusout", event => {
  if (!navigation.contains(event.relatedTarget)) setMenuOpen(false);
});

function updateNavigation() {
  const readingLine = masthead.getBoundingClientRect().bottom + 24;
  let current = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top > readingLine) break;
    current = section;
  }

  // Short sections near the footer can share the same final scroll position.
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
    const target = document.getElementById(window.location.hash.slice(1));
    const targetSection = target?.closest("section");
    current = targetSection && targetSection.getBoundingClientRect().top >= readingLine - 40
      ? targetSection
      : sections[sections.length - 1];
  }
  for (const link of sectionLinks) {
    if (link.hash === "#" + current.id) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

function updateHeaderSize() {
  document.documentElement.style.setProperty("--masthead-height", masthead.offsetHeight + "px");
  updateNavigation();
}

new ResizeObserver(updateHeaderSize).observe(masthead);
window.addEventListener("scroll", updateNavigation, { passive: true });
window.addEventListener("hashchange", updateNavigation);
updateHeaderSize();
