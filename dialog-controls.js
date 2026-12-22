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
    for (const node of [row, row.querySelector(".topbar-utils"), nav.querySelector("#drillCountBadge")]) {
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
})();
