/* Study rooms page: dynamic rooms (create/rename/delete + members), a friends
   list, simulated chat with a @mention autocomplete, and task assignment.
   Rooms/chat/assignments are shared storage (not per-account) on purpose --
   they're how different accounts logged into different tabs "talk" to each
   other in this browser. Friends are per-account. Needs storage.js, tasks.js
   (for makeId/formatDueDate/addAssignedTask). */

const ROOMS_KEY = "sz_rooms";        // [ {id, name, members: [email,...]} ]
const CHAT_KEY = "sz_chat";          // { roomId: [ {id, fromEmail, fromName, text, time, assignmentId?} ] }
const ASSIGN_KEY = "sz_assignments"; // [ {id, roomId, title, description, due, fromEmail, fromName, toEmail, toName, status} ]
const FRIENDS_KEY = "sz_friends"; // per-account: [ {email, username} ]
// FRIEND_REQUESTS_KEY is declared once, globally, in storage.js (loaded before this file) --
// redeclaring it here would throw and silently kill this entire script.
const DEFAULT_ROOMS = []; // no premade rooms -- every account starts with a clean slate and creates its own
const ROOM_DELETE_WARNING = "All its messages and assigned tasks are deleted for everyone in the room. This can't be undone.";
const AVATAR_COLORS = ["#3F48CC", "#22C55E", "#FACC15", "#38BDF8", "#EF4444", "#A855F7"];

const $ = (id) => document.getElementById(id);

const roomListEl = $("room-list");
const messagesEl = $("messages");
const chatForm = $("chat-form");
const messageInput = $("message-input");
const roomTitleEl = $("room-title");
const roomSubEl = $("room-sub");
const assignedListEl = $("assigned-list");
const assignedBadge = $("assigned-badge");
const mentionPopup = $("mention-popup");

const friendSearchInput = $("friend-search-input");
const friendSearchResultsEl = $("friend-search-results");
const friendsListEl = $("friends-list");
const sentRequestsListEl = $("sent-requests-list");
const sentRequestsDivider = $("sent-requests-divider");

/* ---------- who's chatting ---------- */
const session = getSession(); // from storage.js -- null if not logged in
const me = session
  ? { email: session.email, name: session.username }
  : { email: "guest@local", name: "Guest" };

let currentRoomId = null;

