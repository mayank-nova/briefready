/* Runs before the page is drawn, so the wrong theme never flashes. */
(function () {
  var m; try { m = localStorage.getItem("br-mode"); } catch (e) {}
  if (m !== "light" && m !== "dark") m = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.mode = m;
})();
