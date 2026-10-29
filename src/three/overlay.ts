/**
 * The paper panels that frame the round: title, album, wish, end, help, pause.
 *
 * These are real DOM, not drawn on a canvas, so they scroll on a phone, take
 * keyboard focus, and read properly to a screen reader.
 */
import type { CastCard } from "./game3d";

export type PanelName = "title" | "album" | "wish" | "end" | "help" | "pause";

export interface AlbumStatus {
  found: boolean;
  met: boolean;
}

export class Overlay {
  private panels = new Map<PanelName, HTMLElement>();
  current: PanelName | null = null;
  private grid: HTMLElement;
  private wishLine: HTMLElement;
  private note: HTMLElement;
  private tabCats: HTMLButtonElement;
  private tabHens: HTMLButtonElement;
  private wishCards: HTMLElement;
  private endWish: HTMLElement;
  private endMeta: HTMLElement;
  private page: "cats" | "hens" = "cats";
  private cards: CastCard[] = [];
  private portraits = new Map<string, string>();
  private status: (key: string) => AlbumStatus = () => ({ found: false, met: false });
  private wish: string | null = null;

  constructor() {
    for (const name of ["title", "album", "wish", "end", "help", "pause"] as PanelName[]) {
      const el = document.getElementById(name);
      if (!el) throw new Error(`Missing #${name} panel`);
      this.panels.set(name, el);
    }
    this.grid = must("album-grid");
    this.wishLine = must("album-wish");
    this.note = must("album-note");
    this.tabCats = must("tab-cats") as HTMLButtonElement;
    this.tabHens = must("tab-hens") as HTMLButtonElement;
    this.wishCards = must("wish-cards");
    this.endWish = must("end-wish");
    this.endMeta = must("end-meta");

    this.tabCats.addEventListener("click", () => this.setPage("cats"));
    this.tabHens.addEventListener("click", () => this.setPage("hens"));
  }

  show(name: PanelName | null) {
    if (this.current === name) return;
    for (const [, el] of this.panels) el.classList.add("hidden");
    if (name) this.panels.get(name)?.classList.remove("hidden");
    this.current = name;
    if (name === "album") this.renderAlbum();
  }

  setAlbum(cards: CastCard[], portraits: Map<string, string>, status: (key: string) => AlbumStatus, wish: string | null) {
    this.cards = cards;
    this.portraits = portraits;
    this.status = status;
    this.wish = wish;
    this.renderAlbum();
  }

  refreshAlbum(status: (key: string) => AlbumStatus, wish: string | null) {
    this.status = status;
    this.wish = wish;
    if (this.current === "album") this.renderAlbum();
  }

  private setPage(page: "cats" | "hens") {
    if (this.page === page) return;
    this.page = page;
    this.tabCats.classList.toggle("active", page === "cats");
    this.tabHens.classList.toggle("active", page === "hens");
    this.tabCats.setAttribute("aria-selected", String(page === "cats"));
    this.tabHens.setAttribute("aria-selected", String(page === "hens"));
    this.renderAlbum();
  }

  private renderAlbum() {
    const group = this.page === "cats" ? "cat" : "hen";
    const list = this.cards.filter((c) => c.group === group);
    this.grid.replaceChildren();
    let found = 0;
    for (const card of list) {
      const st = this.status(card.key);
      if (st.found) found++;
      const cell = document.createElement("div");
      cell.className = `card-cell${st.found ? " found" : st.met ? " met" : " unmet"}`;
      cell.setAttribute("role", "listitem");
      const src = this.portraits.get(card.key);
      const img = document.createElement("img");
      img.alt = `${card.name}, ${card.subtitle}`;
      if (src) img.src = src;
      img.width = 54;
      img.height = 54;
      img.loading = "lazy";
      img.decoding = "async";
      const meta = document.createElement("div");
      meta.className = "meta";
      const name = document.createElement("div");
      name.className = "name";
      name.textContent = card.name;
      const sub = document.createElement("div");
      sub.className = "sub";
      sub.textContent = card.subtitle;
      const state = document.createElement("div");
      state.className = "state";
      state.textContent = st.found ? "✓ found" : st.met ? "met" : "out there";
      meta.append(name, sub, state);
      cell.append(img, meta);
      cell.title = st.found ? card.line : `${card.name} — ${card.subtitle}`;
      cell.setAttribute(
        "aria-label",
        `${card.name}, ${card.subtitle}. ${st.found ? `Found. ${card.line}` : st.met ? "Met, not gathered." : "Still out in the homestead."}`,
      );
      this.grid.append(cell);
    }
    this.tabCats.textContent = `Seven cats · ${this.cards.filter((c) => c.group === "cat" && this.status(c.key).found).length}/7`;
    this.tabHens.textContent = `Nine birds · ${this.cards.filter((c) => c.group === "hen" && this.status(c.key).found).length}/9`;
    this.wishLine.textContent = this.wish ? `“${this.wish}”` : "A wish goes here, once the candles are out.";
    this.note.textContent =
      found === list.length
        ? group === "cat"
          ? "Every cat is in. The porch will never be the same."
          : "Every bird is in the run. The coop is muttering contentedly."
        : group === "cat"
          ? "Being near a cat files it in as met; gathering it turns the card found."
          : "Hens are gathered when they are inside the coop run.";
  }

  buildWishes(lines: string[], onPick: (i: number) => void) {
    this.wishCards.replaceChildren();
    lines.forEach((line, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "wish-card";
      const n = document.createElement("span");
      n.className = "n";
      n.textContent = `0${i + 1}`;
      const t = document.createElement("span");
      t.textContent = line;
      b.append(n, t);
      b.addEventListener("click", () => onPick(i));
      this.wishCards.append(b);
    });
  }

  setEnd(wish: string, meta: string) {
    this.endWish.textContent = wish;
    this.endMeta.textContent = meta;
  }

  get panel(): HTMLElement | null {
    return this.current ? (this.panels.get(this.current) ?? null) : null;
  }

  focusCurrent() {
    const el = this.panel;
    if (!el) return;
    const target = el.querySelector<HTMLElement>("button, [tabindex]");
    target?.focus({ preventScroll: true });
  }
}

function must(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
}
