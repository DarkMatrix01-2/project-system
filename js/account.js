<<<<<<< HEAD
/* Account / profile page: a banner hero (colour chosen in Settings > Profile), stat tiles and an
   About Me tab. Editing anything sends you to Settings, like Nexus Mods does. No ?user= param (or it matches your own email) shows
=======
<<<<<<< HEAD
/* Account / profile page: a banner hero (colour chosen in Settings > Profile), stat tiles and an
   About Me tab. Editing anything sends you to Settings, like Nexus Mods does. No ?user= param (or it matches your own email) shows
=======
/* Account / profile page. No ?user= param (or it matches your own email) shows
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
   YOUR profile -- this is what "Account details" in the profile menu opens.
   ?user=<email> shows that account's profile instead, which is where a
   clicked avatar/name in the chatroom or friends list lands. Needs storage.js.
   Wrapped in an IIFE so nothing here collides with notifications.js, ui.js,
   etc. on the same page (see the FRIEND_REQUESTS_KEY bug from earlier). */
(function () {
  const FRIENDS_KEY = "sz_friends";
<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
  const ROOMS_KEY = "sz_rooms";
  const TASKS_KEY = "sz_tasks";

  const $ = (id) => document.getElementById(id);
  const pageEl = $("profile-page");
<<<<<<< HEAD
=======
=======

  const $ = (id) => document.getElementById(id);
  const cardEl = $("profile-card");
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe

  const session = getSession();
  const me = session ? { email: session.email, name: session.username } : null;

  const AVATAR_COLORS = ["#3F48CC", "#22C55E", "#FACC15", "#38BDF8", "#EF4444", "#A855F7"];
  function colorFor(email) {
    let hash = 0;
    for (let i = 0; i < email.length; i++) hash = (hash * 31 + email.charCodeAt(i)) >>> 0;
    return AVATAR_COLORS[hash % AVATAR_COLORS.length];
  }
  function initials(name) { return (name || "?").trim().charAt(0).toUpperCase(); }

  function sendOrAcceptRequest(targetEmail, targetName) {
    const requests = getFriendRequests();
    const incoming = requests.find((r) => r.fromEmail === targetEmail && r.toEmail === me.email && r.status === "pending");
    if (incoming) {
      saveFriendRequests(requests.filter((r) => r.id !== incoming.id));
      const myFriends = loadUserData(FRIENDS_KEY, []);
      if (!myFriends.some((f) => f.email === targetEmail)) {
        myFriends.push({ email: targetEmail, username: targetName });
        saveUserData(FRIENDS_KEY, myFriends);
      }
      const theirFriends = loadDataForUser(FRIENDS_KEY, targetEmail, []);
      if (!theirFriends.some((f) => f.email === me.email)) {
        theirFriends.push({ email: me.email, username: me.name });
        saveDataForUser(FRIENDS_KEY, targetEmail, theirFriends);
      }
    } else if (!requests.some((r) => r.fromEmail === me.email && r.toEmail === targetEmail && r.status === "pending")) {
      requests.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        fromEmail: me.email, fromName: me.name,
        toEmail: targetEmail, toName: targetName,
        status: "pending",
        createdAt: new Date().toISOString(),
      });
      saveFriendRequests(requests);
    }
    render();
  }

  function removeFriend(targetEmail) {
    saveUserData(FRIENDS_KEY, loadUserData(FRIENDS_KEY, []).filter((f) => f.email !== targetEmail));
    const theirFriends = loadDataForUser(FRIENDS_KEY, targetEmail, []);
    saveDataForUser(FRIENDS_KEY, targetEmail, theirFriends.filter((f) => f.email !== me.email));
    render();
  }

  function relationshipSection(targetEmail, targetName) {
    const wrap = document.createElement("div");
    wrap.className = "profile-actions";

    const myFriends = loadUserData(FRIENDS_KEY, []);
    if (myFriends.some((f) => f.email === targetEmail)) {
      const pill = document.createElement("span");
      pill.className = "profile-status-pill";
      pill.innerHTML = '<span class="material-icons-round" style="font-size:16px">check_circle</span> Friends';
      const removeBtn = document.createElement("button");
      removeBtn.className = "dlg-btn";
      removeBtn.type = "button";
      removeBtn.textContent = "Remove friend";
      removeBtn.addEventListener("click", () => szConfirm(
        `Remove ${targetName} from your friends?`,
        () => removeFriend(targetEmail),
        { detail: "You'll both be removed from each other's friends lists. You'd need to send a new request to add them back." }
      ));
      wrap.append(pill, removeBtn);
      return wrap;
    }

    const requests = getFriendRequests();
    const incoming = requests.find((r) => r.fromEmail === targetEmail && r.toEmail === me.email && r.status === "pending");
    const sentByMe = requests.find((r) => r.fromEmail === me.email && r.toEmail === targetEmail && r.status === "pending");

    if (incoming) {
      const btn = document.createElement("button");
      btn.className = "dlg-btn primary";
      btn.type = "button";
      btn.textContent = "Confirm friend request";
      btn.addEventListener("click", () => sendOrAcceptRequest(targetEmail, targetName));
      wrap.append(btn);
    } else if (sentByMe) {
      const pill = document.createElement("span");
      pill.className = "profile-status-pill pending";
      pill.innerHTML = '<span class="material-icons-round" style="font-size:16px">schedule</span> Request sent';
      wrap.append(pill);
    } else {
      const btn = document.createElement("button");
      btn.className = "dlg-btn primary";
      btn.type = "button";
      btn.textContent = "Add friend";
      btn.addEventListener("click", () => sendOrAcceptRequest(targetEmail, targetName));
      wrap.append(btn);
    }
    return wrap;
  }

