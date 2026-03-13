import { describe, expect, it } from "vitest";
import { leave } from "../src/core/runtime";

describe("leave", () => {
  it("resolves when animation ends", async () => {
    document.body.innerHTML = `<div id="item" class="anim fade-in dur-100"></div>`;
    const el = document.getElementById("item") as HTMLElement;

    const promise = leave(el, { animation: "fade-out", duration: 100, delay: 0 });
    el.dispatchEvent(new Event("animationend"));

    await expect(promise).resolves.toBeUndefined();
    expect(el.classList.contains("fade-out")).toBe(true);
  });

  it("uses fallback timeout when animationend is missing", async () => {
    document.body.innerHTML = `<div id="item" class="anim slide-up"></div>`;
    const el = document.getElementById("item") as HTMLElement;

    const start = Date.now();
    await leave(el, { duration: 20, delay: 0, fallbackMs: 30 });
    const elapsed = Date.now() - start;

    expect(elapsed).toBeGreaterThanOrEqual(20);
    expect(el.classList.contains("slide-down") || el.classList.contains("fade-out")).toBe(true);
  });
});