function colorFor(email) {
  let hash = 0;
  for (let i = 0; i < email.length; i++) hash = (hash * 31 + email.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}
function initials(name) { return (name || "?").trim().charAt(0).toUpperCase(); }
function usernameFor(email) {
  if (email === me.email) return me.name;
  const match = getRegisteredUsers().find((u) => u.email === email);
  return match ? match.username : email;
}
function memberDetails(room) {
  return room.members.map((email) => ({ email, username: usernameFor(email) }));
}
function profileHref(email) { return `account.html?user=${encodeURIComponent(email)}`; }

/* ---------- storage ---------- */
function getRooms() {
  let rooms = loadData(ROOMS_KEY, null);
  if (!rooms) {
    rooms = DEFAULT_ROOMS.map((r) => ({ ...r, members: [] }));
    saveData(ROOMS_KEY, rooms);
  }
  return rooms;
}
function saveRooms(rooms) { saveData(ROOMS_KEY, rooms); }
function getChat() { return loadData(CHAT_KEY, {}); }
function saveChat(chat) { saveData(CHAT_KEY, chat); }
function getAssignments() { return loadData(ASSIGN_KEY, []); }
function saveAssignments(list) { saveData(ASSIGN_KEY, list); }
function getFriends() { return loadUserData(FRIENDS_KEY, []); }
function saveFriends(list) { saveUserData(FRIENDS_KEY, list); }

function currentRoom() { return getRooms().find((r) => r.id === currentRoomId) || null; }

// A private room is only visible to its own members -- this filter is the actual
// safeguard: non-members never see it in the list, so there's nothing to select or join.
function visibleRooms() {
  return getRooms().filter((r) => r.visibility !== "private" || r.members.includes(me.email));
}

/* Generic animated close for <dialog>, matching the pattern used elsewhere. */
function closeDialog(dlg, done) {
  const finish = () => { dlg.classList.remove("closing"); dlg.close(); if (done) done(); };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
  dlg.classList.add("closing");
  dlg.addEventListener("animationend", finish, { once: true });
}

/* ---------- @mentions ---------- */
// Only members of the CURRENT room are recognized as mentions -- matches the
// autocomplete popup, which is also scoped to room members.
function renderMessageText(container, text) {
  const room = currentRoom();
  const names = room ? memberDetails(room).map((m) => m.username) : [];
  const pattern = /@([A-Za-z0-9_]{1,24})/g;
  let lastIndex = 0;
  let match;
  while ((match = pattern.exec(text))) {
    if (match.index > lastIndex) container.append(text.slice(lastIndex, match.index));
    const isKnown = names.some((n) => n.toLowerCase() === match[1].toLowerCase());
    if (isKnown) {
      const span = document.createElement("span");
      span.className = "mention";
      span.textContent = `@${match[1]}`;
      container.append(span);
    } else {
      container.append(match[0]);
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) container.append(text.slice(lastIndex));
}

/* ---------- rendering: messages ---------- */
function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function createMessageEl(msg) {
  const row = document.createElement("div");
  row.className = "msg" + (msg.fromEmail === me.email ? " me" : "");

  const avatar = document.createElement("a");
  avatar.className = "m-avatar";
  avatar.href = profileHref(msg.fromEmail);
  avatar.style.background = colorFor(msg.fromEmail);
  avatar.textContent = initials(msg.fromName);

  const body = document.createElement("div");
  body.className = "m-body";

  const head = document.createElement("div");
  head.className = "m-head";
  const name = document.createElement("a");
  name.className = "m-name";
  name.href = profileHref(msg.fromEmail);
  name.textContent = msg.fromEmail === me.email ? "You" : msg.fromName;
  const time = document.createElement("span");
  time.className = "m-time";
  time.textContent = formatTime(msg.time);
  head.append(name, time);

  const bubble = document.createElement("div");
  bubble.className = "m-bubble";
  renderMessageText(bubble, msg.text);

  body.append(head, bubble);

  if (msg.assignmentId) {
    const assignment = getAssignments().find((a) => a.id === msg.assignmentId);
    if (assignment) {
      const chip = document.createElement("div");
      chip.className = "task-chip";
      chip.innerHTML = '<span class="material-icons-round">task_alt</span>';
      chip.append(`Assigned to ${assignment.toName}: ${assignment.title}${assignment.due ? " -- due " + formatDueDate(assignment.due) : ""}`);
      body.append(chip);
    }
  }

  row.append(avatar, body);
  return row;
}

function renderMessages() {
  const room = currentRoom();
  messagesEl.replaceChildren();
  if (!room) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Create a room to start chatting.";
    messagesEl.append(empty);
    return;
  }
  const chat = getChat();
  const messages = chat[currentRoomId] || [];
  if (!messages.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No messages yet -- say hi!";
    messagesEl.append(empty);
    return;
  }
  const divider = document.createElement("div");
  divider.className = "day-divider";
  divider.textContent = "Today";
  messagesEl.append(divider);
  messages.forEach((msg) => messagesEl.append(createMessageEl(msg)));
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

/* ---------- rooms: list, select, create/edit/delete ---------- */
function renderRoomList() {
  const rooms = visibleRooms();
  roomListEl.innerHTML = "";
  if (!rooms.length) {
    const p = document.createElement("p");
    p.className = "friends-empty";
    p.textContent = "No rooms yet -- create one to get started.";
    roomListEl.append(p);
    return;
  }
  rooms.forEach((room) => {
    const li = document.createElement("li");
    li.className = "list-item" + (room.id === currentRoomId ? " active" : "");

    const select = document.createElement("button");
    select.type = "button";
    select.className = "list-select";
    select.innerHTML = room.visibility === "private"
      ? '<span class="material-icons-round room-lock-icon">lock</span>'
      : '<span class="hash">#</span>';
    const nameSpan = document.createElement("span");
    nameSpan.textContent = room.name;
    select.append(nameSpan);
    select.addEventListener("click", () => selectRoom(room.id));

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "icon-sm";
    editBtn.setAttribute("aria-label", `Manage "#${room.name}"`);
    editBtn.innerHTML = '<span class="material-icons-round">edit</span>';
    editBtn.addEventListener("click", (e) => { e.stopPropagation(); openRoomDialog("edit", room); });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "icon-sm danger";
    deleteBtn.setAttribute("aria-label", `Delete "#${room.name}"`);
    deleteBtn.innerHTML = '<span class="material-icons-round">delete</span>';
    deleteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (visibleRooms().length <= 1) return; // always keep at least one room
      openConfirm(`Are you sure you want to delete "#${room.name}"?`, () => deleteRoom(room.id), ROOM_DELETE_WARNING);
    });

    li.append(select, editBtn, deleteBtn);
    roomListEl.append(li);
  });
}

