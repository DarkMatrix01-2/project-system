/* Notepad page.
   - Notes live in localStorage under sz_notes__<email>, so every account has its own (see storage.js).
   - Everything is saved automatically a moment after you stop typing, and again when you
     switch notes, switch tabs or close the page, so nothing is lost.
   - All text is put on the page with .value / textContent, never innerHTML. */
(function () {
  "use strict";

  const NOTES_KEY = "sz_notes";      // [{ id, title, body, pinned, createdAt, updatedAt }]
  const OPEN_KEY = "sz_notes_open";  // id of the note that was open last
  const MAX_TITLE = 80;
  const MAX_BODY = 20000;            // characters per note
  const SAVE_DELAY = 500;            // ms of quiet typing before an auto-save

  const $ = (id) => document.getElementById(id);
  const layout = $("notes-layout");
  const noteNav = $("note-nav");
  const searchInput = $("notes-search");
  const emptyHint = $("notes-empty");
  const editor = $("note-editor");
  const placeholder = $("note-placeholder");
  const titleInput = $("note-title");
  const bodyInput = $("note-body");
  const statusEl = $("note-status");
  const countEl = $("note-count");
  const editedEl = $("note-edited");
  const pinBtn = $("note-pin");

  titleInput.maxLength = MAX_TITLE;
  bodyInput.maxLength = MAX_BODY;

  let notes = [];
  let openId = null;
  let dirty = false;       // typed since the last save
  let saveTimer = null;
  let toastTimer = null;

  /* ---------------- storage ---------------- */

  function readNotes() {
    const raw = loadUserData(NOTES_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((n) => n && typeof n.id === "string")
      .map((n) => ({
        id: n.id,
        title: typeof n.title === "string" ? n.title : "",
        body: typeof n.body === "string" ? n.body : "",
        pinned: !!n.pinned,
        createdAt: n.createdAt || n.updatedAt || new Date().toISOString(),
        updatedAt: n.updatedAt || n.createdAt || new Date().toISOString(),
      }));
  }

  // saveUserData() swallows quota errors, so write directly to know whether it worked.
  function writeNotes() {
    try {
      localStorage.setItem(scopedKey(NOTES_KEY), JSON.stringify(notes));
      return true;
    } catch (error) {
      return false; // storage full or blocked
    }
  }

  function makeNoteId() {
    return "n_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /* ---------------- small helpers ---------------- */

  function toast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function formatWhen(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return "";
    const diff = Date.now() - d.getTime();
    if (diff < 60 * 1000) return "Just now";
    if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} min ago`;
    const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const today = new Date();
    if (d.toDateString() === today.toDateString()) return `Today, ${time}`;
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
    const opts = { month: "short", day: "numeric" };
    if (d.getFullYear() !== today.getFullYear()) opts.year = "numeric";
    return d.toLocaleDateString([], opts);
  }

  function countWords(text) {
    const t = text.trim();
    return t ? t.split(/\s+/).length : 0;
  }

  function iconEl(name, className) {
    const span = document.createElement("span");
    span.className = "material-icons-round" + (className ? " " + className : "");
    span.textContent = name;
    return span;
  }

  function currentNote() {
    return notes.find((n) => n.id === openId) || null;
  }

  function sortedNotes() {
    return [...notes].sort((a, b) =>
      (b.pinned - a.pinned) || (new Date(b.updatedAt) - new Date(a.updatedAt)));
  }

  /* ---------------- saving ---------------- */

  function setStatus(text, isError) {
    statusEl.textContent = text;
    statusEl.classList.toggle("error", !!isError);
  }

  function scheduleSave() {
    dirty = true;
    setStatus("Saving...");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, SAVE_DELAY);
    updateFooter(); // word count updates as you type
  }

  // Copy what is in the editor into the note and write it to storage.
  function flush() {
    clearTimeout(saveTimer);
    const note = currentNote();
    if (!note || !dirty) return true;
    note.title = titleInput.value;
    note.body = bodyInput.value;
    note.updatedAt = new Date().toISOString();
    if (writeNotes()) {
      dirty = false;
      setStatus("All changes saved");
      updateFooter();
      renderList();
      return true;
    }
    setStatus("Couldn't save - browser storage is full", true);
    return false; // stays dirty so the next edit / Ctrl+S tries again
  }

  /* ---------------- list ---------------- */

  function renderList() {
    const query = searchInput.value.trim().toLowerCase();
    const visible = sortedNotes().filter((n) =>
      !query || n.title.toLowerCase().includes(query) || n.body.toLowerCase().includes(query));

    noteNav.replaceChildren();
    visible.forEach((note) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "note-item" + (note.id === openId ? " active" : "");
      if (note.id === openId) btn.setAttribute("aria-current", "true");

      const top = document.createElement("span");
      top.className = "note-item-top";
      const title = document.createElement("span");
      title.className = "note-item-title";
      title.textContent = note.title.trim() || "Untitled note";
      top.append(title);
      if (note.pinned) {
        const pin = iconEl("push_pin", "pin-mark");
        pin.setAttribute("aria-label", "Pinned");
        top.append(pin);
      }

      const snippet = document.createElement("span");
      snippet.className = "note-item-snippet";
      snippet.textContent = note.body.replace(/\s+/g, " ").trim().slice(0, 90) || "No additional text";

      const date = document.createElement("span");
      date.className = "note-item-date";
      date.textContent = formatWhen(note.updatedAt);

      btn.append(top, snippet, date);
      btn.addEventListener("click", () => openNote(note.id));
      li.append(btn);
      noteNav.append(li);
    });

    if (!notes.length) {
      emptyHint.textContent = "No notes yet. Press \"New note\" to write your first one.";
    } else if (!visible.length) {
      emptyHint.textContent = "No notes match your search.";
    } else {
      emptyHint.textContent = "";
    }
    emptyHint.hidden = !emptyHint.textContent;
  }

  /* ---------------- editor ---------------- */

  function updateFooter() {
    const body = bodyInput.value;
    const words = countWords(body);
    countEl.textContent =
      `${words} ${words === 1 ? "word" : "words"} \u00b7 ${body.length.toLocaleString()} / ${MAX_BODY.toLocaleString()} characters`;
    const note = currentNote();
    editedEl.textContent = note ? `Edited ${formatWhen(note.updatedAt)}` : "";
  }

  function showEditor(note) {
    titleInput.value = note.title;
    bodyInput.value = note.body;
    pinBtn.classList.toggle("on", note.pinned);
    pinBtn.setAttribute("aria-pressed", String(note.pinned));
    pinBtn.setAttribute("aria-label", note.pinned ? "Unpin note" : "Pin note");
    pinBtn.title = note.pinned ? "Unpin" : "Pin to top";
    editor.hidden = false;
    placeholder.hidden = true;
    layout.classList.add("editing");
    setStatus("All changes saved");
    updateFooter();
  }

  function showPlaceholder() {
    openId = null;
    dirty = false;
    editor.hidden = true;
    placeholder.hidden = false;
    layout.classList.remove("editing");
    saveUserData(OPEN_KEY, null);
  }

  // A note that was opened but never typed in is thrown away rather than left as clutter.
  function discardIfEmpty(id) {
    const note = notes.find((n) => n.id === id);
    if (note && !note.title.trim() && !note.body.trim()) {
      notes = notes.filter((n) => n.id !== id);
      writeNotes();
    }
  }

  function leaveCurrent() {
    if (!openId) return true;
    const ok = flush();
    if (ok) discardIfEmpty(openId);
    return ok;
  }

  function openNote(id, opts) {
    if (id !== openId && !leaveCurrent()) {
      toast("Couldn't save this note, so it stays open.");
      return;
    }
    const note = notes.find((n) => n.id === id);
    if (!note) return;
    openId = id;
    dirty = false;
    saveUserData(OPEN_KEY, id);
    showEditor(note);
    renderList();
    if (opts && opts.focus) titleInput.focus();
  }

  function newNote() {
    if (!leaveCurrent()) { toast("Couldn't save this note, so it stays open."); return; }
    searchInput.value = ""; // otherwise the new note would be hidden by the search filter
    const now = new Date().toISOString();
    const note = { id: makeNoteId(), title: "", body: "", pinned: false, createdAt: now, updatedAt: now };
    notes.unshift(note);
    if (!writeNotes()) {
      notes = notes.filter((n) => n.id !== note.id);
      toast("Browser storage is full. Delete something and try again.");
      renderList();
      return;
    }
    openNote(note.id, { focus: true });
  }

  function closeEditor() { // phone "back" button
    if (!leaveCurrent()) { toast("Couldn't save this note, so it stays open."); return; }
    showPlaceholder();
    renderList();
  }

  function togglePin() {
    const note = currentNote();
    if (!note) return;
    flush();
    note.pinned = !note.pinned;
    if (!writeNotes()) { note.pinned = !note.pinned; toast("Couldn't save - browser storage is full."); return; }
    showEditor(note);
    renderList();
    toast(note.pinned ? "Pinned to the top" : "Unpinned");
  }

  function deleteNote() {
    const note = currentNote();
    if (!note) return;
    const name = note.title.trim() || "Untitled note";
    szConfirm(`Delete "${name}"?`, () => {
      const id = note.id;
      clearTimeout(saveTimer);
      dirty = false;
      notes = notes.filter((n) => n.id !== id);
      writeNotes();
      showPlaceholder();
      renderList();
      if (matchMedia("(min-width: 901px)").matches && notes.length) openNote(sortedNotes()[0].id);
      toast("Note deleted");
    }, { detail: "This can't be undone." });
  }

  function noteAsText() {
    const t = titleInput.value.trim();
    return (t ? t + "\n\n" : "") + bodyInput.value;
  }

  function copyNote() {
    const text = noteAsText();
    const fallback = () => {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.append(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (error) {}
      ta.remove();
      toast(ok ? "Copied to clipboard" : "Couldn't copy");
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast("Copied to clipboard"), fallback);
    } else {
      fallback();
    }
  }

  function downloadNote() {
    const name = (titleInput.value.trim() || "note").replace(/[\\/:*?"<>|]+/g, "-").slice(0, 60).trim() || "note";
    const url = URL.createObjectURL(new Blob([noteAsText()], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name + ".txt";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    toast(`Downloaded ${name}.txt`);
  }

  /* ---------------- events ---------------- */

  $("new-note-btn").addEventListener("click", newNote);
  $("note-new-inline").addEventListener("click", newNote);
  $("note-back").addEventListener("click", closeEditor);
  pinBtn.addEventListener("click", togglePin);
  $("note-copy").addEventListener("click", copyNote);
  $("note-download").addEventListener("click", downloadNote);
  $("note-delete").addEventListener("click", deleteNote);
  titleInput.addEventListener("input", scheduleSave);
  bodyInput.addEventListener("input", scheduleSave);
  searchInput.addEventListener("input", renderList);

  titleInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); bodyInput.focus(); } // Enter in the title jumps to the text
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && openId) {
      e.preventDefault();
      if (flush()) toast("Saved");
    }
  });

  // Never lose typing: save when the tab is hidden or the page is closed.
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
  window.addEventListener("pagehide", flush);

  // Same account open in another tab: pick up its changes (but never overwrite what is being typed).
  window.addEventListener("storage", (e) => {
    if (e.key !== scopedKey(NOTES_KEY)) return;
    const fresh = readNotes();
    const mine = currentNote();
    if (dirty && mine) {
      const i = fresh.findIndex((n) => n.id === mine.id);
      if (i === -1) fresh.push(mine); else fresh[i] = mine;
    }
    notes = fresh;
    const stillThere = currentNote();
    if (openId && !stillThere) {
      showPlaceholder();
      toast("That note was deleted in another tab");
    } else if (stillThere && !dirty && !editor.contains(document.activeElement)) {
      showEditor(stillThere);
    }
    renderList();
  });

  /* ---------------- start ---------------- */

  notes = readNotes();
  const cleaned = notes.filter((n) => n.title.trim() || n.body.trim());
  if (cleaned.length !== notes.length) { notes = cleaned; writeNotes(); } // drop leftover empty notes
  renderList();

  // On a desktop screen, reopen the note you were on (or the newest one). On a phone, start at the list.
  if (matchMedia("(min-width: 901px)").matches && notes.length) {
    const last = loadUserData(OPEN_KEY, null);
    openNote(notes.some((n) => n.id === last) ? last : sortedNotes()[0].id);
  }
})();