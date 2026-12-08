/* Notification bell, shared across every shell page.
   Everything here is derived on the fly from data other pages already own
   (chat, assignments, friend requests, this account's tasks) -- there's no
   separate "notifications" store to keep in sync, so a notification simply
   disappears once its underlying thing is resolved (task added, request
   accepted/declined, etc). The one exception is mentions, which have no
   natural resolution, so they're tracked as read/unread (per account).
   Needs storage.js. Everything is wrapped in one IIFE on purpose: this file
   loads alongside rooms.js / tasks_page.js / friend_requests.js, which each
   declare their own top-level helpers (like "$"), and a second top-level
   declaration of the same name is a SyntaxError that silently kills the
   whole script -- see the storage.js FRIEND_REQUESTS_KEY bug from earlier. */
(function () {
  const $ = (id) => document.getElementById(id);

  const notifWrap = $("notif-wrap");
  if (!notifWrap) return; // page doesn't have the shell's notification bell

  const notifToggle = $("notif-toggle");
  const notifDot = $("notif-dot");
  const notifPopover = $("notif-popover");
  const previewListEl = $("notif-list-preview");
  const markAllBtn = $("notif-mark-all");
  const showAllBtn = $("notif-show-all");

  const expandedDialog = $("notif-expanded");
  const expandedListEl = $("notif-list-full");
  const expandedMarkAllBtn = $("notif-expanded-mark-all");
  const expandedCloseBtn = $("notif-expanded-close");

  const CHAT_KEY = "sz_chat";
  const ROOMS_KEY = "sz_rooms";
  const ASSIGN_KEY = "sz_assignments";
  const TASKS_KEY = "sz_tasks";
  const READ_KEY = "sz_notifications_read";

  // This page might live at the site root (index.html) or inside /pages/.
  const inPages = location.pathname.includes("/pages/");
  const hrefFor = (name) => (inPages ? `${name}.html` : `pages/${name}.html`);

  function escapeRegExp(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  function timeAgo(iso) {
    if (!iso) return "";
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.round(diffMs / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    return `${days}d ago`;
  }

  function getReadIds() { return new Set(loadUserData(READ_KEY, [])); }
  function markRead(ids) {
    const set = getReadIds();
    ids.forEach((id) => set.add(id));
    saveUserData(READ_KEY, Array.from(set));
  }

  /* ---------- build the merged, derived notification list ---------- */
  function buildNotifications(me) {
    const list = [];
<<<<<<< HEAD
    const prefs = getSettings(); // Settings > Notifications
=======
<<<<<<< HEAD
    const prefs = getSettings(); // Settings > Notifications
=======
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe

    // Mentions: scan every room's chat for "@MyUsername".
    const chat = loadData(CHAT_KEY, {});
    const rooms = loadData(ROOMS_KEY, []);
    const roomName = (id) => { const r = rooms.find((rm) => rm.id === id); return r ? r.name : id; };
    const mentionPattern = new RegExp(`@${escapeRegExp(me.name)}\\b`, "i");
    Object.keys(chat).forEach((roomId) => {
      (chat[roomId] || []).forEach((msg) => {
        if (msg.fromEmail === me.email || !msg.text) return;
        if (mentionPattern.test(msg.text)) {
          list.push({
            id: `mention:${msg.id}`,
<<<<<<< HEAD
            type: "mentions",
=======
<<<<<<< HEAD
            type: "mentions",
=======
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
            icon: "alternate_email",
            text: `${msg.fromName} mentioned you in #${roomName(roomId)}`,
            time: msg.time,
            href: hrefFor("rooms"),
          });
        }
      });
    });

    // Task assignments waiting for a response.
    loadData(ASSIGN_KEY, [])
      .filter((a) => a.toEmail === me.email && a.status === "pending")
      .forEach((a) => {
        list.push({
          id: `assign:${a.id}`,
<<<<<<< HEAD
          type: "assignments",
=======
<<<<<<< HEAD
          type: "assignments",
=======
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
          icon: "task_alt",
          text: `${a.fromName} assigned you "${a.title}"${a.due ? ` -- due ${a.due}` : ""}`,
          time: a.createdAt || a.due || "",
          href: hrefFor("rooms"),
        });
      });

    // Friend requests waiting for a response.
    getFriendRequests()
      .filter((r) => r.toEmail === me.email && r.status === "pending")
      .forEach((r) => {
        list.push({
          id: `friendreq:${r.id}`,
<<<<<<< HEAD
          type: "friendRequests",
=======
<<<<<<< HEAD
          type: "friendRequests",
=======
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
          icon: "person_add",
          text: `${r.fromName} sent you a friend request`,
          time: r.createdAt || "",
          href: hrefFor("friend-requests") + "#received",
        });
      });

<<<<<<< HEAD
    // This account's own task deadlines: overdue, due today, or due within the chosen window.
=======
<<<<<<< HEAD
    // This account's own task deadlines: overdue, due today, or due within the chosen window.
=======
    // This account's own task deadlines: overdue, due today, or due within 2 days.
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    loadUserData(TASKS_KEY, []).forEach((t) => {
      if (!t.due || t.status === "done") return;
      const due = new Date(`${t.due}T00:00:00`);
      const diffDays = Math.round((due - today) / 86400000);
<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
      if (diffDays > prefs.deadlineDays) return;
      const label = diffDays < 0 ? `is overdue (was due ${t.due})` : diffDays === 0 ? "is due today" : `is due soon (${t.due})`;
      list.push({
        id: `deadline:${t.id}:${t.due}`,
        type: "deadlines",
<<<<<<< HEAD
=======
=======
      if (diffDays > 2) return;
      const label = diffDays < 0 ? `is overdue (was due ${t.due})` : diffDays === 0 ? "is due today" : `is due soon (${t.due})`;
      list.push({
        id: `deadline:${t.id}:${t.due}`,
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
        icon: diffDays < 0 ? "warning" : "schedule",
        text: `"${t.title}" ${label}`,
        time: t.due,
        href: hrefFor("tasks"),
      });
    });

<<<<<<< HEAD
    return list.filter((n) => prefs.notif[n.type] !== false);
=======
<<<<<<< HEAD
    return list.filter((n) => prefs.notif[n.type] !== false);
=======
    return list;
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
  }

  function sortedNotifications(me) {
    const readIds = getReadIds();
    const list = buildNotifications(me).map((n) => ({ ...n, read: readIds.has(n.id) }));
    list.sort((a, b) => {
      if (a.read !== b.read) return a.read ? 1 : -1; // unread first
      return new Date(b.time || 0) - new Date(a.time || 0); // then most recent
    });
    return list;
  }

  /* ---------- rendering ---------- */
  function emptyMessage(text) {
    const p = document.createElement("p");
    p.className = "notif-empty";
    p.textContent = text;
    return p;
  }

  function createNotifItem(n) {
    const item = document.createElement("a");
    item.href = n.href;
    item.className = "notif-item" + (n.read ? "" : " unread");

    const icon = document.createElement("span");
    icon.className = "material-icons-round notif-item-icon";
    icon.textContent = n.icon;

    const body = document.createElement("div");
    body.className = "notif-item-body";
    const text = document.createElement("p");
    text.textContent = n.text;
    const time = document.createElement("span");
    time.className = "notif-item-time";
    time.textContent = timeAgo(n.time);
    body.append(text, time);

    item.append(icon, body);
    item.addEventListener("click", () => markRead([n.id])); // default navigation still happens via href
    return item;
  }

  let currentList = [];

  function render() {
    const session = getSession();
    if (!session) { notifWrap.hidden = true; return; }
    notifWrap.hidden = false;
    const me = { email: session.email, name: session.username };
    currentList = sortedNotifications(me);
    const unreadCount = currentList.filter((n) => !n.read).length;
    notifDot.hidden = unreadCount === 0;

    previewListEl.replaceChildren();
    if (!currentList.length) {
      previewListEl.append(emptyMessage("No notifications yet."));
    } else {
      currentList.slice(0, 6).forEach((n) => previewListEl.append(createNotifItem(n)));
    }

    if (expandedListEl) {
      expandedListEl.replaceChildren();
      if (!currentList.length) {
        expandedListEl.append(emptyMessage("Mentions, task assignments, friend requests, and deadlines will show up here."));
      } else {
        currentList.forEach((n) => expandedListEl.append(createNotifItem(n)));
      }
    }
  }

  function markAllAsRead() {
    markRead(currentList.map((n) => n.id));
    render();
  }

  /* ---------- popover open/close ---------- */
  function setPopoverOpen(open) {
    notifPopover.classList.toggle("open", open);
    notifToggle.setAttribute("aria-expanded", String(open));
  }
  notifToggle.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = !notifPopover.classList.contains("open");
    if (open) render();
    setPopoverOpen(open);
  });
  document.addEventListener("click", (e) => {
    if (notifPopover.classList.contains("open") && !notifPopover.contains(e.target) && e.target !== notifToggle) {
      setPopoverOpen(false);
    }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setPopoverOpen(false); });
  markAllBtn.addEventListener("click", markAllAsRead);

  /* ---------- "Show all" -> larger dialog with a blurred backdrop ---------- */
  if (expandedDialog) {
    showAllBtn.addEventListener("click", () => {
      setPopoverOpen(false);
      render();
      expandedDialog.showModal();
    });
    function closeExpanded() {
      if (!expandedDialog.open || expandedDialog.classList.contains("closing")) return;
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        expandedDialog.classList.remove("closing");
        expandedDialog.close();
      };
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
      expandedDialog.classList.add("closing");
      expandedDialog.addEventListener("animationend", finish, { once: true });
      setTimeout(finish, 250); // safety net in case the animation never fires
    }
    expandedCloseBtn.addEventListener("click", closeExpanded);
    expandedDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeExpanded(); });
    // Clicking the blurred backdrop (not the card itself) also closes it.
    expandedDialog.addEventListener("click", (e) => { if (e.target === expandedDialog) closeExpanded(); });
    expandedMarkAllBtn.addEventListener("click", markAllAsRead);
  }

  /* ---------- keep it live across tabs ---------- */
<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
  // Settings page toggles a category / the deadline window / renames the account.
  document.addEventListener("stackzen:settingschange", render);
  window.addEventListener("storage", (e) => {
    if (!e.key) return;
    if (e.key === CHAT_KEY || e.key === ASSIGN_KEY || e.key === "sz_friend_requests" || e.key.startsWith(`${TASKS_KEY}__`) || e.key.startsWith(`${SETTINGS_KEY}__`)) {
<<<<<<< HEAD
=======
=======
  window.addEventListener("storage", (e) => {
    if (!e.key) return;
    if (e.key === CHAT_KEY || e.key === ASSIGN_KEY || e.key === "sz_friend_requests" || e.key.startsWith(`${TASKS_KEY}__`)) {
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
      render();
    }
  });

  render();
})();