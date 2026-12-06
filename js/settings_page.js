/* Settings page. Appearance is per-device (theme.js / ui.js read it); notifications are per-account
   (getSettings in storage.js). Wrapped in an IIFE so its names can't clash with other scripts' globals. */
(function () {
  const $ = (id) => document.getElementById(id);

  // Storage keys owned by other pages (same values as rooms.js / tasks.js / storage.js).
  const ROOMS = "sz_rooms", CHAT = "sz_chat", ASSIGN = "sz_assignments";
  const FRIENDS = "sz_friends", LISTS = "sz_lists", TASKS = "sz_tasks";
  const SIDEBAR_KEY = "stackzen.sidebar";

  const session = getSession();
  const me = session ? { email: session.email, name: session.username } : null;

  /* ---------- small helpers ---------- */
  let toastTimer = null;
  function toast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
  }

  function closeDialog(dlg, done) {
    if (!dlg.open) return;
    const finish = () => { dlg.classList.remove("closing"); dlg.close(); if (done) done(); };
    if (motionIsReduced()) return finish();
    dlg.classList.add("closing");
    dlg.addEventListener("animationend", finish, { once: true });
  }

  function escapeRegExp(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  const AVATAR_COLORS = ["#3F48CC", "#22C55E", "#FACC15", "#38BDF8", "#EF4444", "#A855F7"]; // same as rooms/account pages
  function colorFor(key) {
    let h = 0;
    for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return AVATAR_COLORS[h % AVATAR_COLORS.length];
  }

  async function hash(text) { // same scheme as login.js, so the stored hash stays comparable
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    return text; // fallback for non-secure contexts (demo only)
  }

  function setSwitch(btn, on) { btn.setAttribute("aria-checked", String(on)); }
  function isOn(btn) { return btn.getAttribute("aria-checked") === "true"; }

  /* A group of radio-style pills. onPick(value, button) runs on click; returns { set(value) }. */
  function wireSeg(root, current, onPick) {
    const buttons = Array.from(root.querySelectorAll("[data-value]"));
    function set(value) {
      buttons.forEach((b) => {
        const on = b.dataset.value === value;
        b.classList.toggle("active", on);
        b.setAttribute("aria-checked", String(on));
      });
    }
    buttons.forEach((b) => b.addEventListener("click", () => { set(b.dataset.value); onPick(b.dataset.value, b); }));
    set(current);
    return { set };
  }

  /* ---------- tabs ---------- */
  const tabBtns = Array.from(document.querySelectorAll("[data-tab]"));
  function showTab(name) {
    tabBtns.forEach((btn) => {
      const on = btn.dataset.tab === name;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", String(on));
      const panel = $(btn.getAttribute("aria-controls"));
      panel.hidden = !on;
      panel.classList.toggle("active", on);
    });
  }
  tabBtns.forEach((btn) => btn.addEventListener("click", () => {
    showTab(btn.dataset.tab);
    history.replaceState(null, "", `#${btn.dataset.tab}`);
  }));

  /* ---------- Appearance (per device) ---------- */
  const themeSeg = wireSeg($("theme-seg"), getThemeMode(), (value, btn) => setThemeMode(value, btn));
  // The round button in the top bar also changes the theme; keep these pills honest.
  document.addEventListener("stackzen:themechange", () => themeSeg.set(getThemeMode()));

  const swatchBox = $("accent-swatches");
  function paintSwatches() {
    const current = getAccent().toLowerCase();
    swatchBox.querySelectorAll(".swatch").forEach((s) =>
      s.setAttribute("aria-checked", String(s.dataset.hex.toLowerCase() === current)));
  }
  ACCENT_CHOICES.forEach(({ name, hex }) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "swatch";
    b.dataset.hex = hex;
    b.style.setProperty("--swatch", hex);
    b.setAttribute("role", "radio");
    b.setAttribute("aria-label", name);
    b.title = name;
    b.innerHTML = '<span class="material-icons-round">check</span>';
    b.addEventListener("click", () => { setAccent(hex); paintSwatches(); });
    swatchBox.append(b);
  });
  paintSwatches();

  function currentSidebarPref() {
    let v = "remember";
    try { v = localStorage.getItem(SIDEBAR_KEY) || "remember"; } catch (e) {}
    return ["open", "collapsed", "remember"].includes(v) ? v : "remember";
  }
  const sidebarSeg = wireSeg($("sidebar-seg"), currentSidebarPref(), (value) => {
    try { localStorage.setItem(SIDEBAR_KEY, value); } catch (e) {}
    toast("Saved");
  });

  const motionSwitch = $("motion-switch");
  setSwitch(motionSwitch, getMotion() === "reduce");
  motionSwitch.addEventListener("click", () => {
    const on = !isOn(motionSwitch);
    setSwitch(motionSwitch, on);
    setMotion(on ? "reduce" : "full");
  });

  /* ---------- logged-out state for the per-account tabs ---------- */
  function lockedState(panelId, text) {
    const panel = $(panelId);
    const box = document.createElement("div");
    box.className = "requests-empty-state";
    const icon = document.createElement("span");
    icon.className = "material-icons-round";
    icon.textContent = "lock";
    const p = document.createElement("p");
    p.textContent = text;
    box.append(icon, p);
    panel.replaceChildren(box);
  }
  if (!me) {
    lockedState("tab-notifications", "Log in to manage your notifications.");
    lockedState("tab-profile", "Log in to edit your profile.");
    lockedState("tab-security", "Log in to manage your account security.");
    lockedState("tab-data", "Log in to manage your data.");
  } else {
    initNotifications();
    initAccount();
    initData();
  }

  /* ---------- Notifications (per account) ---------- */
  function initNotifications() {
    const settings = getSettings();
    const deadlineSelect = $("deadline-days");
    const deadlineRow = $("deadline-row");

    function syncDeadlineRow() {
      const on = settings.notif.deadlines;
      deadlineSelect.disabled = !on;
      deadlineRow.classList.toggle("is-off", !on);
    }

    document.querySelectorAll("[data-notif]").forEach((btn) => {
      setSwitch(btn, settings.notif[btn.dataset.notif]);
      btn.addEventListener("click", () => {
        const on = !isOn(btn);
        setSwitch(btn, on);
        settings.notif[btn.dataset.notif] = on;
        saveSettings(settings);
        syncDeadlineRow();
        toast("Saved");
      });
    });

    deadlineSelect.value = String(settings.deadlineDays);
    if (deadlineSelect.value !== String(settings.deadlineDays)) deadlineSelect.value = "2";
    deadlineSelect.addEventListener("change", () => {
      settings.deadlineDays = Number(deadlineSelect.value);
      saveSettings(settings);
      toast("Saved");
    });
    syncDeadlineRow();
  }

  /* ---------- Account ---------- */
  function initAccount() {
    function paintSummary() {
      const s = getSession();
      $("account-avatar").textContent = s.username.slice(0, 1).toUpperCase();
      $("account-avatar").style.background = colorFor(s.email);
      $("account-name").textContent = s.username;
      $("account-email").textContent = s.email;
    }
    paintSummary();

    /* -- profile record helpers: bio / banner live on the user record so other people can see them -- */
    function myRecord() { return getRegisteredUsers().find((u) => u.email === me.email) || {}; }
    function updateMyRecord(patch) {
      const users = getRegisteredUsers();
      const mine = users.find((u) => u.email === me.email);
      if (!mine) return;
      Object.assign(mine, patch);
      saveData(USERS_KEY, users);
    }

    /* -- banner colour -- */
    const BANNER_CHOICES = ["#3F48CC", "#0F766E", "#7C3AED", "#E11D48", "#C2410C", "#15803D", "#0369A1", "#A21CAF"];
    const bannerBox = $("banner-swatches");
    const bannerPreview = $("banner-preview");
    const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || "");
    const currentBanner = () => (isHex(myRecord().banner) ? myRecord().banner : colorFor(me.email));

    function paintBanner() {
      const current = currentBanner().toLowerCase();
      bannerPreview.style.setProperty("--banner", current);
      let matched = false;
      bannerBox.querySelectorAll(".swatch[data-hex]").forEach((sw) => {
        const on = sw.dataset.hex.toLowerCase() === current;
        sw.setAttribute("aria-checked", String(on));
        if (on) matched = true;
      });
      customSwatch.setAttribute("aria-checked", String(!matched));
      customInput.value = current;
    }
    function chooseBanner(hex) { updateMyRecord({ banner: hex }); paintBanner(); }

    BANNER_CHOICES.forEach((hex) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "swatch";
      b.dataset.hex = hex;
      b.style.setProperty("--swatch", hex);
      b.setAttribute("role", "radio");
      b.setAttribute("aria-label", hex);
      b.innerHTML = '<span class="material-icons-round">check</span>';
      b.addEventListener("click", () => chooseBanner(hex));
      bannerBox.append(b);
    });
    // any colour you like
    const customSwatch = document.createElement("label");
    customSwatch.className = "swatch swatch-custom";
    customSwatch.title = "Custom colour";
    customSwatch.setAttribute("role", "radio");
    const customInput = document.createElement("input");
    customInput.type = "color";
    customInput.setAttribute("aria-label", "Custom banner colour");
    customInput.addEventListener("input", () => chooseBanner(customInput.value));
    customSwatch.innerHTML = '<span class="material-icons-round">colorize</span>';
    customSwatch.append(customInput);
    bannerBox.append(customSwatch);
    paintBanner();

    /* -- About Me -- */
    const bioDialog = $("bio-dialog");
    const bioInput = $("bio-input");
    const bioCount = $("bio-count");
    const BIO_HINT = "Tell people a little about yourself.";
    function paintBio() {
      const bio = (myRecord().bio || "").trim();
      $("bio-preview").textContent = bio ? (bio.length > 90 ? bio.slice(0, 90) + "\u2026" : bio) : BIO_HINT;
    }
    paintBio();
    bioInput.addEventListener("input", () => { bioCount.textContent = String(bioInput.value.length); });
    $("bio-open").addEventListener("click", () => {
      bioInput.value = myRecord().bio || "";
      bioCount.textContent = String(bioInput.value.length);
      bioDialog.showModal();
      bioInput.focus();
    });
    $("bio-cancel").addEventListener("click", () => closeDialog(bioDialog));
    bioDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeDialog(bioDialog); });
    $("bio-form").addEventListener("submit", (e) => {
      e.preventDefault();
      updateMyRecord({ bio: bioInput.value.trim().slice(0, 300) });
      paintBio();
      closeDialog(bioDialog, () => toast("About Me saved"));
    });

    /* -- username -- */
    const nameDialog = $("username-dialog");
    const nameInput = $("username-input");
    const nameError = $("username-error");

    $("username-open").addEventListener("click", () => {
      nameInput.value = getSession().username;
      nameError.textContent = "";
      nameDialog.showModal();
      nameInput.select();
    });
    $("username-cancel").addEventListener("click", () => closeDialog(nameDialog));
    nameDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeDialog(nameDialog); });

    $("username-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const newName = nameInput.value.trim();
      const oldName = getSession().username;
      if (newName.length < 3 || newName.length > 14) { nameError.textContent = "Username must be 3 to 14 characters long."; return; }
      if (newName === oldName) { closeDialog(nameDialog); return; }
      const taken = getRegisteredUsers().some((u) => u.email !== me.email && u.username.toLowerCase() === newName.toLowerCase());
      if (taken) { nameError.textContent = "That username is already taken."; return; }
      renameAccount(oldName, newName);
      closeDialog(nameDialog, () => toast("Username updated"));
    });

    /* Your name is copied into a lot of shared records, so a rename has to follow it everywhere. */
    function renameAccount(oldName, newName) {
      const users = getRegisteredUsers();
      const mine = users.find((u) => u.email === me.email);
      if (mine) mine.username = newName;
      saveData(USERS_KEY, users);

      const s = getSession();
      s.username = newName;
      try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (err) {}

      // every account's friends list that contains me
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(`${FRIENDS}__`)) continue;
        const list = loadData(key, []);
        if (list.some((f) => f.email === me.email)) {
          saveData(key, list.map((f) => (f.email === me.email ? { ...f, username: newName } : f)));
        }
      }

      saveFriendRequests(getFriendRequests().map((r) => ({
        ...r,
        fromName: r.fromEmail === me.email ? newName : r.fromName,
        toName: r.toEmail === me.email ? newName : r.toName,
      })));

      saveData(ASSIGN, loadData(ASSIGN, []).map((a) => ({
        ...a,
        fromName: a.fromEmail === me.email ? newName : a.fromName,
        toName: a.toEmail === me.email ? newName : a.toName,
      })));

      // my messages, plus anyone's "@oldname" mentions of me (including assignment chips)
      const mention = new RegExp(`@${escapeRegExp(oldName)}(?![A-Za-z0-9_])`, "gi");
      const chat = loadData(CHAT, {});
      Object.keys(chat).forEach((roomId) => {
        chat[roomId] = (chat[roomId] || []).map((m) => ({
          ...m,
          fromName: m.fromEmail === me.email ? newName : m.fromName,
          text: m.text ? m.text.replace(mention, `@${newName}`) : m.text,
        }));
      });
      saveData(CHAT, chat);

      // top bar + profile menu on this page
      document.querySelectorAll("#username, #profile-name").forEach((el) => { el.textContent = newName; });
      paintSummary();
      document.dispatchEvent(new CustomEvent("stackzen:settingschange")); // bell re-reads the session
    }

    /* -- password -- */
    const pwDialog = $("password-dialog");
    const pwError = $("password-error");
    const pwFields = [$("pw-current"), $("pw-new"), $("pw-confirm")];

    $("password-open").addEventListener("click", () => {
      pwFields.forEach((f) => { f.value = ""; });
      pwError.textContent = "";
      pwDialog.showModal();
      pwFields[0].focus();
    });
    $("password-cancel").addEventListener("click", () => closeDialog(pwDialog));
    pwDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeDialog(pwDialog); });

    $("password-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const [current, next, confirm] = pwFields.map((f) => f.value);
      const users = getRegisteredUsers();
      const mine = users.find((u) => u.email === me.email);
      if (!mine || mine.passwordHash !== (await hash(current))) { pwError.textContent = "Your current password is incorrect."; return; }
      if (next.length < 8) { pwError.textContent = "New password must be at least 8 characters."; return; }
      if (next === current) { pwError.textContent = "Choose a password different from your current one."; return; }
      if (next !== confirm) { pwError.textContent = "The new passwords don't match."; return; }
      mine.passwordHash = await hash(next);
      saveData(USERS_KEY, users);
      closeDialog(pwDialog, () => toast("Password updated"));
    });

    /* -- delete account -- */
    const delDialog = $("delete-dialog");
    const delError = $("delete-error");
    const delName = $("delete-username");
    const delPass = $("delete-password");

    $("delete-account-open").addEventListener("click", () => {
      delName.value = ""; delPass.value = ""; delError.textContent = "";
      delDialog.showModal();
      delName.focus();
    });
    $("delete-cancel").addEventListener("click", () => closeDialog(delDialog));
    delDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeDialog(delDialog); });

    $("delete-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const users = getRegisteredUsers();
      const mine = users.find((u) => u.email === me.email);
      if (delName.value.trim() !== getSession().username) { delError.textContent = "Type your username exactly to confirm."; return; }
      if (!mine || mine.passwordHash !== (await hash(delPass.value))) { delError.textContent = "That password is incorrect."; return; }
      deleteAccount(users);
      closeDialog(delDialog, () => { window.location.href = "login.html"; });
    });

    /* Everything keyed to this account, plus every trace of it in shared records. */
    function deleteAccount(users) {
      saveData(USERS_KEY, users.filter((u) => u.email !== me.email));

      // all per-account data: tasks, lists, friends, settings, read notifications ...
      const suffix = `__${me.email}`;
      const owned = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.endsWith(suffix)) owned.push(key);
      }
      owned.forEach((key) => { try { localStorage.removeItem(key); } catch (err) {} });

      // out of everyone else's friends lists
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(`${FRIENDS}__`)) continue;
        const list = loadData(key, []);
        if (list.some((f) => f.email === me.email)) saveData(key, list.filter((f) => f.email !== me.email));
      }

      saveFriendRequests(getFriendRequests().filter((r) => r.fromEmail !== me.email && r.toEmail !== me.email));
      saveData(ASSIGN, loadData(ASSIGN, []).filter((a) => a.fromEmail !== me.email && a.toEmail !== me.email));

      // rooms: leave them all; a room nobody is left in goes away with its chat
      const chat = loadData(CHAT, {});
      Object.keys(chat).forEach((roomId) => { chat[roomId] = (chat[roomId] || []).filter((m) => m.fromEmail !== me.email); });
      const rooms = loadData(ROOMS, []).map((r) => ({ ...r, members: (r.members || []).filter((m) => m !== me.email) }));
      const emptyIds = new Set(rooms.filter((r) => !r.members.length).map((r) => r.id));
      emptyIds.forEach((id) => { delete chat[id]; });
      saveData(ROOMS, rooms.filter((r) => !emptyIds.has(r.id)));
      saveData(CHAT, chat);
      if (emptyIds.size) saveData(ASSIGN, loadData(ASSIGN, []).filter((a) => !emptyIds.has(a.roomId)));

      // sign this tab out of the deleted account, but keep any other accounts saved for switching
      forgetTabAccount(me.email);
      try { sessionStorage.removeItem(SESSION_KEY); } catch (err) {}
    }
  }

  /* ---------- Data ---------- */
  function initData() {
    $("export-btn").addEventListener("click", () => {
      const rooms = loadData(ROOMS, []).filter((r) => (r.members || []).includes(me.email));
      const roomIds = new Set(rooms.map((r) => r.id));
      const chat = loadData(CHAT, {});
      const myMessages = {};
      rooms.forEach((r) => {
        const mine = (chat[r.id] || []).filter((m) => m.fromEmail === me.email);
        if (mine.length) myMessages[r.name] = mine;
      });
      const assignments = loadData(ASSIGN, []).filter((a) => roomIds.has(a.roomId) && (a.toEmail === me.email || a.fromEmail === me.email));

      const data = {
        exportedAt: new Date().toISOString(),
        account: { username: getSession().username, email: me.email },
        profile: (() => { const r = getRegisteredUsers().find((u) => u.email === me.email) || {}; return { bio: r.bio || "", banner: r.banner || "", createdAt: r.createdAt || "", lastLogin: r.lastLogin || "" }; })(),
        settings: getSettings(),
        lists: loadUserData(LISTS, []),
        tasks: loadUserData(TASKS, []),
        friends: loadUserData(FRIENDS, []),
        rooms: rooms.map((r) => ({ name: r.name, visibility: r.visibility || "public", members: r.members })),
        assignments,
        myMessages,
      };

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `stackzen-${getSession().username}-${todayStamp()}.json`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("Export downloaded");
    });

    function todayStamp() { return new Date().toLocaleDateString("en-CA"); }

    $("clear-tasks-btn").addEventListener("click", () => {
      const lists = loadUserData(LISTS, []);
      const tasks = loadUserData(TASKS, []);
      if (!lists.length && !tasks.length) { toast("You have no tasks to clear"); return; }
      szConfirm("Clear all your tasks?", () => {
        saveUserData(LISTS, []);
        saveUserData(TASKS, []);
        toast("All tasks cleared");
      }, {
        yesLabel: "Yes, clear",
        detail: `This deletes ${lists.length} list${lists.length === 1 ? "" : "s"} and ${tasks.length} task${tasks.length === 1 ? "" : "s"}. It can't be undone.`,
      });
    });

    $("clear-messages-btn").addEventListener("click", () => {
      const chat = loadData(CHAT, {});
      const count = Object.values(chat).reduce((n, msgs) => n + (msgs || []).filter((m) => m.fromEmail === me.email).length, 0);
      if (!count) { toast("You haven't sent any messages"); return; }
      szConfirm("Delete all your messages?", () => {
        const fresh = loadData(CHAT, {});
        Object.keys(fresh).forEach((roomId) => { fresh[roomId] = (fresh[roomId] || []).filter((m) => m.fromEmail !== me.email); });
        saveData(CHAT, fresh);
        toast("Your messages were deleted");
      }, {
        yesLabel: "Yes, delete",
        detail: `${count} message${count === 1 ? "" : "s"} will disappear for everyone in every room. This can't be undone.`,
      });
    });

    $("reset-settings-btn").addEventListener("click", () => {
      szConfirm("Reset all settings?", () => {
        ["stackzen.theme", "stackzen.accent", "stackzen.motion", SIDEBAR_KEY].forEach((k) => writePref(k, null));
        setThemeMode("dark", $("reset-settings-btn"));
        applyAccent("");
        applyMotion("full");
        saveSettings({ ...DEFAULT_SETTINGS, notif: { ...DEFAULT_SETTINGS.notif } });
        location.reload();
      }, {
        yesLabel: "Yes, reset",
        detail: "Theme, accent, sidebar, animations and notification choices go back to their defaults. Your tasks, friends and messages are kept.",
      });
    });
  }

  /* ---------- open on a tab from the URL (#account etc.) ---------- */
  const fromHash = location.hash.slice(1) === "account" ? "profile" : location.hash.slice(1);
  if (tabBtns.some((b) => b.dataset.tab === fromHash)) showTab(fromHash);
})();