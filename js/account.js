/* Account / profile page. No ?user= param (or it matches your own email) shows
   YOUR profile -- this is what "Account details" in the profile menu opens.
   ?user=<email> shows that account's profile instead, which is where a
   clicked avatar/name in the chatroom or friends list lands. Needs storage.js.
   Wrapped in an IIFE so nothing here collides with notifications.js, ui.js,
   etc. on the same page (see the FRIEND_REQUESTS_KEY bug from earlier). */
(function () {
  const FRIENDS_KEY = "sz_friends";

  const $ = (id) => document.getElementById(id);
  const cardEl = $("profile-card");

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

  function render() {
    cardEl.replaceChildren();
    if (!me) {
      const p = document.createElement("p");
      p.className = "requests-empty";
      p.textContent = "Log in to view a profile.";
      cardEl.append(p);
      return;
    }

    const params = new URLSearchParams(location.search);
    const requestedEmail = params.get("user");
    const viewingSelf = !requestedEmail || requestedEmail === me.email;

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
  }

  render();
  window.addEventListener("storage", (e) => {
    if (e.key === "sz_friend_requests" || (e.key && e.key.startsWith("sz_friends__"))) render();
  });
})();