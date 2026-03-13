import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { init } from "../src/core/runtime";

type ObserverEntry = {
  target: Element;
  isIntersecting: boolean;
};

class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];

  observed: Element[] = [];
  private callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }

  observe = (el: Element) => {
    if (!this.observed.includes(el)) {
      this.observed.push(el);
    }
  };

  unobserve = (el: Element) => {
    this.observed = this.observed.filter((item) => item !== el);
  };

  disconnect = () => {
    this.observed = [];
  };

  trigger(entries: ObserverEntry[]) {
    const payload = entries.map((entry) => {
      return {
        target: entry.target,
        isIntersecting: entry.isIntersecting,
        intersectionRatio: entry.isIntersecting ? 1 : 0,
        boundingClientRect: {} as DOMRectReadOnly,
        intersectionRect: {} as DOMRectReadOnly,
        rootBounds: null,
        time: Date.now()
      } as IntersectionObserverEntry;
    });

    this.callback(payload, this as unknown as IntersectionObserver);
  }
}

describe("inview + stagger", () => {
  let originalIntersectionObserver: typeof globalThis.IntersectionObserver | undefined;
  let originalMatchMedia: typeof window.matchMedia | undefined;
  let originalRaf: typeof window.requestAnimationFrame | undefined;

  beforeEach(() => {
    originalIntersectionObserver = globalThis.IntersectionObserver;
    originalMatchMedia = window.matchMedia;
    originalRaf = window.requestAnimationFrame;

    MockIntersectionObserver.instances = [];

    globalThis.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;

    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      media: "(prefers-reduced-motion: reduce)",
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    });

    window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      cb(performance.now());
      return 1;
    }) as typeof window.requestAnimationFrame;
  });

  afterEach(() => {
    if (originalIntersectionObserver) {
      globalThis.IntersectionObserver = originalIntersectionObserver;
    }

    if (originalMatchMedia) {
      window.matchMedia = originalMatchMedia;
    }

    if (originalRaf) {
      window.requestAnimationFrame = originalRaf;
    }

    document.body.innerHTML = "";
  });

  it("applies stagger delays and activates children when parent enters viewport", () => {
    document.body.innerHTML = `
      <section id="group" class="inview stagger-80">
        <div id="a" class="anim slide-up delay-20 dur-200"></div>
        <div id="b" class="anim slide-up delay-20 dur-200"></div>
        <div id="c" class="anim slide-up delay-20 dur-200"></div>
      </section>
    `;

    const cleanup = init({ observe: false, inview: true });

    const group = document.getElementById("group") as HTMLElement;
    const a = document.getElementById("a") as HTMLElement;
    const b = document.getElementById("b") as HTMLElement;
    const c = document.getElementById("c") as HTMLElement;

    expect(a.style.getPropertyValue("--a-delay")).toBe("20ms");
    expect(b.style.getPropertyValue("--a-delay")).toBe("100ms");
    expect(c.style.getPropertyValue("--a-delay")).toBe("180ms");

    expect(a.classList.contains("accelerate-ready")).toBe(false);
    expect(b.classList.contains("accelerate-ready")).toBe(false);
    expect(c.classList.contains("accelerate-ready")).toBe(false);

    expect(MockIntersectionObserver.instances).toHaveLength(1);
    const observer = MockIntersectionObserver.instances[0];
    expect(observer.observed).toHaveLength(1);
    expect(observer.observed[0]).toBe(group);

    observer.trigger([{ target: group, isIntersecting: true }]);

    expect(a.classList.contains("accelerate-ready")).toBe(true);
    expect(b.classList.contains("accelerate-ready")).toBe(true);
    expect(c.classList.contains("accelerate-ready")).toBe(true);

    expect(a.classList.contains("accelerate-running")).toBe(true);
    expect(b.classList.contains("accelerate-running")).toBe(true);
    expect(c.classList.contains("accelerate-running")).toBe(true);

    if (typeof cleanup === "function") {
      cleanup();
    }
  });
});
