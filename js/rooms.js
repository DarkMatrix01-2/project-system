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
<<<<<<< HEAD
// Plain text + @mentions (used for the stretches of a message that are not links).
function appendWithMentions(container, text, names) {
  if (!text) return;
=======
<<<<<<< HEAD
// Plain text + @mentions (used for the stretches of a message that are not links).
function appendWithMentions(container, text, names) {
  if (!text) return;
=======
function renderMessageText(container, text) {
  const room = currentRoom();
  const names = room ? memberDetails(room).map((m) => m.username) : [];
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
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

<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
/* ---------- links ----------
   Anything starting with http://, https:// or www. becomes a clickable link.
   Only http/https are accepted (so javascript: and data: links can never be made),
   and links open in a new tab with rel="noopener noreferrer". Built with DOM nodes,
   never innerHTML, so message text can't inject HTML. */
const URL_SOURCE = "\\b(?:https?:\\/\\/|www\\.)[^\\s<>\"']+";

function makeLink(raw) {
  const href = /^www\./i.test(raw) ? "https://" + raw : raw;
  let parsed;
  try { parsed = new URL(href); } catch (error) { return null; }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (!parsed.hostname.includes(".") && parsed.hostname !== "localhost") return null;
  const a = document.createElement("a");
  a.className = "msg-link";
  a.href = parsed.href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.title = parsed.href;
  a.textContent = raw;
  return a;
}

function renderMessageText(container, text) {
  const room = currentRoom();
  const names = room ? memberDetails(room).map((m) => m.username) : [];
  const urlPattern = new RegExp(URL_SOURCE, "gi");
  let last = 0;
  let match;
  while ((match = urlPattern.exec(text))) {
    const raw = match[0].replace(/[.,!?;:)\]}]+$/, ""); // "see https://x.com." should not swallow the dot
    const link = makeLink(raw);
    if (!link) continue;
    appendWithMentions(container, text.slice(last, match.index), names);
    container.append(link);
    last = match.index + raw.length;
  }
  appendWithMentions(container, text.slice(last), names);
}

<<<<<<< HEAD
=======
=======
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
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

<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
  body.append(head);
  if (msg.text) {
    const bubble = document.createElement("div");
    bubble.className = "m-bubble";
    renderMessageText(bubble, msg.text);
    body.append(bubble);
  }
  if (msg.attachment) body.append(createAttachmentEl(msg.attachment));
<<<<<<< HEAD
=======
=======
  const bubble = document.createElement("div");
  bubble.className = "m-bubble";
  renderMessageText(bubble, msg.text);

  body.append(head, bubble);
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe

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
<<<<<<< HEAD
  (chat[id] || []).forEach((m) => { if (m.attachment) removeFileData(m.attachment.id); }); // free the storage
=======
<<<<<<< HEAD
  (chat[id] || []).forEach((m) => { if (m.attachment) removeFileData(m.attachment.id); }); // free the storage
=======
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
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

<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
/* =========================================================
   File sharing
   The browser only gives us ~5 MB of localStorage for the WHOLE site, so:
   - each file is stored under its own key (sz_file__<id>) and the chat message just
     points to it -- the chat list stays small and fast;
   - files are capped at 1 MB, and photos are shrunk automatically before that check;
   - if the browser says storage is full, the user gets a clear message (nothing breaks).
   ========================================================= */
const FILE_KEY_PREFIX = "sz_file__";
const MAX_FILE_BYTES = 1024 * 1024;          // per file, after any image shrinking
const MAX_IMAGE_INPUT_BYTES = 15 * 1024 * 1024; // photos bigger than this aren't even attempted
const COMPRESS_OVER_BYTES = 300 * 1024;      // shrink pictures larger than this
const MAX_IMAGE_SIDE = 1280;                 // px
const SHRINKABLE_TYPES = ["image/png", "image/jpeg", "image/webp"]; // not gif: it would lose its animation
const BLOCKED_EXTENSIONS = ["exe", "bat", "cmd", "com", "msi", "scr", "vbs", "ps1", "jar", "apk", "dll"];

const attachBtn = $("attach-btn");
const fileInput = $("file-input");
const attachPreview = $("attach-preview");
const attachStatus = $("attach-status");
const imageDialog = $("image-dialog");
const imageDialogImg = $("image-dialog-img");

let pendingFile = null; // { name, type, size, dataUrl } -- chosen but not sent yet
let statusTimer = null;