function renderRoomHead() {
  const room = currentRoom();
  if (!room) {
    roomTitleEl.textContent = "No room yet";
    roomSubEl.textContent = "Create one with the + button to start chatting";
    return;
  }
  roomTitleEl.textContent = `#${room.name}`;
  const count = room.members.length;
  const visLabel = room.visibility === "private" ? "Private, invite only" : "Public";
  roomSubEl.textContent = `${count} member${count === 1 ? "" : "s"} \u00b7 ${visLabel}`;
}

function joinCurrentRoom() {
  const rooms = getRooms();
  const room = rooms.find((r) => r.id === currentRoomId);
  if (room && !room.members.includes(me.email)) {
    room.members.push(me.email);
    saveRooms(rooms);
  }
}

function selectRoom(id) {
  currentRoomId = id;
  joinCurrentRoom();
  renderRoomList();
  renderRoomHead();
  renderMessages();
}

function deleteRoom(id) {
  const rooms = getRooms().filter((r) => r.id !== id);
  saveRooms(rooms);
  const chat = getChat();
  delete chat[id];
  saveChat(chat);
  saveAssignments(getAssignments().filter((a) => a.roomId !== id));
  if (currentRoomId === id) {
    const visible = visibleRooms();
    currentRoomId = visible[0] ? visible[0].id : null;
  }
  if (currentRoomId) joinCurrentRoom();
  renderRoomList();
  renderRoomHead();
  renderMessages();
  renderAssigned();
}

$("add-room-btn").addEventListener("click", () => openRoomDialog("add", null));
$("members-open-btn").addEventListener("click", () => {
  const room = currentRoom();
  if (room) openRoomDialog("edit", room);
});

/* ---------- room dialog (create / edit: rename + members) ---------- */
const roomDialog = $("room-dialog");
const roomDialogTitle = $("room-dialog-title");
const roomNameInput = $("room-name-input");
const roomNameError = $("room-name-error");
const roomForm = $("room-form");
const roomSaveBtn = $("room-save-btn");
const roomDeleteBtn = $("room-delete-btn");
const memberChipList = $("member-chip-list");
const addMemberInput = $("add-member-input");
const addMemberBtn = $("add-member-btn");
const roomMemberError = $("room-member-error");
const friendQuickAddList = $("friend-quickadd-list");

let roomDialogMode = "add";
let editingRoom = null;
let draftMembers = [];
let draftVisibility = "public";
const visBtns = document.querySelectorAll(".vis-btn");
const visibilityHint = $("visibility-hint");
const VIS_HINTS = {
  public: "Anyone can find and join this room.",
  private: "Invite only -- only people you add can see or join this room.",
};
visBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    draftVisibility = btn.dataset.vis;
    visBtns.forEach((b) => b.classList.toggle("active", b.dataset.vis === draftVisibility));
    visibilityHint.textContent = VIS_HINTS[draftVisibility];
  });
});

function renderMemberChips() {
  memberChipList.innerHTML = "";
  if (!draftMembers.length) {
    const p = document.createElement("p");
    p.className = "search-empty";
    p.textContent = "No members yet.";
    memberChipList.append(p);
    return;
  }
  draftMembers.forEach((email) => {
    const chip = document.createElement("span");
    chip.className = "member-chip";
    chip.append(email === me.email ? `${me.name} (you)` : usernameFor(email));
    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.setAttribute("aria-label", "Remove");
    removeBtn.innerHTML = '<span class="material-icons-round">close</span>';
    removeBtn.addEventListener("click", () => {
      draftMembers = draftMembers.filter((e) => e !== email);
      renderMemberChips();
      renderFriendQuickAdd();
    });
    chip.append(removeBtn);
    memberChipList.append(chip);
  });
}

