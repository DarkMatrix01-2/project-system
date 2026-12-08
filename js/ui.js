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
  // Settings > Appearance > Sidebar: "remember" (default) keeps the last state, or force open/collapsed.
  let sidebarPref = "remember"; try { sidebarPref = localStorage.getItem("stackzen.sidebar") || "remember"; } catch (e) {}
  setMenu(sidebarPref === "open" ? true : sidebarPref === "collapsed" ? false : saved === "1");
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
<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
    // The session lives in sessionStorage (per-tab), so logging out only touches this tab: drop the
    // session and forget this account from the switcher (other saved accounts stay available).
    try {
      const current = JSON.parse(sessionStorage.getItem("stackzen_session"));
      if (current && current.email && typeof forgetTabAccount === "function") forgetTabAccount(current.email);
      sessionStorage.removeItem("stackzen_session");
    } catch (e) {}
<<<<<<< HEAD
=======
=======
    // The session now lives in sessionStorage (per-tab), so clearing this tab's
    // sessionStorage is all logout needs to do -- other tabs' sessions are untouched.
    try { sessionStorage.clear(); } catch (e) {}
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
    closeDialog(() => { window.location.href = LOGIN_PAGE; }); // back to the login form
  });

  // --- Switch to another account: pick from the accounts already used in THIS tab ---
  const SWITCH_AVATAR_COLORS = ["#3F48CC", "#22C55E", "#FACC15", "#38BDF8", "#EF4444", "#A855F7"];
  function switchColorFor(email) {
    let h = 0;
    for (let i = 0; i < email.length; i++) h = (h * 31 + email.charCodeAt(i)) >>> 0;
    return SWITCH_AVATAR_COLORS[h % SWITCH_AVATAR_COLORS.length];
  }

  // anyone who was already logged in before this feature existed still shows up in the list
  if (typeof rememberTabAccount === "function" && typeof getSession === "function") {
    const active = getSession();
    if (active && active.email) rememberTabAccount(active.email);
  }

  const switchLink = document.querySelector('[data-page="add-account"]');
  if (switchLink && typeof getTabAccounts === "function") {
    const sw = document.createElement("dialog");
    sw.className = "modal switch-modal";
    sw.setAttribute("aria-labelledby", "switch-title");
    sw.innerHTML =
      '<h2 id="switch-title">Switch account</h2>' +
      '<p class="switch-sub" id="switch-sub"></p>' +
      '<ul class="acct-list" id="acct-list"></ul>' +
      '<div class="modal-actions">' +
        '<button type="button" class="dlg-btn" id="acct-add">Add another account</button>' +
        '<button type="button" class="dlg-btn primary" id="acct-close">Close</button>' +
      '</div>';
    document.body.append(sw);

    function closeSwitch(done) {
      const finish = () => { sw.classList.remove("closing"); sw.close(); if (done) done(); };
      if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce") return finish();
      sw.classList.add("closing");
      sw.addEventListener("animationend", finish, { once: true });
    }

    function renderSwitcher() {
      const users = getRegisteredUsers();
      const active = getSession();
      const emails = getTabAccounts().filter((e) => users.some((u) => u.email === e)); // skip deleted accounts
      const list = sw.querySelector("#acct-list");
      list.replaceChildren();

      emails.forEach((email) => {
        const user = users.find((u) => u.email === email);
        const isCurrent = !!active && active.email === email;

        const li = document.createElement("li");
        li.className = "acct-item";
        const pick = document.createElement(isCurrent ? "div" : "button");
        pick.className = isCurrent ? "acct-current" : "acct-pick";
        if (!isCurrent) pick.type = "button";

        const avatar = document.createElement("span");
        avatar.className = "acct-avatar";
        avatar.style.background = switchColorFor(email);
        avatar.textContent = user.username.charAt(0).toUpperCase();
        const text = document.createElement("span");
        text.className = "acct-text";
        const name = document.createElement("span");
        name.className = "acct-name";
        name.textContent = user.username;
        const mail = document.createElement("span");
        mail.className = "acct-email";
        mail.textContent = email;
        text.append(name, mail);
        pick.append(avatar, text);
        li.append(pick);

        if (isCurrent) {
          const badge = document.createElement("span");
          badge.className = "acct-badge";
          badge.textContent = "Current";
          pick.append(badge);
        } else {
          pick.addEventListener("click", () => {
            try { sessionStorage.setItem("stackzen_session", JSON.stringify({ username: user.username, email: user.email })); } catch (e) {}
            window.location.reload(); // same page, now as that account
          });
          const forget = document.createElement("button");
          forget.type = "button";
          forget.className = "acct-forget";
          forget.setAttribute("aria-label", `Remove ${user.username} from this list`);
          forget.innerHTML = '<span class="material-icons-round">close</span>';
          forget.addEventListener("click", () => { forgetTabAccount(email); renderSwitcher(); });
          li.append(forget);
        }
        list.append(li);
      });

      const others = emails.filter((e) => !active || e !== active.email).length;
      sw.querySelector("#switch-sub").textContent = others
        ? "Pick an account you've already used in this tab."
        : "No other accounts saved in this tab yet. Accounts you log into here will appear for quick switching.";
    }

    switchLink.addEventListener("click", (e) => {
      e.preventDefault(); // the plain link still works if scripts are off
      setProfile(false);
      renderSwitcher();
      sw.showModal();
    });
    sw.addEventListener("cancel", (e) => { e.preventDefault(); closeSwitch(); });
    sw.addEventListener("click", (e) => { if (e.target === sw) closeSwitch(); }); // backdrop
    sw.querySelector("#acct-close").addEventListener("click", () => closeSwitch());
    sw.querySelector("#acct-add").addEventListener("click", () => { window.location.href = switchLink.getAttribute("href"); });
  }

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