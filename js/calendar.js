/* Calendar: a week view (Sunday to Saturday) of this account's tasks, laid out like Google Classroom's.
   Everything is derived live from the tasks the To do page already owns (tasks.js), so there is no
   calendar data of its own. Drag a task onto another day to change its due date.
   Wrapped in an IIFE so its names can't collide with other scripts' globals. */
(function () {
  const $ = (id) => document.getElementById(id);

  const gridEl = $("cal-grid");
  const rangeEl = $("cal-range");
  const filterEl = $("cal-filter");
  const hintEl = $("cal-hint");
  const dialog = $("task-dialog");

  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const STATUS_ORDER = { overdue: 0, doing: 1, todo: 2, done: 3 };

  let weekStart = startOfWeek(new Date());
  let listFilter = "all";
  let openedTask = null;

  // drag state: the chip being dragged is parked off-screen when the week flips under it, so the
  // browser's drag session isn't cancelled by its source disappearing
  const wrapEl = $("cal-wrap");
  const edgePrev = $("cal-edge-prev");
  const edgeNext = $("cal-edge-next");
  let dragChip = null;
  let dragTaskId = null;
  let edgeTimer = null;
  const EDGE_FIRST_DELAY = 450; // ms held on an edge before the first flip
  const EDGE_REPEAT_DELAY = 900; // ms between flips if you keep holding

  /* ---------- date helpers (all local time) ---------- */
  function startOfWeek(date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() - d.getDay());
    return d;
  }
  function addDays(date, n) {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
  }
  const isoOf = (date) => date.toLocaleDateString("en-CA"); // YYYY-MM-DD, same format tasks store
  function rangeLabel(start) {
    const end = addDays(start, 6);
    const sameYear = start.getFullYear() === end.getFullYear();
    const fmt = (d, withYear) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}) });
    return `${fmt(start, !sameYear)} \u2013 ${fmt(end, true)}`;
  }

  function toast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove("show"), 2400);
  }

  function closeDialog() {
    if (!dialog.open) return;
    const finish = () => { dialog.classList.remove("closing"); dialog.close(); };
    if (motionIsReduced()) return finish();
    dialog.classList.add("closing");
    dialog.addEventListener("animationend", finish, { once: true });
  }

  /* ---------- list filter ---------- */
  function renderFilter(lists) {
    if (listFilter !== "all" && !lists.some((l) => l.id === listFilter)) listFilter = "all";
    filterEl.replaceChildren();
    const all = new Option("All lists", "all");
    filterEl.append(all);
    lists.forEach((l) => filterEl.append(new Option(l.name, l.id)));
    filterEl.value = listFilter;
  }

  /* ---------- task chip ---------- */
  function createChip(task, listName) {
    const status = getDisplayStatus(task);
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "cal-chip";
    chip.dataset.status = status;
    chip.draggable = true;
    chip.setAttribute("aria-label", `${task.title}, ${STATUS_LABELS[status]}, in ${listName}`);

    const title = document.createElement("span");
    title.className = "cal-chip-title";
    title.textContent = task.title;
    const list = document.createElement("span");
    list.className = "cal-chip-list";
    list.textContent = listName;
    chip.append(title, list);

    chip.addEventListener("click", () => openTask(task.id));
    chip.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("text/plain", task.id);
      e.dataTransfer.effectAllowed = "move";
      dragChip = chip;
      dragTaskId = task.id;
      // add the class after the browser has taken its drag image of the chip
      requestAnimationFrame(() => { chip.classList.add("dragging"); wrapEl.classList.add("is-dragging"); });
    });
    chip.addEventListener("dragend", endDrag);
    return chip;
  }

  function endDrag() {
    stopEdge();
    wrapEl.classList.remove("is-dragging");
    gridEl.querySelectorAll(".drag-over").forEach((d) => d.classList.remove("drag-over"));
    if (dragChip) {
      dragChip.classList.remove("dragging");
      if (dragChip.classList.contains("parked")) dragChip.remove(); // the off-screen copy, if the week flipped
    }
    dragChip = null;
    dragTaskId = null;
  }

  /* ---------- hold a dragged task on an edge to change weeks ---------- */
  function stopEdge() {
    clearTimeout(edgeTimer);
    edgeTimer = null;
    edgePrev.classList.remove("hot");
    edgeNext.classList.remove("hot");
  }
  function startEdge(zone, dir) {
    if (edgeTimer) return;
    zone.classList.add("hot");
    const flip = () => {
      weekStart = addDays(weekStart, 7 * dir);
      render();
      edgeTimer = setTimeout(flip, EDGE_REPEAT_DELAY);
    };
    edgeTimer = setTimeout(flip, EDGE_FIRST_DELAY);
  }
  [[edgePrev, -1], [edgeNext, 1]].forEach(([zone, dir]) => {
    zone.addEventListener("dragover", (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; startEdge(zone, dir); });
    zone.addEventListener("dragleave", (e) => { if (!zone.contains(e.relatedTarget)) stopEdge(); });
    zone.addEventListener("drop", (e) => { e.preventDefault(); stopEdge(); }); // not a day: nothing to move yet
  });
  // safety net: the chip can be gone by the time the drag ends, so also clean up at the document
  document.addEventListener("dragend", endDrag);
  document.addEventListener("drop", () => setTimeout(endDrag, 0));

  /* ---------- week grid ---------- */
  function render() {
    const lists = getLists();
    const listNames = Object.fromEntries(lists.map((l) => [l.id, l.name]));
    renderFilter(lists);

    const tasks = getTasks().filter((t) => t.due && (listFilter === "all" || t.listId === listFilter));
    const todayIso = todayISO();
    let shown = 0;

    rangeEl.textContent = rangeLabel(weekStart);
    // keep the chip that's mid-drag alive (parked, invisible) while the grid is rebuilt
    if (dragChip && gridEl.contains(dragChip)) { dragChip.classList.add("parked"); document.body.append(dragChip); }
    gridEl.replaceChildren();

    for (let i = 0; i < 7; i++) {
      const date = addDays(weekStart, i);
      const iso = isoOf(date);

      const col = document.createElement("div");
      col.className = "cal-day" + (iso === todayIso ? " is-today" : "");
      col.dataset.date = iso;

      const head = document.createElement("div");
      head.className = "cal-day-head";
      const dow = document.createElement("span");
      dow.className = "cal-dow";
      dow.textContent = DAY_NAMES[date.getDay()];
      const num = document.createElement("span");
      num.className = "cal-num";
      num.textContent = String(date.getDate());
      if (iso === todayIso) num.setAttribute("aria-label", `Today, ${date.getDate()}`);
      head.append(dow, num);

      const body = document.createElement("div");
      body.className = "cal-day-body";
      tasks
        .filter((t) => t.due === iso)
        .sort((a, b) => STATUS_ORDER[getDisplayStatus(a)] - STATUS_ORDER[getDisplayStatus(b)] || a.title.localeCompare(b.title))
        .forEach((t) => { body.append(createChip(t, listNames[t.listId] || "No list")); shown++; });

      col.addEventListener("dragover", (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; col.classList.add("drag-over"); });
      col.addEventListener("dragleave", (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove("drag-over"); });
      col.addEventListener("drop", (e) => {
        e.preventDefault();
        col.classList.remove("drag-over");
        moveTask(e.dataTransfer.getData("text/plain") || dragTaskId, iso);
      });

      col.append(head, body);
      gridEl.append(col);
    }
    hintEl.hidden = shown > 0;
  }

  function moveTask(taskId, newIso) {
    const all = getTasks();
    const task = all.find((t) => t.id === taskId);
    if (!task || task.due === newIso) return;
    task.due = newIso;
    saveTasks(all);
    render();
    toast(`Moved "${task.title}" to ${formatDueDate(newIso)}`);
  }

  /* ---------- task details ---------- */
  function openTask(taskId) {
    const task = getTasks().find((t) => t.id === taskId);
    if (!task) return;
    openedTask = task;
    const status = getDisplayStatus(task);
    const list = getLists().find((l) => l.id === task.listId);

    $("task-dialog-title").textContent = task.title;
    const pill = $("task-dialog-status");
    pill.dataset.status = status;
    pill.textContent = STATUS_LABELS[status];
    $("task-dialog-meta").textContent = `${list ? list.name : "No list"} \u00B7 Due ${formatDueDate(task.due)}`;
    const desc = $("task-dialog-desc");
    desc.textContent = task.description || "No description.";
    desc.style.color = task.description ? "" : "var(--muted)";
    dialog.showModal();
  }

  $("task-dialog-close").addEventListener("click", closeDialog);
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); closeDialog(); });
  dialog.addEventListener("click", (e) => { if (e.target === dialog) closeDialog(); }); // click the backdrop
  $("task-dialog-open").addEventListener("click", () => {
    if (!openedTask) return;
    // the To do page opens on whichever list was last selected, so point it at this task's list
    try { localStorage.setItem(scopedKey("sz_selected_list"), openedTask.listId); } catch (e) {}
    window.location.href = "tasks.html";
  });

  /* ---------- navigation ---------- */
  $("cal-prev").addEventListener("click", () => { weekStart = addDays(weekStart, -7); render(); });
  $("cal-next").addEventListener("click", () => { weekStart = addDays(weekStart, 7); render(); });
  $("cal-today").addEventListener("click", () => { weekStart = startOfWeek(new Date()); render(); });
  filterEl.addEventListener("change", () => { listFilter = filterEl.value; render(); });

  // another tab edited tasks or lists
  window.addEventListener("storage", (e) => {
    if (e.key && (e.key.startsWith("sz_tasks__") || e.key.startsWith("sz_lists__"))) render();
  });

  render();
})();