function renderFriendQuickAdd() {
  const friends = getFriends().filter((f) => !draftMembers.includes(f.email));
  friendQuickAddList.innerHTML = "";
  friends.forEach((f) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "friend-quickadd-btn";
    btn.textContent = `+ ${f.username}`;
    btn.addEventListener("click", () => {
      draftMembers.push(f.email);
      roomMemberError.textContent = "";
      renderMemberChips();
      renderFriendQuickAdd();
    });
    friendQuickAddList.append(btn);
  });
}

function openRoomDialog(mode, room) {
  roomDialogMode = mode;
  editingRoom = room || null;
  roomNameError.textContent = "";
  roomMemberError.textContent = "";
  addMemberInput.value = "";
  if (mode === "edit" && room) {
    roomDialogTitle.textContent = `Manage "#${room.name}"`;
    roomSaveBtn.textContent = "Save";
    roomNameInput.value = room.name;
    draftMembers = [...room.members];
    draftVisibility = room.visibility === "private" ? "private" : "public";
    roomDeleteBtn.hidden = visibleRooms().length <= 1;
  } else {
    roomDialogTitle.textContent = "New room";
    roomSaveBtn.textContent = "Add";
    roomNameInput.value = "";
    draftMembers = [me.email];
    draftVisibility = "public";
    roomDeleteBtn.hidden = true;
  }
  visBtns.forEach((b) => b.classList.toggle("active", b.dataset.vis === draftVisibility));
  visibilityHint.textContent = VIS_HINTS[draftVisibility];
  renderMemberChips();
  renderFriendQuickAdd();
  roomDialog.showModal();
  roomNameInput.focus();
}

$("room-cancel-btn").addEventListener("click", () => closeDialog(roomDialog));
roomDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeDialog(roomDialog); });

function tryAddMemberByUsername() {
  const uname = addMemberInput.value.trim();
  if (!uname) return;
  const match = getRegisteredUsers().find((u) => u.username.toLowerCase() === uname.toLowerCase());
  if (!match) { roomMemberError.textContent = `No account found with username "${uname}".`; return; }
  if (draftMembers.includes(match.email)) { roomMemberError.textContent = `${match.username} is already a member.`; return; }
  draftMembers.push(match.email);
  roomMemberError.textContent = "";
  addMemberInput.value = "";
  renderMemberChips();
  renderFriendQuickAdd();
}
addMemberBtn.addEventListener("click", tryAddMemberByUsername);
addMemberInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); tryAddMemberByUsername(); }
});

roomDeleteBtn.addEventListener("click", () => {
  if (!editingRoom) return;
  if (visibleRooms().length <= 1) { roomMemberError.textContent = "You need at least one room."; return; }
  openConfirm(`Are you sure you want to delete "#${editingRoom.name}"?`, () => {
    deleteRoom(editingRoom.id);
    closeDialog(roomDialog);
  }, ROOM_DELETE_WARNING);
});

roomForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = roomNameInput.value.trim();
  if (!name) { roomNameError.textContent = "Enter a name for this room."; return; }
  roomNameError.textContent = "";

  // Chips are only a draft until Save, so this is the moment someone actually gets kicked.
  const removed = roomDialogMode === "edit" && editingRoom
    ? editingRoom.members.filter((email) => !draftMembers.includes(email))
    : [];
  if (removed.length) {
    const names = removed.map((email) => (email === me.email ? "yourself" : usernameFor(email)));
    const privateNote = draftVisibility === "private"
      ? " This room is private, so they won't be able to see it again until someone re-invites them."
      : "";
    openConfirm(`Remove ${names.join(", ")} from "#${name}"?`, () => commitRoomSave(name), `They lose access to this room's chat.${privateNote}`);
    return;
  }
  commitRoomSave(name);
});

function commitRoomSave(name) {
  const rooms = getRooms();
  if (roomDialogMode === "edit" && editingRoom) {
    const target = rooms.find((r) => r.id === editingRoom.id);
    if (target) { target.name = name; target.members = [...draftMembers]; target.visibility = draftVisibility; }
  } else {
    const newRoom = { id: makeId(), name, members: [...draftMembers], visibility: draftVisibility };
    rooms.push(newRoom);
    currentRoomId = newRoom.id;
  }
  saveRooms(rooms);
  closeDialog(roomDialog, () => {
    renderRoomList();
    renderRoomHead();
    renderMessages();
  });
}

