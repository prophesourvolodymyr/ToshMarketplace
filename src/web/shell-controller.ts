import { trapTab } from "./chrome";
import { RAIL_WIDTH_DEFAULT, RAIL_WIDTH_MIN, dragRail, keyRail, readRailLayout, writeRailLayout, type RailLayout } from "./rail-layout";
import { findTestAccount, readStoredAccount, sessionAccountStorage, writeStoredAccount, type TestAccount } from "./test-accounts";

export type ShellChange = "account" | "rail" | "chooser";

export interface ShellView {
  account: TestAccount | undefined;
  rail: RailLayout;
  chooserOpen: boolean;
  announcement: string;
}

export interface ShellController {
  readonly view: ShellView;
  click(event: MouseEvent): boolean;
  pointerdown(event: PointerEvent): boolean;
  dblclick(event: MouseEvent): boolean;
  afterRender(): void;
  closeMenu(): void;
  openChooser(opener?: HTMLElement): void;
  dispose(): void;
}

export interface ShellOptions {
  root: HTMLElement;
  window: Window;
  onChange(change: ShellChange): void;
}

type PendingFocus = "chooser" | "opener" | "toggle" | "reveal";

export function createShellController({ root, window: win, onChange }: ShellOptions): ShellController {
  const doc = root.ownerDocument;
  const storage = sessionAccountStorage(win);
  let account = readStoredAccount(storage);
  let rail = readRailLayout(storage);
  let chooserOpen = false;
  let menuOpen = false;
  let announcement = "";
  let opener: HTMLElement | undefined;
  let pendingFocus: PendingFocus | undefined;

  const narrow = (): boolean => typeof win.matchMedia === "function" && win.matchMedia("(max-width: 760px)").matches;

  const applyRail = (layout: RailLayout): void => {
    doc.documentElement.style.setProperty("--rail-width", `${layout.width}px`);
    doc.documentElement.dataset.rail = layout.collapsed ? "collapsed" : "expanded";
  };

  const commitRail = (layout: RailLayout, focus?: PendingFocus): void => {
    rail = layout;
    applyRail(rail);
    writeRailLayout(storage, rail);
    pendingFocus = focus;
    onChange("rail");
  };

  const toggleRail = (): void => {
    const collapsed = !rail.collapsed;
    announcement = collapsed ? "Sidebar hidden" : "Sidebar shown";
    commitRail({ ...rail, collapsed }, collapsed ? "reveal" : "toggle");
  };

  const syncMenu = (): void => {
    const menu = root.querySelector<HTMLElement>("[data-mobile-menu]");
    const button = root.querySelector<HTMLButtonElement>("[data-action=toggle-menu]");
    if (!menu || !button) return;
    if (!narrow()) {
      menu.classList.remove("is-open");
      menu.setAttribute("aria-hidden", "false");
      menu.setAttribute("aria-modal", "false");
      menu.removeAttribute("inert");
      button.setAttribute("aria-expanded", "false");
      return;
    }
    menu.classList.toggle("is-open", menuOpen);
    menu.setAttribute("aria-hidden", String(!menuOpen));
    menu.setAttribute("aria-modal", "true");
    if (menuOpen) menu.removeAttribute("inert");
    else menu.setAttribute("inert", "");
    button.setAttribute("aria-expanded", String(menuOpen));
  };

  const setMenuOpen = (open: boolean, returnFocus = false): void => {
    menuOpen = open;
    syncMenu();
    if (open) root.querySelector<HTMLElement>("[data-mobile-menu] a")?.focus();
    else if (returnFocus) root.querySelector<HTMLButtonElement>("[data-action=toggle-menu]")?.focus();
  };

  const openChooser = (from?: HTMLElement): void => {
    opener = from ?? (doc.activeElement instanceof HTMLElement ? doc.activeElement : undefined);
    chooserOpen = true;
    pendingFocus = "chooser";
    onChange("chooser");
  };

  const closeChooser = (): void => {
    chooserOpen = false;
    pendingFocus = "opener";
    onChange("chooser");
  };

  const chooseAccount = (next: TestAccount | undefined): void => {
    account = next;
    writeStoredAccount(storage, account);
    chooserOpen = false;
    pendingFocus = "opener";
    onChange("account");
  };

  const onDocumentKeyDown = (event: KeyboardEvent): void => {
    if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === "KeyS") {
      if (narrow()) return;
      event.preventDefault();
      toggleRail();
      return;
    }
    if (chooserOpen) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeChooser();
      } else if (event.key === "Tab") {
        const panel = root.querySelector(".account-chooser__panel");
        if (panel) trapTab(event, panel);
      }
      return;
    }
    if (event.key === "Escape" && menuOpen) {
      event.preventDefault();
      setMenuOpen(false, true);
      return;
    }
    const handle = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-rail-resizer]") : null;
    if (!handle) return;
    const next = keyRail(rail, event.key);
    if (!next) return;
    event.preventDefault();
    commitRail(next);
    root.querySelector<HTMLElement>("[data-rail-resizer]")?.focus();
  };

  const onResize = (): void => syncMenu();

  doc.addEventListener("keydown", onDocumentKeyDown);
  win.addEventListener("resize", onResize);
  applyRail(rail);

  return {
    get view(): ShellView {
      return { account, rail, chooserOpen, announcement };
    },
    click(event) {
      const target = event.target;
      if (!(target instanceof Element)) return false;
      const menu = target.closest<HTMLElement>("[data-mobile-menu]");
      if (menu && target === menu) {
        setMenuOpen(false, true);
        return true;
      }
      const trigger = target.closest<HTMLElement>("[data-action]");
      switch (trigger?.dataset.action) {
      case "toggle-rail":
        event.preventDefault();
        toggleRail();
        return true;
      case "toggle-menu":
        event.preventDefault();
        setMenuOpen(!menuOpen);
        return true;
      case "open-account-chooser":
        event.preventDefault();
        openChooser(trigger);
        return true;
      case "close-account-chooser":
        event.preventDefault();
        closeChooser();
        return true;
      case "choose-account": {
        event.preventDefault();
        const next = findTestAccount(trigger?.dataset.accountId);
        if (next) chooseAccount(next);
        return true;
      }
      case "sign-out":
        event.preventDefault();
        chooseAccount(undefined);
        return true;
      default:
        return false;
      }
    },
    pointerdown(event) {
      const handle = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-rail-resizer]") : null;
      const panel = handle?.closest<HTMLElement>(".marketplace-rail");
      if (!handle || !panel || event.button !== 0) return false;
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      const startX = event.clientX;
      const startWidth = panel.getBoundingClientRect().width;
      const origin = rail;
      doc.documentElement.dataset.railDragging = "true";
      let latest = origin;
      const move = (moveEvent: PointerEvent): void => {
        latest = dragRail(origin, startWidth + (moveEvent.clientX - startX));
        const visible = latest.collapsed ? RAIL_WIDTH_MIN : latest.width;
        doc.documentElement.style.setProperty("--rail-width", `${visible}px`);
        handle.setAttribute("aria-valuenow", String(visible));
        if (latest.collapsed) doc.documentElement.dataset.railSnapping = "true";
        else delete doc.documentElement.dataset.railSnapping;
      };
      const finish = (): void => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", finish);
        handle.removeEventListener("pointercancel", finish);
        delete doc.documentElement.dataset.railDragging;
        delete doc.documentElement.dataset.railSnapping;
        if (latest.collapsed) announcement = "Sidebar hidden";
        commitRail(latest, latest.collapsed ? "reveal" : undefined);
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", finish);
      handle.addEventListener("pointercancel", finish);
      return true;
    },
    dblclick(event) {
      if (!(event.target instanceof Element) || !event.target.closest("[data-rail-resizer]")) return false;
      event.preventDefault();
      commitRail({ collapsed: false, width: RAIL_WIDTH_DEFAULT });
      return true;
    },
    afterRender() {
      syncMenu();
      doc.querySelector("[data-nav]")?.toggleAttribute("inert", chooserOpen);
      const focus = pendingFocus;
      pendingFocus = undefined;
      if (focus === "chooser") (root.querySelector<HTMLElement>(".account-option--active") ?? root.querySelector<HTMLElement>(".account-option"))?.focus();
      else if (focus === "opener") (opener?.isConnected ? opener : root.querySelector<HTMLElement>('[data-action="open-account-chooser"]'))?.focus();
      else if (focus === "toggle") root.querySelector<HTMLElement>(".rail-toggle")?.focus();
      else if (focus === "reveal") root.querySelector<HTMLElement>(".rail-reveal")?.focus();
    },
    closeMenu() {
      setMenuOpen(false);
    },
    openChooser,
    dispose() {
      doc.removeEventListener("keydown", onDocumentKeyDown);
      win.removeEventListener("resize", onResize);
      doc.querySelector("[data-nav]")?.removeAttribute("inert");
    },
  };
}