<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function icon(name) {
    const i = el("span", "material-icons-round", name);
    return i;
  }
  function formatDate(iso) {
    if (!iso) return "\u2014";
    const d = new Date(iso);
    return isNaN(d) ? "\u2014" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }
  function statTile(label, iconName, value) {
    const tile = el("div", "stat-tile");
    const val = el("div", "stat-tile-value");
    val.append(icon(iconName), String(value));
    tile.append(el("div", "stat-tile-label", label), val);
    return tile;
  }
  function showMessage(text) {
    pageEl.replaceChildren(el("p", "requests-empty", text));
  }

  function render() {
    if (!me) { showMessage("Log in to view a profile."); return; }
<<<<<<< HEAD
=======
=======
  function render() {
    cardEl.replaceChildren();
    if (!me) {
      const p = document.createElement("p");
      p.className = "requests-empty";
      p.textContent = "Log in to view a profile.";
      cardEl.append(p);
      return;
    }
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe

    const params = new URLSearchParams(location.search);
    const requestedEmail = params.get("user");
    const viewingSelf = !requestedEmail || requestedEmail === me.email;

<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
    const target = getRegisteredUsers().find((u) => u.email === (viewingSelf ? me.email : requestedEmail));
    if (!target) { showMessage("That account doesn't exist."); return; }
    const targetEmail = target.email;
    const targetName = target.username;

    const myFriends = loadUserData(FRIENDS_KEY, []);
    const isFriend = myFriends.some((f) => f.email === targetEmail);

    /* ----- hero ----- */
    const hero = el("section", "profile-hero");
    hero.style.setProperty("--banner", /^#[0-9a-f]{6}$/i.test(target.banner || "") ? target.banner : colorFor(targetEmail));

    const avatar = el("div", "big-avatar", initials(targetName));
    avatar.style.background = colorFor(targetEmail);
    const wrap = el("div", "hero-avatar-wrap");
    wrap.append(avatar, el("span", "role-badge", viewingSelf ? "You" : isFriend ? "Friend" : "Member"));

    const info = el("div", "hero-info");
    info.append(el("h2", "hero-name", targetName));
    if (viewingSelf) info.append(el("div", "hero-sub", targetEmail));

    const top = el("div", "hero-top");
    top.append(wrap, info);

    const action = el("div", "hero-action");
    if (viewingSelf) {
      const edit = el("a", "edit-profile-btn");
      edit.href = "settings.html#profile";
      edit.append(icon("edit"), "Edit profile");
      action.append(edit);
    } else {
      action.append(relationshipSection(targetEmail, targetName));
    }
    hero.append(top, action);

    /* ----- stat tiles ----- */
    const theirFriends = loadDataForUser(FRIENDS_KEY, targetEmail, []);
    const rooms = loadData(ROOMS_KEY, []);
    const stats = el("section", "profile-stats");
    if (viewingSelf) {
      const done = loadUserData(TASKS_KEY, []).filter((t) => t.status === "done").length;
      stats.append(
        statTile("Tasks done", "task_alt", done),
        statTile("Friends", "people", myFriends.length),
        statTile("Rooms", "chat", rooms.filter((r) => (r.members || []).includes(me.email)).length),
      );
    } else {
      const mutual = theirFriends.filter((f) => myFriends.some((m) => m.email === f.email)).length;
      stats.append(
        statTile("Friends", "people", theirFriends.length),
        statTile("Mutual friends", "group", mutual),
        statTile("Shared rooms", "chat", rooms.filter((r) => (r.members || []).includes(me.email) && (r.members || []).includes(targetEmail)).length),
      );
    }
    stats.append(
      statTile("Joined", "event", formatDate(target.createdAt)),
      statTile("Last login", "schedule", formatDate(target.lastLogin)),
    );

    /* ----- About Me ----- */
    const about = el("section", "panel");
    const tabs = el("div", "profile-tabs");
    tabs.append(el("span", "profile-tab active", "About Me"));
    about.append(tabs);

    const bio = (target.bio || "").trim();
    if (bio) {
      about.append(el("p", "about-text", bio));
    } else {
      const empty = el("div", "requests-empty-state about-empty");
      empty.append(icon("info"), el("p", "", "There's nothing here yet"));
      if (viewingSelf) {
        const sub = el("span", "sub");
        const link = el("a", "", "Write something about yourself");
        link.href = "settings.html#profile";
        sub.append(link);
        empty.append(sub);
      }
      about.append(empty);
    }

    pageEl.replaceChildren(hero, stats, about);
<<<<<<< HEAD
=======
=======
    let targetEmail = me.email;
    let targetName = me.name;
    if (!viewingSelf) {
      const match = getRegisteredUsers().find((u) => u.email === requestedEmail);
      if (!match) {
        const p = document.createElement("p");
        p.className = "requests-empty";
        p.textContent = "That account doesn't exist.";
        cardEl.append(p);
        return;
      }
      targetEmail = match.email;
      targetName = match.username;
    }

    const avatar = document.createElement("div");
    avatar.className = "big-avatar";
    avatar.style.background = colorFor(targetEmail);
    avatar.textContent = initials(targetName);

    const name = document.createElement("div");
    name.className = "profile-name";
    name.textContent = targetName;

    const email = document.createElement("div");
    email.className = "profile-email";
    email.textContent = targetEmail;

    cardEl.append(avatar, name, email);

    if (viewingSelf) {
      const you = document.createElement("span");
      you.className = "profile-status-pill";
      you.textContent = "This is you";
      cardEl.append(you);
    } else {
      cardEl.append(relationshipSection(targetEmail, targetName));
    }
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
  }

  render();
  window.addEventListener("storage", (e) => {
<<<<<<< HEAD
    if (e.key === "sz_friend_requests" || e.key === "stackzen_users" || e.key === ROOMS_KEY || (e.key && e.key.startsWith("sz_friends__"))) render();
=======
<<<<<<< HEAD
    if (e.key === "sz_friend_requests" || e.key === "stackzen_users" || e.key === ROOMS_KEY || (e.key && e.key.startsWith("sz_friends__"))) render();
=======
    if (e.key === "sz_friend_requests" || (e.key && e.key.startsWith("sz_friends__"))) render();
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
  });
})();