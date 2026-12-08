/* Data layer, shared by the Dashboard and Tasks pages.
   A list looks like: { id, name, description }
   A task looks like: { id, listId, title, description, due, status, starred }
   Stored statuses: todo, doing, done. "overdue" is worked out, never stored. */

/* Longest task title, used by the Tasks form, the chat's assign form and addAssignedTask().
   If you change it, also change maxlength on #task-name-input (tasks.html) and #assign-title (rooms.html). */
const MAX_TASK_TITLE = 60;

const LISTS_KEY = "sz_lists";
const TASKS_KEY = "sz_tasks";

const STATUS_LABELS = {
  todo: "To do",
  doing: "In progress",
  done: "Done",
  overdue: "Overdue",
};

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// Scoped (not loadData/saveData) so every account gets its own lists and tasks —
// see storage.js: loadUserData/saveUserData suffix the key with the session's email.
function getLists() {
  return loadUserData(LISTS_KEY, []);
}

function saveLists(lists) {
  saveUserData(LISTS_KEY, lists);
}

function getTasks() {
  return loadUserData(TASKS_KEY, []);
}

function saveTasks(tasks) {
  saveUserData(TASKS_KEY, tasks);
}

/* Used by the chatroom's "Add to my tasks" button: drops a task into the
   current account's "Assigned to me" list, creating that list the first
   time it's needed. Returns the new task. */
function addAssignedTask({ title, description, due }) {
  const lists = getLists();
  let list = lists.find((l) => l.name === "Assigned to me");
  if (!list) {
    list = { id: makeId(), name: "Assigned to me", description: "Tasks teammates assigned you in chat." };
    lists.push(list);
    saveLists(lists);
  }
  const tasks = getTasks();
  const task = {
    id: makeId(),
    listId: list.id,
<<<<<<< HEAD
    title: title.slice(0, MAX_TASK_TITLE),
=======
<<<<<<< HEAD
    title: title.slice(0, MAX_TASK_TITLE),
=======
    title: title.slice(0, 16),
>>>>>>> 2b58959c56da86013f2e685bc50bc4ddb9e2a458
>>>>>>> 8cb8930ce5332beed72609fb064b1a697c0e34fe
    description: description || "",
    due: due || "",
    status: "todo",
    starred: false,
  };
  tasks.push(task);
  saveTasks(tasks);
  return task;
}

/* Today as YYYY-MM-DD in the user's own time zone. */
function todayISO() {
  return new Date().toLocaleDateString("en-CA");
}

/* dd/mm/yyyy, for display only — storage always keeps the ISO string. */
function formatDueDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/* The status to display: unfinished tasks past their due date are overdue. */
function getDisplayStatus(task) {
  const isLate = task.due && task.due < todayISO();
  return task.status !== "done" && isLate ? "overdue" : task.status;
}