/* ---------- shared delete-confirmation dialog ---------- */
const confirmDialog = $("confirm-dialog");
const confirmTitle = $("confirm-title");
const confirmDetail = $("confirm-detail");
let confirmAction = null;
function openConfirm(message, onYes, detail) {
  confirmTitle.textContent = message;
  confirmDetail.textContent = detail || "";
  confirmDetail.hidden = !detail;
  confirmAction = onYes;
  confirmDialog.showModal();
}
$("confirm-no").addEventListener("click", () => closeDialog(confirmDialog));
confirmDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeDialog(confirmDialog); });
$("confirm-yes").addEventListener("click", () => {
  const action = confirmAction;
  confirmAction = null;
  closeDialog(confirmDialog, () => { if (action) action(); });
});

/* ---------- sending a plain message ---------- */
function sendMessage(event) {
  event.preventDefault();
  const text = messageInput.value.trim();
  if (!text || !currentRoomId) return;

  const chat = getChat();
  chat[currentRoomId] = [
    ...(chat[currentRoomId] || []),
    { id: makeId(), fromEmail: me.email, fromName: me.name, text, time: new Date().toISOString() },
  ];
  saveChat(chat);
  chatForm.reset();
  closeMentionPopup();
  renderMessages();
}
chatForm.addEventListener("submit", sendMessage);

/* ---------- @mention autocomplete popup, scoped to the current room's members ---------- */
let mentionMatches = [];
let mentionHighlightIndex = -1;

function roomMembersExceptMe() {
  const room = currentRoom();
  return room ? memberDetails(room).filter((m) => m.email !== me.email) : [];
}

function updateMentionPopup() {
  const value = messageInput.value;
  const at = value.lastIndexOf("@");
  if (at === -1) { closeMentionPopup(); return; }
  const query = value.slice(at + 1);
  if (/\s/.test(query)) { closeMentionPopup(); return; }
  const members = roomMembersExceptMe();
  mentionMatches = members.filter((m) => m.username.toLowerCase().startsWith(query.toLowerCase()));
  if (!mentionMatches.length) { closeMentionPopup(); return; }
  mentionHighlightIndex = 0;
  renderMentionPopup();
}

function renderMentionPopup() {
  mentionPopup.innerHTML = "";
  mentionMatches.forEach((m, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mention-option" + (i === mentionHighlightIndex ? " highlighted" : "");
    const avatar = document.createElement("span");
    avatar.className = "m-avatar";
    avatar.style.background = colorFor(m.email);
    avatar.textContent = initials(m.username);
    btn.append(avatar, m.username);
    btn.addEventListener("mousedown", (e) => { e.preventDefault(); chooseMention(m); });
    mentionPopup.append(btn);
  });
  mentionPopup.classList.add("open");
}

function closeMentionPopup() {
  mentionMatches = [];
  mentionHighlightIndex = -1;
  mentionPopup.classList.remove("open");
  mentionPopup.innerHTML = "";
}

function chooseMention(member) {
  const value = messageInput.value;
  const at = value.lastIndexOf("@");
  messageInput.value = value.slice(0, at) + `@${member.username} `;
  closeMentionPopup();
  messageInput.focus();
}

messageInput.addEventListener("input", updateMentionPopup);
messageInput.addEventListener("keydown", (e) => {
  if (!mentionMatches.length) return;
  if (e.key === "ArrowDown") {
    e.preventDefault();
    mentionHighlightIndex = (mentionHighlightIndex + 1) % mentionMatches.length;
    renderMentionPopup();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    mentionHighlightIndex = (mentionHighlightIndex - 1 + mentionMatches.length) % mentionMatches.length;
    renderMentionPopup();
  } else if ((e.key === "Enter" || e.key === "Tab") && mentionHighlightIndex >= 0) {
    e.preventDefault();
    chooseMention(mentionMatches[mentionHighlightIndex]);
  } else if (e.key === "Escape") {
    closeMentionPopup();
  }
});
messageInput.addEventListener("blur", () => setTimeout(closeMentionPopup, 120));