function trySave(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch (error) { return false; } // quota exceeded or storage blocked
}
function removeFileData(fileId) {
  try { localStorage.removeItem(FILE_KEY_PREFIX + fileId); } catch (error) {}
}

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
function extensionOf(name) {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}
function fileIcon(name, type) {
  const ext = extensionOf(name);
  if ((type || "").startsWith("image/")) return "image";
  if (ext === "pdf") return "picture_as_pdf";
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) return "archive";
  if (["doc", "docx", "txt", "md", "rtf", "odt"].includes(ext)) return "description";
  if (["xls", "xlsx", "csv"].includes(ext)) return "table_chart";
  if (["ppt", "pptx"].includes(ext)) return "slideshow";
  if (["js", "ts", "py", "java", "c", "cpp", "cs", "html", "css", "json", "php", "sql", "sh"].includes(ext)) return "code";
  return "insert_drive_file";
}
// Only these image types are ever drawn as pictures (SVG is deliberately left out).
function isPreviewDataUrl(url) {
  return typeof url === "string" && /^data:image\/(png|jpeg|gif|webp);base64,/i.test(url);
}
function iconEl(name) {
  const icon = document.createElement("span");
  icon.className = "material-icons-round";
  icon.textContent = name;
  return icon;
}

function showAttachStatus(message) {
  attachStatus.textContent = message;
  attachStatus.hidden = false;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(clearAttachStatus, 7000);
}
function clearAttachStatus() {
  clearTimeout(statusTimer);
  attachStatus.hidden = true;
  attachStatus.textContent = "";
}

/* ---- composer: the "file waiting to be sent" chip ---- */
function renderPending() {
  attachPreview.replaceChildren();
  if (!pendingFile) { attachPreview.hidden = true; return; }

  if (isPreviewDataUrl(pendingFile.dataUrl)) {
    const thumb = document.createElement("img");
    thumb.className = "attach-thumb";
    thumb.src = pendingFile.dataUrl;
    thumb.alt = "";
    attachPreview.append(thumb);
  } else {
    attachPreview.append(iconEl(fileIcon(pendingFile.name, pendingFile.type)));
  }
  const meta = document.createElement("span");
  meta.className = "attach-meta";
  const name = document.createElement("span");
  name.className = "attach-name";
  name.textContent = pendingFile.name;
  const size = document.createElement("span");
  size.className = "attach-size";
  size.textContent = formatBytes(pendingFile.size);
  meta.append(name, size);

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "attach-remove";
  remove.setAttribute("aria-label", "Remove attachment");
  remove.append(iconEl("close"));
  remove.addEventListener("click", clearPending);

  attachPreview.append(meta, remove);
  attachPreview.hidden = false;
}
function clearPending() {
  pendingFile = null;
  renderPending();
}

/* ---- shrink big pictures so they fit in localStorage ---- */
function shrinkImage(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff"; // JPEG has no transparency
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => resolve(blob && blob.size < file.size ? blob : null), "image/jpeg", 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}

function readAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/* ---- picking a file (button, drag-and-drop, or pasting a screenshot) ---- */
async function handleFile(file) {
  clearAttachStatus();
  if (!file) return;
  if (!currentRoomId) { showAttachStatus("Create or join a room first."); return; }

  const ext = extensionOf(file.name);
  if (BLOCKED_EXTENSIONS.includes(ext)) { showAttachStatus(`".${ext}" files can't be shared here.`); return; }
  if (file.size === 0) { showAttachStatus("That file is empty."); return; }

  const shrinkable = SHRINKABLE_TYPES.includes(file.type);
  if (!shrinkable && file.size > MAX_FILE_BYTES) {
    showAttachStatus(`${file.name} is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_FILE_BYTES)} per file.`);
    return;
  }
  if (shrinkable && file.size > MAX_IMAGE_INPUT_BYTES) {
    showAttachStatus(`${file.name} is too large (${formatBytes(file.size)}).`);
    return;
  }

  let blob = file;
  let name = file.name.slice(-120);
  let type = file.type || "application/octet-stream";
  if (shrinkable && file.size > COMPRESS_OVER_BYTES) {
    const smaller = await shrinkImage(file);
    if (smaller) {
      blob = smaller;
      type = "image/jpeg";
      name = name.replace(/\.[^.]+$/, "") + ".jpg";
    }
  }
  if (blob.size > MAX_FILE_BYTES) {
    showAttachStatus(`${file.name} is still ${formatBytes(blob.size)} after shrinking. The limit is ${formatBytes(MAX_FILE_BYTES)}.`);
    return;
  }

  try {
    pendingFile = { name, type, size: blob.size, dataUrl: await readAsDataUrl(blob) };
  } catch (error) {
    showAttachStatus("Couldn't read that file.");
    return;
  }
  renderPending();
  messageInput.focus();
}

attachBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  const file = fileInput.files[0];
  fileInput.value = ""; // lets the same file be picked again later
  handleFile(file);
});

// drag a file onto the chat
const dropZone = chatForm.parentElement;
const dragHasFiles = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files");
["dragenter", "dragover"].forEach((type) => dropZone.addEventListener(type, (e) => {
  if (!dragHasFiles(e)) return;
  e.preventDefault();
  dropZone.classList.add("chat-drop-active");
}));
dropZone.addEventListener("dragleave", (e) => {
  if (!dropZone.contains(e.relatedTarget)) dropZone.classList.remove("chat-drop-active");
});
dropZone.addEventListener("drop", (e) => {
  dropZone.classList.remove("chat-drop-active");
  if (!dragHasFiles(e)) return;
  e.preventDefault();
  if (e.dataTransfer.files.length > 1) showAttachStatus("One file per message -- using the first one.");
  handleFile(e.dataTransfer.files[0]);
});

