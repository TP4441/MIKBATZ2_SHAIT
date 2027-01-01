(() => {
  // "עוד" menu in the navigation bar.
  const more = document.getElementById("navMore");
  if (more) {
    const toggle = more.querySelector("#btnNavMore");
    const menu = more.querySelector("#navMoreMenu");
    const setOpen = (open) => {
      menu.classList.toggle("hidden", !open);
      toggle.setAttribute("aria-expanded", String(open));
    };
    toggle.addEventListener("click", () => setOpen(menu.classList.contains("hidden")));
    // Capture: focus returns to the toggle before the item opens its dialog,
    // so closing the dialog has a visible element to go back to.
    menu.addEventListener(
      "click",
      (event) => {
        if (!event.target.closest("button")) return;
        toggle.focus({ preventScroll: true });
        setOpen(false);
      },
      true
    );
    document.addEventListener("pointerdown", (event) => {
      if (!more.contains(event.target)) setOpen(false);
    });
    more.addEventListener("focusout", (event) => {
      if (event.relatedTarget && !more.contains(event.relatedTarget)) setOpen(false);
    });
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape" && !menu.classList.contains("hidden")) {
          setOpen(false);
          toggle.focus();
          event.stopImmediatePropagation();
        }
      },
      true
    );

    // Desktop: menu items move into the bar, top of the menu first, for as long
    // as they fit the window. "עוד" keeps the rest. Phones keep the menu.
    const nav = more.parentElement;
    const row = nav.closest(".topbar-brand-row");
    const menuOrder = [...menu.children];
    const items = menuOrder.filter((node) => node.matches(".nav-item"));
    const phone = window.matchMedia("(max-width: 720px)");
    const overflows = () => nav.scrollWidth > nav.clientWidth + 1;
    const demote = (item) => {
      const after = menuOrder.slice(menuOrder.indexOf(item) + 1).find((node) => node.parentElement === menu);
      item.classList.remove("nav-btn", "in-bar");
      menu.insertBefore(item, after || null);
    };
    const fit = () => {
      const focused = document.activeElement;
      items.filter((item) => item.parentElement === nav).forEach(demote);
      more.classList.remove("hidden");
      if (!phone.matches && nav.clientWidth) {
        const shown = items.filter((item) => !item.classList.contains("hidden"));
        for (const [index, item] of shown.entries()) {
          nav.insertBefore(item, more);
          item.classList.add("nav-btn", "in-bar");
          if (index === shown.length - 1) more.classList.add("hidden");
          if (overflows()) {
            demote(item);
            more.classList.remove("hidden");
            break;
          }
        }
      }
      // A divider with nothing above it in the menu is noise.
      for (const hr of menu.querySelectorAll("hr")) {
        hr.classList.toggle("hidden", hr.previousElementSibling === null);
      }
      if (more.classList.contains("hidden")) setOpen(false);
      toggle.classList.toggle("active", Boolean(menu.querySelector("[data-mode].active")));
      if (items.includes(focused) && focused !== document.activeElement) focused.focus({ preventScroll: true });
    };
    let frame = 0;
    const scheduleFit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    const sizes = new ResizeObserver(scheduleFit);
    for (const node of [row, row.querySelector(".topbar-utils"), nav.querySelector("#drillCountBadge"), document.getElementById("helpCountBadge")]) {
      if (node) sizes.observe(node);
    }
    // Items the app shows or hides later, and modes that hide toolbar buttons.
    const support = menu.querySelector("#btnSupport");
    let supportHidden = support?.classList.contains("hidden");
    if (support) {
      new MutationObserver(() => {
        if (support.classList.contains("hidden") === supportHidden) return;
        supportHidden = !supportHidden;
        scheduleFit();
      }).observe(support, { attributes: true, attributeFilter: ["class"] });
    }
    new MutationObserver(scheduleFit).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    phone.addEventListener("change", scheduleFit);
    document.fonts?.ready.then(scheduleFit);
    scheduleFit();
  }

  const stack = [];
  const controls = (modal) =>
    Array.from(
      modal.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]'
      )
    ).filter((control) => control.getClientRects().length);

  for (const modal of document.querySelectorAll('.modal-overlay[role="dialog"]')) {
    new MutationObserver(() => {
      const index = stack.findIndex((item) => item.modal === modal);
      if (modal.classList.contains("hidden")) {
        if (index < 0) return;
        const [closed] = stack.splice(index, 1);
        if (index === stack.length) closed.opener?.focus({ preventScroll: true });
      } else if (index < 0) {
        const active = document.activeElement;
        stack.push({ modal, opener: modal.contains(active) ? null : active });
        if (!modal.contains(active)) {
          controls(modal)[0]?.focus({ preventScroll: true });
        }
      }
    }).observe(modal, { attributes: true, attributeFilter: ["class"] });
  }

  document.addEventListener(
    "keydown",
    (event) => {
      const modal = stack.at(-1)?.modal;
      if (event.key !== "Tab" || !modal || document.querySelector("dialog[open]")) return;
      const items = controls(modal);
      if (!items.length) return;
      const edge = event.shiftKey ? items[0] : items.at(-1);
      if (edge === document.activeElement || !modal.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? items.at(-1) : items[0])?.focus();
      }
    },
    true
  );

  // ---- Unified native <dialog> service (window.MikbatzDialogs) ----
  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
      return false;
    }
    const probe = document.createElement("div");
    probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = "none";
    supportsDisplayTransition = getComputedStyle(probe).display === "block";
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return Boolean(window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay());
  }

  async function closeAnimated(dialog) {
    if (!dialog || !dialog.open) return;
    if (!supportsTopLayerExit()) {
      dialog.setAttribute("data-closing", "");
      const animations = typeof dialog.getAnimations === "function" ? dialog.getAnimations({ subtree: true }) : [];
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((resolve) => setTimeout(resolve, 450)),
        ]);
      }
      if (!dialog.hasAttribute("data-closing")) return;
      dialog.removeAttribute("data-closing");
    }
    if (dialog.open) dialog.close();
  }

  function installLightDismissFallback(dialog) {
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener("pointerdown", (e) => {
      if (dialog.getAttribute("closedby") === "any") pressedOutside = isOutside(e);
      else pressedOutside = false;
    });
    dialog.addEventListener("pointerup", (e) => {
      if (pressedOutside && dialog.getAttribute("closedby") === "any" && isOutside(e)) {
        pressedOutside = false;
        void closeAnimated(dialog);
      }
    });
  }

  function ensureConfirmDialog() {
    let dialog = document.getElementById("appConfirmDialog");
    if (dialog) return dialog;
    dialog = document.createElement("dialog");
    dialog.id = "appConfirmDialog";
    dialog.className = "app-dialog";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-labelledby", "appConfirmTitle");
    dialog.setAttribute("aria-describedby", "appConfirmMessage");
    dialog.innerHTML = `
      <form method="dialog" class="app-dialog-form">
        <h1 class="app-dialog-title" id="appConfirmTitle">אישור פעולה</h1>
        <p class="app-dialog-message" id="appConfirmMessage"></p>
        <div class="app-dialog-actions">
          <button type="submit" value="cancel" class="btn-secondary app-dialog-cancel">ביטול</button>
          <button type="submit" value="confirm" class="btn-primary app-dialog-ok">אישור</button>
        </div>
      </form>`;
    document.body.appendChild(dialog);
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      dialog.returnValue = "";
      void closeAnimated(dialog);
    });
    installLightDismissFallback(dialog);
    return dialog;
  }

  function ensurePromptDialog() {
    let dialog = document.getElementById("appPromptDialog");
    if (dialog) return dialog;
    dialog = document.createElement("dialog");
    dialog.id = "appPromptDialog";
    dialog.className = "app-dialog";
    dialog.setAttribute("closedby", "closerequest");
    dialog.setAttribute("aria-labelledby", "appPromptTitle");
    dialog.setAttribute("aria-describedby", "appPromptMessage");
    dialog.innerHTML = `
      <form method="dialog" class="app-dialog-form">
        <h1 class="app-dialog-title" id="appPromptTitle">הזנת ערך</h1>
        <p class="app-dialog-message" id="appPromptMessage"></p>
        <input type="text" class="app-dialog-input" id="appPromptInput" dir="auto" autocomplete="off" />
        <div class="app-dialog-actions">
          <button type="submit" value="cancel" formnovalidate class="btn-secondary app-dialog-cancel">ביטול</button>
          <button type="submit" value="confirm" class="btn-primary app-dialog-ok">שמור</button>
        </div>
      </form>`;
    document.body.appendChild(dialog);
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      dialog.returnValue = "";
      void closeAnimated(dialog);
    });
    return dialog;
  }

  // Queue dialogs so rapid consecutive prompts never collide on the same element.
  let dialogChain = Promise.resolve();
  function enqueue(fn) {
    const next = dialogChain.then(fn, fn);
    dialogChain = next.catch(() => {});
    return next;
  }

  function confirmDialog({
    title = "אישור פעולה",
    message = "",
    confirmLabel = "אישור",
    cancelLabel = "ביטול",
    danger = false,
  } = {}) {
    return enqueue(
      () =>
        new Promise((resolve) => {
          const dialog = ensureConfirmDialog();
          if (dialog.open) dialog.close();
          dialog.removeAttribute("data-closing");
          dialog.setAttribute("closedby", danger ? "closerequest" : "any");
          dialog.querySelector("#appConfirmTitle").textContent = title;
          const msgEl = dialog.querySelector("#appConfirmMessage");
          msgEl.textContent = message;
          msgEl.classList.toggle("hidden", !message);
          const cancelBtn = dialog.querySelector(".app-dialog-cancel");
          const okBtn = dialog.querySelector(".app-dialog-ok");
          cancelBtn.textContent = cancelLabel;
          okBtn.textContent = confirmLabel;
          okBtn.classList.toggle("btn-danger", Boolean(danger));
          okBtn.classList.toggle("btn-primary", !danger);
          cancelBtn.toggleAttribute("autofocus", Boolean(danger));
          okBtn.toggleAttribute("autofocus", !danger);

          const onClose = () => {
            const accepted = dialog.returnValue === "confirm";
            dialog.returnValue = "";
            resolve(accepted);
          };
          dialog.addEventListener("close", onClose, { once: true });
          dialog.showModal();
          (danger ? cancelBtn : okBtn).focus({ preventScroll: true });
        })
    );
  }

  function promptDialog({
    title = "הזנת ערך",
    message = "",
    defaultValue = "",
    placeholder = "",
    inputMode = "text",
    dir = "auto",
    confirmLabel = "שמור",
    cancelLabel = "ביטול",
    selectAll = true,
  } = {}) {
    return enqueue(
      () =>
        new Promise((resolve) => {
          const dialog = ensurePromptDialog();
          if (dialog.open) dialog.close();
          dialog.removeAttribute("data-closing");
          dialog.querySelector("#appPromptTitle").textContent = title;
          const msgEl = dialog.querySelector("#appPromptMessage");
          msgEl.textContent = message;
          msgEl.classList.toggle("hidden", !message);
          const input = dialog.querySelector("#appPromptInput");
          input.value = defaultValue == null ? "" : String(defaultValue);
          input.placeholder = placeholder || " "; // non-empty, so the empty-field RTL rule (:placeholder-shown) applies
          input.setAttribute("inputmode", inputMode || "text");
          input.setAttribute("dir", dir || "auto");
          dialog.querySelector(".app-dialog-cancel").textContent = cancelLabel;
          dialog.querySelector(".app-dialog-ok").textContent = confirmLabel;

          const onClose = () => {
            const accepted = dialog.returnValue === "confirm";
            const value = accepted ? input.value : null;
            dialog.returnValue = "";
            resolve(value);
          };
          dialog.addEventListener("close", onClose, { once: true });
          dialog.showModal();
          input.focus({ preventScroll: true });
          if (selectAll) input.select();
        })
    );
  }

  window.MikbatzDialogs = {
    confirm: confirmDialog,
    prompt: promptDialog,
    closeAnimated,
    installLightDismissFallback,
  };
})();