/* ---------- Project Task slide-out: create + assign (scoped to room members) ---------- */
const slideout = $("task-slideout");
const slideoutBackdrop = $("task-slideout-backdrop");
const assignForm = $("assign-form");
const assignTitle = $("assign-title");
const assignDesc = $("assign-desc");
const assignDue = $("assign-due");
const assignTo = $("assign-to");
const assignError = $("assign-error");

function populateAssignees() {
  const members = roomMembersExceptMe();
  assignTo.innerHTML = "";
  if (!members.length) {
    assignTo.append(new Option("Add members to this room first", ""));
    assignTo.disabled = true;
    return;
  }
  assignTo.disabled = false;
  members.forEach((m) => assignTo.append(new Option(m.username, m.email)));
}

function openSlideout() {
  populateAssignees();
  assignTitle.value = "";
  assignDesc.value = "";
  assignDue.value = "";
  assignError.textContent = "";
  slideout.classList.add("open");
  slideoutBackdrop.classList.add("open");
  assignTitle.focus();
}
function closeSlideout() {
  slideout.classList.remove("open");
  slideoutBackdrop.classList.remove("open");
}
$("task-open-btn").addEventListener("click", openSlideout);
$("task-slideout-close").addEventListener("click", closeSlideout);
$("assign-cancel-btn").addEventListener("click", closeSlideout);
slideoutBackdrop.addEventListener("click", closeSlideout);

assignForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = assignTitle.value.trim();
  const due = assignDue.value;
  const toEmail = assignTo.value;

  if (!title || !due || !toEmail) {
    assignError.textContent = "Fill in a title, due date, and who this is for.";
    return;
  }

  const assignment = {
    id: makeId(),
    roomId: currentRoomId,
    title,
    description: assignDesc.value.trim(),
    due,
    fromEmail: me.email,
    fromName: me.name,
    toEmail,
    toName: usernameFor(toEmail),
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  const assignments = getAssignments();
  assignments.push(assignment);
  saveAssignments(assignments);

  const chat = getChat();
  chat[currentRoomId] = [
    ...(chat[currentRoomId] || []),
    {
      id: makeId(),
      fromEmail: me.email,
      fromName: me.name,
      text: `@${assignment.toName} ${title} -- due ${formatDueDate(due)}`,
      time: new Date().toISOString(),
      assignmentId: assignment.id,
    },
  ];
  saveChat(chat);

  closeSlideout();
  renderMessages();
  renderAssigned();
});

/* ---------- Assigned to me ---------- */
function createAssignedCard(assignment) {
  const card = document.createElement("div");
  card.className = "assigned-card";

  const title = document.createElement("div");
  title.className = "a-title";
  title.textContent = assignment.title;

  const from = document.createElement("div");
  from.className = "a-from";
  from.append("From ");
  const fromLink = document.createElement("a");
  fromLink.className = "friend-name-link";
  fromLink.href = profileHref(assignment.fromEmail);
  fromLink.textContent = assignment.fromName;
  from.append(fromLink, ` in #${assignment.roomId}`);

  const due = document.createElement("span");
  due.className = "a-due";
  due.textContent = assignment.due ? `Due ${formatDueDate(assignment.due)}` : "No due date";

  card.append(title, from, due);

  if (assignment.status === "added") {
    const added = document.createElement("div");
    added.className = "added-label";
    added.innerHTML = '<span class="material-icons-round">check_circle</span>';
    added.append("Added to your tasks");
    card.append(added);
  } else {
    const btn = document.createElement("button");
    btn.className = "add-to-tasks-btn";
    btn.type = "button";
    btn.textContent = "Add to my tasks";
    btn.addEventListener("click", () => {
      addAssignedTask({
        title: assignment.title,
        description: `Assigned by ${assignment.fromName}: ${assignment.description || "(no description)"}`,
        due: assignment.due,
      });
      const assignments = getAssignments();
      const match = assignments.find((a) => a.id === assignment.id);
      if (match) match.status = "added";
      saveAssignments(assignments);
      renderAssigned();
    });
    card.append(btn);
  }
  return card;
}

