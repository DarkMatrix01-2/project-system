/* Safe wrappers around localStorage. Load this file first on every page. */

function loadData(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (error) {
    return fallback; // storage blocked or data corrupted
  }
}

function saveData(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn("Could not save", key, error);
  }
}

/* =========================================================
   Bug fix 1: per-tab sessions.
   The logged-in account now lives in sessionStorage, which is
   private to each browser tab, instead of localStorage, which
   every tab on the site shares. Logging in as a second account
   in another tab no longer switches the first tab's account.
   login.js writes this key on sign in; ui.js reads it for the
   top bar and clears it on logout.
   ========================================================= */
const SESSION_KEY = "stackzen_session";
const USERS_KEY = "stackzen_users";

function getSession() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY));
  } catch (error) {
    return null;
  }
}

function getRegisteredUsers() {
  return loadData(USERS_KEY, []);
}

/* =========================================================
   Bug fix 2: per-account storage.
   sz_lists / sz_tasks used to be one global key, so every
   account on this device shared the same task manager. Each
   key is now suffixed with the logged-in account's email, so
   every account gets its own lists and tasks. Data saved
   while logged out (no session) falls back to a shared
   "guest" bucket.
   ========================================================= */
function scopedKey(baseKey) {
  const session = getSession();
  const owner = session && session.email ? session.email : "guest";
  return `${baseKey}__${owner}`;
}

function loadUserData(baseKey, fallback) {
  return loadData(scopedKey(baseKey), fallback);
}

function saveUserData(baseKey, value) {
  saveData(scopedKey(baseKey), value);
}

/* Same idea as loadUserData/saveUserData, but for an explicit account rather
   than the one currently logged in -- needed when accepting a friend request
   has to add "me" to the OTHER person's friends list too. */
function loadDataForUser(baseKey, email, fallback) {
  return loadData(`${baseKey}__${email}`, fallback);
}
function saveDataForUser(baseKey, email, value) {
  saveData(`${baseKey}__${email}`, value);
}

/* =========================================================
   Friend requests: global/shared, like chat -- this is how an
   add-friend click from one account's tab shows up as a request
   the other account can accept or decline.
   [ {id, fromEmail, fromName, toEmail, toName, status: "pending"} ]
   ========================================================= */
const FRIEND_REQUESTS_KEY = "sz_friend_requests";

function getFriendRequests() {
  return loadData(FRIEND_REQUESTS_KEY, []);
}
function saveFriendRequests(list) {
  saveData(FRIEND_REQUESTS_KEY, list);
<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
}

/* =========================================================
   Settings (Settings page). Per-account, like tasks: the key is
   suffixed with the logged-in email. Appearance choices (theme,
   accent, sidebar, motion) are per-DEVICE instead -- see theme.js
   and ui.js -- because they should apply before anyone logs in.
   ========================================================= */
const SETTINGS_KEY = "sz_settings";
const DEFAULT_SETTINGS = {
  notif: { mentions: true, assignments: true, friendRequests: true, deadlines: true },
  deadlineDays: 2, // how many days ahead a task counts as "due soon"
};

function getSettings() {
  const saved = loadUserData(SETTINGS_KEY, {}) || {};
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    notif: { ...DEFAULT_SETTINGS.notif, ...(saved.notif || {}) },
  };
}

function saveSettings(settings) {
  saveUserData(SETTINGS_KEY, settings);
  // lets the notification bell on the same page re-render straight away
  document.dispatchEvent(new CustomEvent("stackzen:settingschange"));
}

/* =========================================================
   Accounts used in THIS tab (for "Switch to another account").
   Lives in sessionStorage like the session itself, so it is private
   to the tab: a brand-new tab starts with none saved. Only emails are
   stored -- names are looked up at display time so a rename can't
   leave a stale entry -- and no passwords ever.
   ========================================================= */
const TAB_ACCOUNTS_KEY = "stackzen_tab_accounts";

function getTabAccounts() {
  try {
    const list = JSON.parse(sessionStorage.getItem(TAB_ACCOUNTS_KEY));
    return Array.isArray(list) ? list : [];
  } catch (error) {
    return [];
  }
}
function setTabAccounts(list) {
  try { sessionStorage.setItem(TAB_ACCOUNTS_KEY, JSON.stringify(list)); } catch (error) {}
}
function rememberTabAccount(email) {
  const list = getTabAccounts();
  if (email && !list.includes(email)) setTabAccounts([...list, email]);
}
function forgetTabAccount(email) {
  setTabAccounts(getTabAccounts().filter((e) => e !== email));
<<<<<<< HEAD
=======
=======
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
}