/* Friends page (friend-requests.html): your friends list, plus the requests
   sent to this account (accept/decline) and the ones you've sent (cancel).
   Opens on the Friends tab; #received / #sent in the URL open those instead. Requests are shared storage (see
   storage.js: getFriendRequests); friends lists are per-account
   (loadUserData/saveUserData, and loadDataForUser/saveDataForUser for the
   OTHER side of an accept). Needs storage.js. */

const FRIENDS_KEY = "sz_friends";
// FRIEND_REQUESTS_KEY is declared once, globally, in storage.js (loaded before this file) --
// redeclaring it here would throw and silently kill this entire script.

const $ = (id) => document.getElementById(id);
const tabFriendsBtn = $("tab-friends-btn");
const tabFriends = $("tab-friends");
const friendsCountEl = $("friends-count");
const tabReceivedBtn = $("tab-received-btn");
const tabSentBtn = $("tab-sent-btn");
const tabReceived = $("tab-received");
const tabSent = $("tab-sent");
const receivedCountEl = $("received-count");
const sentCountEl = $("sent-count");

const session = getSession();
const me = session ? { email: session.email, name: session.username } : null;

const AVATAR_COLORS = ["#3F48CC", "#22C55E", "#FACC15", "#38BDF8", "#EF4444", "#A855F7"];
function colorFor(email) {
  let hash = 0;
  for (let i = 0; i < email.length; i++) hash = (hash * 31 + email.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}
function initials(name) { return (name || "?").trim().charAt(0).toUpperCase(); }

function emptyState(icon, message, sub) {
  const wrap = document.createElement("div");
  wrap.className = "requests-empty-state";
  wrap.innerHTML = `<span class="material-icons-round">${icon}</span><p>${message}</p>`;
  if (sub) {
    const s = document.createElement("span");
    s.className = "sub";
    s.textContent = sub;
    wrap.append(s);
  }
  return wrap;
}

/* ---------- Friends ---------- */
function removeFriend(friendEmail) {
  saveUserData(FRIENDS_KEY, loadUserData(FRIENDS_KEY, []).filter((f) => f.email !== friendEmail));
  // Unfriending is mutual: take me out of their list too.
  const theirFriends = loadDataForUser(FRIENDS_KEY, friendEmail, []);
  saveDataForUser(FRIENDS_KEY, friendEmail, theirFriends.filter((f) => f.email !== me.email));
  renderAll();
}

function createFriendCard(friend) {
  const card = document.createElement("div");
  card.className = "request-card";

  const avatar = document.createElement("a");
  avatar.className = "friend-avatar";
  avatar.href = `account.html?user=${encodeURIComponent(friend.email)}`;
  avatar.style.background = colorFor(friend.email);
  avatar.textContent = initials(friend.username);

  const info = document.createElement("div");
  info.className = "request-info";
  const name = document.createElement("a");
  name.className = "request-name friend-name-link";
  name.href = avatar.href;
  name.textContent = friend.username;
  info.append(name);

  const actions = document.createElement("div");
  actions.className = "request-actions";
  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "dlg-btn";
  removeBtn.textContent = "Remove";
  removeBtn.setAttribute("aria-label", `Remove ${friend.username} from your friends`);
  removeBtn.addEventListener("click", () => szConfirm(
    `Remove ${friend.username} from your friends?`,
    () => removeFriend(friend.email),
    { detail: "You'll both be removed from each other's friends lists. You'd need to send a new request to add them back." }
  ));
  actions.append(removeBtn);

  card.append(avatar, info, actions);
  return card;
}

/* ---------- Received ---------- */
function createReceivedCard(request) {
  const card = document.createElement("div");
  card.className = "request-card";

  const avatar = document.createElement("span");
  avatar.className = "friend-avatar";
  avatar.style.background = colorFor(request.fromEmail);
  avatar.textContent = initials(request.fromName);

  const info = document.createElement("div");
  info.className = "request-info";
  const name = document.createElement("a");
  name.className = "request-name friend-name-link";
  name.href = `account.html?user=${encodeURIComponent(request.fromEmail)}`;
  name.textContent = request.fromName;
  const sub = document.createElement("div");
  sub.className = "request-sub";
  sub.textContent = "wants to be your friend";
  info.append(name, sub);

  const actions = document.createElement("div");
  actions.className = "request-actions";

  const acceptBtn = document.createElement("button");
  acceptBtn.type = "button";
  acceptBtn.className = "dlg-btn primary";
  acceptBtn.textContent = "Accept";
  acceptBtn.addEventListener("click", () => respondToRequest(request, true));

  const declineBtn = document.createElement("button");
  declineBtn.type = "button";
  declineBtn.className = "dlg-btn";
  declineBtn.textContent = "Decline";
  declineBtn.addEventListener("click", () => szConfirm(
    `Decline ${request.fromName}'s friend request?`,
    () => respondToRequest(request, false),
    { detail: "The request will be deleted. They'd have to send a new one." }
  ));

  actions.append(acceptBtn, declineBtn);
  card.append(avatar, info, actions);
  return card;
}

function respondToRequest(request, accept) {
  saveFriendRequests(getFriendRequests().filter((r) => r.id !== request.id));

  if (accept) {
    const myFriends = loadUserData(FRIENDS_KEY, []);
    if (!myFriends.some((f) => f.email === request.fromEmail)) {
      myFriends.push({ email: request.fromEmail, username: request.fromName });
      saveUserData(FRIENDS_KEY, myFriends);
    }
    // The person who sent the request gets me added to THEIR friends list too.
    const theirFriends = loadDataForUser(FRIENDS_KEY, request.fromEmail, []);
    if (!theirFriends.some((f) => f.email === me.email)) {
      theirFriends.push({ email: me.email, username: me.name });
      saveDataForUser(FRIENDS_KEY, request.fromEmail, theirFriends);
    }
  }
  renderAll();
}

/* ---------- Sent ---------- */
function createSentCard(request) {
  const card = document.createElement("div");
  card.className = "request-card";

  const avatar = document.createElement("span");
  avatar.className = "friend-avatar";
  avatar.style.background = colorFor(request.toEmail);
  avatar.textContent = initials(request.toName);

  const info = document.createElement("div");
  info.className = "request-info";
  const name = document.createElement("a");
  name.className = "request-name friend-name-link";
  name.href = `account.html?user=${encodeURIComponent(request.toEmail)}`;
  name.textContent = request.toName;
  const sub = document.createElement("div");
  sub.className = "request-sub";
  sub.textContent = "Waiting for them to respond";
  info.append(name, sub);

  const actions = document.createElement("div");
  actions.className = "request-actions";
  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "dlg-btn";
  cancelBtn.textContent = "Cancel";
  cancelBtn.addEventListener("click", () => {
    saveFriendRequests(getFriendRequests().filter((r) => r.id !== request.id));
    renderAll();
  });
  actions.append(cancelBtn);
  card.append(avatar, info, actions);
  return card;
}

/* ---------- render both tabs ---------- */
function renderAll() {
  if (!me) {
    tabFriends.replaceChildren(emptyState("lock", "Log in to see your friends."));
    friendsCountEl.textContent = "0";
    tabReceived.replaceChildren(emptyState("lock", "Log in to see your friend requests."));
    tabSent.replaceChildren(emptyState("lock", "Log in to see your friend requests."));
    receivedCountEl.textContent = "0";
    sentCountEl.textContent = "0";
    return;
  }

  const friends = loadUserData(FRIENDS_KEY, []);
  friendsCountEl.textContent = String(friends.length);
  tabFriends.replaceChildren();
  if (!friends.length) {
    tabFriends.append(emptyState(
      "group_off",
      "No friends yet.",
      "Send a request from someone's profile or the search in Chatroom."
    ));
  } else {
    friends.forEach((f) => tabFriends.append(createFriendCard(f)));
  }

  const requests = getFriendRequests();
  const received = requests.filter((r) => r.toEmail === me.email && r.status === "pending");
  const sent = requests.filter((r) => r.fromEmail === me.email && r.status === "pending");

  receivedCountEl.textContent = String(received.length);
  sentCountEl.textContent = String(sent.length);

  tabReceived.replaceChildren();
  if (!received.length) {
    tabReceived.append(emptyState(
      "sentiment_dissatisfied",
      "Oof, better step up your social game.",
      "No one's sent you a friend request yet."
    ));
  } else {
    received.forEach((r) => tabReceived.append(createReceivedCard(r)));
  }

  tabSent.replaceChildren();
  if (!sent.length) {
    tabSent.append(emptyState(
      "sentiment_dissatisfied",
      "Oof, better step up your social game.",
      "You haven't sent any friend requests yet."
    ));
  } else {
    sent.forEach((r) => tabSent.append(createSentCard(r)));
  }
}

/* ---------- tab switching ---------- */
const TABS = {
  friends: { btn: tabFriendsBtn, panel: tabFriends },
  received: { btn: tabReceivedBtn, panel: tabReceived },
  sent: { btn: tabSentBtn, panel: tabSent },
};
function showTab(tab) {
  Object.entries(TABS).forEach(([name, { btn, panel }]) => {
    const active = name === tab;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
    panel.hidden = !active;
    panel.classList.toggle("active", active);
  });
}
Object.entries(TABS).forEach(([name, { btn }]) => btn.addEventListener("click", () => showTab(name)));

window.addEventListener("storage", (e) => {
  if (e.key === FRIEND_REQUESTS_KEY || (e.key && e.key.startsWith(`${FRIENDS_KEY}__`))) renderAll();
});

renderAll();
// Friends is the default tab; a #received / #sent link (e.g. from a notification) opens that one.
const hashTab = location.hash.slice(1);
showTab(TABS[hashTab] ? hashTab : "friends");