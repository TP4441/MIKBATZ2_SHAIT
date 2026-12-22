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
})();