function renderAssigned() {
  const mine = getAssignments().filter((a) => a.toEmail === me.email);
  assignedListEl.replaceChildren();
  if (!mine.length) {
    const empty = document.createElement("p");
    empty.className = "assigned-empty";
    empty.textContent = "Nothing assigned to you yet.";
    assignedListEl.append(empty);
    assignedBadge.hidden = true;
    return;
  }
  mine.slice().reverse().forEach((a) => assignedListEl.append(createAssignedCard(a)));
  assignedBadge.hidden = !mine.some((a) => a.status === "pending");
}

/* ---------- Friends (per account): search, request, accept, remove ----------
   Facebook-Messenger-style: adding someone sends a request instead of
   friending them outright. If THEY already requested YOU, clicking "add"
   confirms that request instead of creating a duplicate one. Room membership
   stays instant/no-confirmation -- only this 1:1 friends list needs a request. */

function friendRequests() { return getFriendRequests(); }

function removeFriend(friendEmail) {
  saveFriends(getFriends().filter((f) => f.email !== friendEmail));
  // Unfriending removes me from their list too, same as accepting adds me to it.
  const theirFriends = loadDataForUser(FRIENDS_KEY, friendEmail, []);
  saveDataForUser(FRIENDS_KEY, friendEmail, theirFriends.filter((f) => f.email !== me.email));
}

function acceptRequest(request) {
  saveFriendRequests(friendRequests().filter((r) => r.id !== request.id));
  const myFriends = getFriends();
  if (!myFriends.some((f) => f.email === request.fromEmail)) {
    myFriends.push({ email: request.fromEmail, username: request.fromName });
    saveFriends(myFriends);
  }
  const theirFriends = loadDataForUser(FRIENDS_KEY, request.fromEmail, []);
  if (!theirFriends.some((f) => f.email === me.email)) {
    theirFriends.push({ email: me.email, username: me.name });
    saveDataForUser(FRIENDS_KEY, request.fromEmail, theirFriends);
  }
}

// Click handler for a search result's button: sends a request, or if that
// person already requested ME, accepts it immediately (mutual = instant friend).
function sendOrAcceptRequest(targetUser) {
  const requests = friendRequests();
  const incoming = requests.find((r) => r.fromEmail === targetUser.email && r.toEmail === me.email && r.status === "pending");
  if (incoming) {
    acceptRequest(incoming);
  } else {
    const alreadySent = requests.some((r) => r.fromEmail === me.email && r.toEmail === targetUser.email && r.status === "pending");
    if (alreadySent) return;
    requests.push({
      id: makeId(),
      fromEmail: me.email, fromName: me.name,
      toEmail: targetUser.email, toName: targetUser.username,
      status: "pending",
      createdAt: new Date().toISOString(),
    });
    saveFriendRequests(requests);
  }
  renderFriends();
  renderSentRequests();
  renderFriendSearch(friendSearchInput.value);
}

function renderFriends() {
  const friends = getFriends();
  friendsListEl.innerHTML = "";
  if (!friends.length) {
    const p = document.createElement("p");
    p.className = "friends-empty";
    p.textContent = "No friends added yet.";
    friendsListEl.append(p);
    return;
  }
  friends.forEach((f) => {
    const li = document.createElement("li");
    li.className = "friend-row";
    const avatar = document.createElement("a");
    avatar.className = "friend-avatar";
    avatar.href = profileHref(f.email);
    avatar.style.background = colorFor(f.email);
    avatar.textContent = initials(f.username);
    const name = document.createElement("a");
    name.className = "friend-name friend-name-link";
    name.href = profileHref(f.email);
    name.textContent = f.username;
    const removeBtn = document.createElement("button");
    removeBtn.className = "friend-remove-btn";
    removeBtn.type = "button";
    removeBtn.setAttribute("aria-label", `Remove ${f.username}`);
    removeBtn.innerHTML = '<span class="material-icons-round">person_remove</span>';
    removeBtn.addEventListener("click", () => {
      openConfirm(`Remove ${f.username} from your friends?`, () => {
        removeFriend(f.email);
        renderFriends();
      }, "You'll both be removed from each other's friends lists. You'd need to send a new request to add them back.");
    });
    li.append(avatar, name, removeBtn);
    friendsListEl.append(li);
  });
}

