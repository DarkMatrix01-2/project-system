// Shared shell behaviour: sidebar, profile popup, logout dialog.
// Include on every page that uses the shell.
(() => {
  // Works whether the current page lives at the site root (index.html) or inside /pages/.
  const LOGIN_PAGE = location.pathname.includes("/pages/") ? "login.html" : "pages/login.html";
  const $ = (id) => document.getElementById(id);
  const body = document.body;

  // --- Sidebar: ONLY the hamburger opens/closes it (profile clicks never touch it) ---
  const menuBtn = $("menu-toggle");
  function setMenu(open) {
    body.classList.toggle("menu-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    try { localStorage.setItem("stackzen.menu", open ? "1" : "0"); } catch (e) {}
  }
  let saved = "0"; try { saved = localStorage.getItem("stackzen.menu") || "0"; } catch (e) {}
  setMenu(saved === "1");
  menuBtn.addEventListener("click", () => setMenu(!body.classList.contains("menu-open")));

  // --- Current tab stays highlighted ---
  document.querySelectorAll(".side-nav [data-page]").forEach((a) => {
    if (a.dataset.page === body.dataset.page) a.setAttribute("aria-current", "page");
  });

  // --- Profile popup ---
  const pBtn = $("profile-toggle"), pMenu = $("profile-menu");
  const isOpen = () => pMenu.classList.contains("open");
  function setProfile(open) { pMenu.classList.toggle("open", open); pBtn.setAttribute("aria-expanded", String(open)); }
  pBtn.addEventListener("click", (e) => { e.stopPropagation(); setProfile(!isOpen()); });
  document.addEventListener("click", (e) => { if (isOpen() && !pMenu.contains(e.target)) setProfile(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setProfile(false); });

  // --- Logout dialog ---
  const dlg = $("logout-dialog");
  $("logout-open").addEventListener("click", () => { setProfile(false); dlg.showModal(); });
  // play the close animation, then really close (no animation if the user prefers reduced motion)
  function closeDialog(done) {
    const finish = () => { dlg.classList.remove("closing"); dlg.close(); if (done) done(); };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
    dlg.classList.add("closing");
    dlg.addEventListener("animationend", finish, { once: true });
  }
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); closeDialog(); }); // Esc key
  $("logout-no").addEventListener("click", () => closeDialog());
  $("logout-yes").addEventListener("click", () => {
    // The session now lives in sessionStorage (per-tab), so clearing this tab's
    // sessionStorage is all logout needs to do -- other tabs' sessions are untouched.
    try { sessionStorage.clear(); } catch (e) {}
    closeDialog(() => { window.location.href = LOGIN_PAGE; }); // back to the login form
  });

  // --- Show the logged-in username in the top bar and profile menu ---
  (function hydrateSessionName() {
    let session = null;
    try { session = JSON.parse(sessionStorage.getItem("stackzen_session")); } catch (e) {}
    const username = session && session.username;
    if (!username) return; // no session yet: leave the placeholder text in the HTML
    const nameInTopbar = $("username");
    const nameInProfile = $("profile-name");
    if (nameInTopbar) nameInTopbar.textContent = username;
    if (nameInProfile) nameInProfile.textContent = username;
  })();

  // --- Badge on "Friend requests" in the profile menu: how many are waiting for ME ---
  function refreshFriendRequestBadge() {
    const badge = $("friend-request-badge");
    if (!badge) return; // page has no profile menu, or an older cached one
    const session = typeof getSession === "function" ? getSession() : null;
    if (!session) { badge.hidden = true; return; }
    const requests = typeof getFriendRequests === "function" ? getFriendRequests() : [];
    const pending = requests.filter((r) => r.toEmail === session.email && r.status === "pending");
    badge.hidden = pending.length === 0;
    if (pending.length) badge.textContent = String(pending.length);
  }
  refreshFriendRequestBadge();
  window.addEventListener("storage", (e) => {
    if (e.key === "sz_friend_requests") refreshFriendRequestBadge();
  });
})();