// paste a screenshot / copied file straight into the message box
messageInput.addEventListener("paste", (e) => {
  const file = e.clipboardData && e.clipboardData.files && e.clipboardData.files[0];
  if (!file) return; // normal text paste
  e.preventDefault();
  handleFile(file);
});

/* ---- showing a shared file inside a message ---- */
async function downloadAttachment(att, dataUrl) {
  let href = dataUrl;
  let objectUrl = null;
  try { // a blob URL downloads more reliably than a huge data: URL
    objectUrl = URL.createObjectURL(await (await fetch(dataUrl)).blob());
    href = objectUrl;
  } catch (error) {}
  const a = document.createElement("a");
  a.href = href;
  a.download = att.name;
  document.body.append(a);
  a.click();
  a.remove();
  if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
}

let imageDialogCurrent = null;
function openImagePreview(att, dataUrl) {
  imageDialogCurrent = { att, dataUrl };
  $("image-dialog-name").textContent = att.name;
  imageDialogImg.src = dataUrl;
  imageDialogImg.alt = att.name;
  imageDialog.showModal();
}
$("image-dialog-close").addEventListener("click", () => closeDialog(imageDialog));
$("image-dialog-download").addEventListener("click", () => {
  if (imageDialogCurrent) downloadAttachment(imageDialogCurrent.att, imageDialogCurrent.dataUrl);
});
imageDialog.addEventListener("cancel", (e) => { e.preventDefault(); closeDialog(imageDialog); });
imageDialog.addEventListener("click", (e) => { if (e.target === imageDialog) closeDialog(imageDialog); });

function createAttachmentEl(att) {
  const wrap = document.createElement("div");
  wrap.className = "attachment";
  const dataUrl = loadData(FILE_KEY_PREFIX + att.id, null);

  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
    const missing = document.createElement("p");
    missing.className = "attach-missing";
    missing.append(iconEl("error_outline"), `${att.name} is no longer available`);
    wrap.append(missing);
    return wrap;
  }

  if (isPreviewDataUrl(dataUrl)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "attach-img-btn";
    btn.setAttribute("aria-label", `View picture ${att.name}`);
    const img = document.createElement("img");
    img.className = "attach-img";
    img.src = dataUrl;
    img.alt = att.name;
    img.loading = "lazy";
    btn.append(img);
    btn.addEventListener("click", () => openImagePreview(att, dataUrl));
    const caption = document.createElement("p");
    caption.className = "attach-caption";
    caption.textContent = `${att.name} \u00b7 ${formatBytes(att.size)}`;
    wrap.append(btn, caption);
    return wrap;
  }

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "attach-file";
  btn.setAttribute("aria-label", `Download ${att.name}`);
  const meta = document.createElement("span");
  meta.className = "attach-meta";
  const name = document.createElement("span");
  name.className = "attach-name";
  name.textContent = att.name;
  const size = document.createElement("span");
  size.className = "attach-size";
  size.textContent = formatBytes(att.size);
  meta.append(name, size);
  btn.append(iconEl(fileIcon(att.name, att.type)), meta, iconEl("download"));
  btn.addEventListener("click", () => downloadAttachment(att, dataUrl));
  wrap.append(btn);
  return wrap;
}

/* ---------- sending a message (text, a link, a file, or text + file) ---------- */
function sendMessage(event) {
  event.preventDefault();
  const text = messageInput.value.trim();
  if ((!text && !pendingFile) || !currentRoomId) return;
  clearAttachStatus();

  const message = { id: makeId(), fromEmail: me.email, fromName: me.name, text, time: new Date().toISOString() };

  let fileId = null;
  if (pendingFile) {
    fileId = makeId();
    // the file goes in its own key FIRST, so the other tab can already read it when the message arrives
    if (!trySave(FILE_KEY_PREFIX + fileId, pendingFile.dataUrl)) {
      showAttachStatus("Not enough browser storage left for this file. Try a smaller one, or delete a room that has old files.");
      return;
    }
    message.attachment = { id: fileId, name: pendingFile.name, type: pendingFile.type, size: pendingFile.size };
  }

  const chat = getChat();
  chat[currentRoomId] = [...(chat[currentRoomId] || []), message];
  if (!trySave(CHAT_KEY, chat)) {
    if (fileId) removeFileData(fileId); // don't leave an orphaned file behind
    showAttachStatus("Couldn't send -- the browser's storage is full.");
    return;
  }
  chatForm.reset();
  clearPending();
<<<<<<< HEAD
=======
=======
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
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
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