function renderSentRequests() {
  const sent = friendRequests().filter((r) => r.fromEmail === me.email && r.status === "pending");
  sentRequestsListEl.innerHTML = "";
  sentRequestsDivider.hidden = sent.length === 0;
  sent.forEach((r) => {
    const li = document.createElement("li");
    li.className = "friend-row";
    const avatar = document.createElement("span");
    avatar.className = "friend-avatar";
    avatar.style.background = colorFor(r.toEmail);
    avatar.textContent = initials(r.toName);
    const name = document.createElement("span");
    name.className = "friend-name";
    name.textContent = r.toName;
    const cancelBtn = document.createElement("button");
    cancelBtn.className = "friend-remove-btn";
    cancelBtn.type = "button";
    cancelBtn.setAttribute("aria-label", `Cancel request to ${r.toName}`);
    cancelBtn.innerHTML = '<span class="material-icons-round">close</span>';
    cancelBtn.addEventListener("click", () => {
      saveFriendRequests(friendRequests().filter((x) => x.id !== r.id));
      renderSentRequests();
      renderFriendSearch(friendSearchInput.value);
    });
    li.append(avatar, name, cancelBtn);
    sentRequestsListEl.append(li);
  });
}

function renderFriendSearch(query) {
  friendSearchResultsEl.innerHTML = "";
  const q = query.trim().toLowerCase();
  if (!q) return;
  const friends = getFriends();
  const requests = friendRequests();
  const results = getRegisteredUsers()
    .filter((u) => u.email !== me.email && u.username.toLowerCase().includes(q) && !friends.some((f) => f.email === u.email))
    .slice(0, 6);
  if (!results.length) {
    const p = document.createElement("p");
    p.className = "search-empty";
    p.textContent = "No matching accounts.";
    friendSearchResultsEl.append(p);
    return;
  }
  results.forEach((u) => {
    const row = document.createElement("div");
    row.className = "friend-result";
    const avatar = document.createElement("span");
    avatar.className = "friend-avatar";
    avatar.style.background = colorFor(u.email);
    avatar.textContent = initials(u.username);
    const name = document.createElement("span");
    name.className = "friend-name";
    name.textContent = u.username;

    const incoming = requests.find((r) => r.fromEmail === u.email && r.toEmail === me.email && r.status === "pending");
    const sentByMe = requests.find((r) => r.fromEmail === me.email && r.toEmail === u.email && r.status === "pending");

    const btn = document.createElement("button");
    btn.className = "friend-add-btn";
    btn.type = "button";
    if (incoming) {
      btn.setAttribute("aria-label", `Confirm ${u.username}'s friend request`);
      btn.innerHTML = '<span class="material-icons-round">how_to_reg</span>';
      btn.addEventListener("click", () => sendOrAcceptRequest(u));
    } else if (sentByMe) {
      btn.disabled = true;
      btn.setAttribute("aria-label", "Request already sent");
      btn.innerHTML = '<span class="material-icons-round">schedule</span>';
    } else {
      btn.setAttribute("aria-label", `Add ${u.username} as a friend`);
      btn.innerHTML = '<span class="material-icons-round">person_add</span>';
      btn.addEventListener("click", () => sendOrAcceptRequest(u));
    }
    row.append(avatar, name, btn);
    friendSearchResultsEl.append(row);
  });
}
friendSearchInput.addEventListener("input", () => renderFriendSearch(friendSearchInput.value));

/* ---------- keep tabs live: another tab's message/assignment/room shows up without a refresh ---------- */
window.addEventListener("storage", (e) => {
  if (e.key === CHAT_KEY) renderMessages();
  if (e.key === ASSIGN_KEY) renderAssigned();
  if (e.key === ROOMS_KEY) { renderRoomList(); renderRoomHead(); }
  if (e.key === FRIEND_REQUESTS_KEY) { renderFriends(); renderSentRequests(); renderFriendSearch(friendSearchInput.value); }
});

/* ---------- init ---------- */
(function init() {
  const rooms = visibleRooms();
  currentRoomId = rooms[0] ? rooms[0].id : null;
  if (currentRoomId) joinCurrentRoom();
  renderRoomList();
  renderRoomHead();
  renderMessages();
  renderAssigned();
  renderFriends();
  renderSentRequests();
})();