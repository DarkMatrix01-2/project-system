/* Shared "Are you sure?" dialog for pages that don't have their own copy
   (account.html, friend-requests.html). It builds its <dialog> on first use,
   reusing the existing .logout styles, so no extra markup is needed.
     szConfirm("Remove Sam?", () => doIt(), { detail: "Can't be undone." })
   "No" is the autofocused default, so a stray Enter press cancels. */
(function () {
  let dlg = null, titleEl = null, detailEl = null, yesBtn = null, action = null;

  function close(done) {
    const finish = () => { dlg.classList.remove("closing"); dlg.close(); if (done) done(); };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
    dlg.classList.add("closing");
    dlg.addEventListener("animationend", finish, { once: true });
  }

  function build() {
    dlg = document.createElement("dialog");
    dlg.className = "logout";
    dlg.setAttribute("aria-labelledby", "sz-confirm-title");

    titleEl = document.createElement("h2");
    titleEl.id = "sz-confirm-title";

    detailEl = document.createElement("p");
    detailEl.hidden = true;

    yesBtn = document.createElement("button");
    yesBtn.type = "button";
    yesBtn.className = "dlg-btn";

    const noBtn = document.createElement("button");
    noBtn.type = "button";
    noBtn.className = "dlg-btn primary";
    noBtn.textContent = "No";
    noBtn.autofocus = true;

    dlg.append(titleEl, detailEl, yesBtn, noBtn);
    document.body.append(dlg);

    noBtn.addEventListener("click", () => { action = null; close(); });
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); action = null; close(); }); // Esc key
    yesBtn.addEventListener("click", () => {
      const run = action;
      action = null;
      close(() => { if (run) run(); });
    });
  }

  window.szConfirm = function (message, onYes, opts) {
    const options = opts || {};
    if (!dlg) build();
    titleEl.textContent = message;
    detailEl.textContent = options.detail || "";
    detailEl.hidden = !options.detail;
    yesBtn.textContent = options.yesLabel || "Yes";
    action = onYes;
    dlg.showModal();
  };
})();