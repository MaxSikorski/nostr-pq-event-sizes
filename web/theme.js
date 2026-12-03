(function () {
    var l = document.getElementById("logo-refresh");
    if (l) l.addEventListener("click", function (e) {
        e.preventDefault();
        try { sessionStorage.setItem("logo-refresh-top", "1") } catch (x) {}
        if (window.scrollY < 2) { location.reload(); return }
        window.scrollTo({ top: 0, behavior: "smooth" });
        var waited = 0, iv = setInterval(function () {
            waited += 50;
            if (window.scrollY < 2 || waited > 1500) { clearInterval(iv); location.reload() }
        }, 50);
    });
    try {
        if (sessionStorage.getItem("logo-refresh-top")) {
            sessionStorage.removeItem("logo-refresh-top");
            if ("scrollRestoration" in history) history.scrollRestoration = "manual";
            window.scrollTo(0, 0);
            setTimeout(function () { window.scrollTo(0, 0); history.scrollRestoration = "auto" }, 0);
        }
    } catch (x) {}
})();
const themeIcon = document.getElementById('theme-icon');
const sunPath = themeIcon.querySelector('path').getAttribute('d');
const moonPath = 'M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z';
const prefersDark = matchMedia('(prefers-color-scheme: dark)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let manualTheme = false;
try { manualTheme = !!localStorage.getItem('theme'); } catch {}
function applyTheme(dark, animate) {
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.querySelector('meta[name="theme-color"]').content = dark ? '#000000' : '#f5f5f7';
  themeIcon.querySelector('path').setAttribute('d', dark ? sunPath : moonPath);
  if (animate && !reducedMotion.matches) themeIcon.animate(
    [{ transform: "rotate(0deg) scale(0.8)" }, { transform: "rotate(360deg) scale(1)" }],
    { duration: 600, easing: "cubic-bezier(0.33, 1, 0.68, 1)" }
  );
}
applyTheme(document.documentElement.dataset.theme === 'dark', false);
document.getElementById('theme-toggle').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  manualTheme = true;
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {}
  applyTheme(dark, true);
});
prefersDark.addEventListener('change', event => {
  if (!manualTheme) applyTheme(event.matches, true);
});
