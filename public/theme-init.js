try {
  if (localStorage.getItem("theme") === "dark") {
    document.documentElement.classList.add("dark");
  }
} catch {
  // Ignore storage access errors in restricted browsing contexts.
}
