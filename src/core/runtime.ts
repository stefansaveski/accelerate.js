import { ANIMATION_CLASSES, parseClassTokens, parseStaggerValue } from "./parser";
import type { InitOptions, LeaveOptions, ParsedConfig } from "../types";

const DEFAULTS: Required<Pick<InitOptions, "observe" | "inview" | "debug" | "rootMargin" | "threshold" | "respectReducedMotion">> = {
  observe: true,
  inview: true,
  debug: false,
  rootMargin: "0px 0px -10% 0px",
  threshold: 0.1,
  respectReducedMotion: true
};

const ENTER_TO_LEAVE: Record<string, string> = {
  "fade-in": "fade-out",
  "slide-up": "slide-down",
  "slide-down": "slide-up",
  "slide-left": "slide-right",
  "slide-right": "slide-left",
  "scale-in": "scale-out",
  "bounce": "fade-out",
  "spin": "fade-out"
};

type BrowserRoot = Document | Element | ShadowRoot;

interface RuntimeContext {
  options: Required<Pick<InitOptions, "observe" | "inview" | "debug" | "rootMargin" | "threshold" | "respectReducedMotion">> & {
    root?: BrowserRoot;
  };
  io?: IntersectionObserver;
  mo?: MutationObserver;
  observedTriggers: WeakSet<Element>;
  triggerMap: WeakMap<Element, Set<Element>>;
  triggeredOnce: WeakSet<Element>;
  classSignatureMap: WeakMap<Element, string>;
  reduceMotion: boolean;
}

let activeContext: RuntimeContext | undefined;

const INTERNAL_RUNTIME_CLASSES = new Set([
  "accelerate-ready",
  "ready",
  "accelerate-running",
  "accelerate-reduced",
  "accelerate-once-done"
]);

function inBrowser(): boolean {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

function getRootNode(root?: BrowserRoot): BrowserRoot {
  return root ?? document;
}

function toElementList(root: ParentNode): Element[] {
  const items: Element[] = [];
  if (root instanceof Element && root.classList.contains("anim")) {
    items.push(root);
  }
  items.push(...Array.from(root.querySelectorAll(".anim")));
  return items;
}

function matchesReduceMotion(options: RuntimeContext["options"]): boolean {
  if (!options.respectReducedMotion || typeof window.matchMedia !== "function") {
    return false;
  }

  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function parseClosestStagger(el: Element): { stagger: number; index: number; parent?: Element } {
  const staggerParent = el.closest("[class*='stagger-']");
  if (!staggerParent) {
    return { stagger: 0, index: 0 };
  }

  const stagger = parseStaggerValue(staggerParent.classList);
  if (!stagger) {
    return { stagger: 0, index: 0 };
  }

  const children = Array.from(staggerParent.querySelectorAll(".anim"));
  const index = Math.max(children.indexOf(el), 0);

  return { stagger, index, parent: staggerParent };
}

function describeElement(el: Element): string {
  const id = el.id ? `#${el.id}` : "";
  const className = el.className && typeof el.className === "string"
    ? `.${el.className.trim().split(/\s+/).slice(0, 4).join(".")}`
    : "";
  return `${el.tagName.toLowerCase()}${id}${className}`;
}

function parseConfig(el: Element): ParsedConfig {
  return parseClassTokens(el.classList);
}

function getExternalClassSignature(el: Element): string {
  return Array.from(el.classList)
    .filter((token) => !INTERNAL_RUNTIME_CLASSES.has(token))
    .sort()
    .join(" ");
}

function applyVars(el: HTMLElement, config: ParsedConfig, extraDelay: number): void {
  if (config.duration !== undefined) {
    el.style.setProperty("--a-dur", `${config.duration}ms`);
  }

  const totalDelay = (config.delay ?? 0) + extraDelay;
  if (totalDelay > 0 || config.delay !== undefined || extraDelay > 0) {
    el.style.setProperty("--a-delay", `${totalDelay}ms`);
  }

  if (config.ease) {
    el.style.setProperty("--a-ease", config.ease);
  }

  if (config.repeat !== undefined) {
    el.style.setProperty("--a-repeat", String(config.repeat));
  }

  if (config.dist !== undefined) {
    el.style.setProperty("--a-dist", `${config.dist}px`);
  }

  if (config.scale !== undefined) {
    el.style.setProperty("--a-scale", String(config.scale / 100));
  }

  if (config.blur !== undefined) {
    el.style.setProperty("--a-blur", `${config.blur}px`);
  }
}

function getTriggerEl(el: Element, config: ParsedConfig): Element | undefined {
  if (config.inview) {
    return el;
  }

  const parentInview = el.closest(".inview");
  if (parentInview && parentInview !== el) {
    return parentInview;
  }

  return undefined;
}

function setReady(el: Element): void {
  el.classList.add("accelerate-ready");
  el.classList.add("ready");
  (el as HTMLElement).dataset.accelerateReady = "true";
}

function restartAnimation(el: HTMLElement): void {
  el.classList.remove("accelerate-running");
  requestAnimationFrame(() => {
    el.classList.add("accelerate-running");
  });
}

function activateElements(ctx: RuntimeContext, trigger: Element): void {
  const targets = ctx.triggerMap.get(trigger);
  if (!targets || targets.size === 0) {
    return;
  }

  for (const el of targets) {
    const cfg = parseConfig(el);
    if (ctx.reduceMotion && !cfg.forceMotion) {
      el.classList.add("accelerate-reduced");
      setReady(el);
      continue;
    }

    setReady(el);
    restartAnimation(el as HTMLElement);

    if (cfg.once && !cfg.repeatInview) {
      el.classList.add("accelerate-once-done");
    }
  }
}

function registerInview(ctx: RuntimeContext, trigger: Element, target: Element): void {
  let set = ctx.triggerMap.get(trigger);
  if (!set) {
    set = new Set<Element>();
    ctx.triggerMap.set(trigger, set);
  }

  set.add(target);

  if (ctx.io && !ctx.observedTriggers.has(trigger)) {
    ctx.observedTriggers.add(trigger);
    ctx.io.observe(trigger);
  }
}

function processElement(ctx: RuntimeContext, el: Element): void {
  const htmlEl = el as HTMLElement;
  if (!el.classList.contains("anim")) {
    return;
  }

  const classSignature = getExternalClassSignature(el);
  const previousSignature = ctx.classSignatureMap.get(el);
  if (previousSignature === classSignature && htmlEl.dataset.accelerateApplied === "true") {
    return;
  }

  ctx.classSignatureMap.set(el, classSignature);
  htmlEl.dataset.accelerateApplied = "true";

  const cfg = parseConfig(el);
  const staggerMeta = parseClosestStagger(el);
  const staggerDelay = staggerMeta.stagger * staggerMeta.index;

  applyVars(htmlEl, cfg, staggerDelay);

  if (cfg.infinite) {
    htmlEl.style.setProperty("--a-repeat", "infinite");
  }

  if (ctx.options.debug) {
    console.groupCollapsed(`[accelerate] ${describeElement(el)}`);
    console.log("config", cfg);
    if (staggerMeta.stagger > 0) {
      console.log("stagger", {
        parent: describeElement(staggerMeta.parent as Element),
        index: staggerMeta.index,
        staggerMs: staggerMeta.stagger,
        computedExtraDelay: staggerDelay
      });
    }
    console.groupEnd();
  }

  if (ctx.reduceMotion && !cfg.forceMotion) {
    htmlEl.classList.add("accelerate-reduced");
    setReady(el);
    return;
  }

  const inviewEnabled = ctx.options.inview;
  const trigger = inviewEnabled ? getTriggerEl(el, cfg) : undefined;

  if (trigger) {
    registerInview(ctx, trigger, el);
    return;
  }

  setReady(el);
  restartAnimation(htmlEl);
}

function createObserver(ctx: RuntimeContext): IntersectionObserver | undefined {
  if (!inBrowser() || typeof IntersectionObserver === "undefined" || !ctx.options.inview) {
    return undefined;
  }

  return new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const trigger = entry.target;
        if (!entry.isIntersecting) {
          continue;
        }

        const targetSet = ctx.triggerMap.get(trigger);
        activateElements(ctx, trigger);

        if (!targetSet) {
          continue;
        }

        let shouldUnobserve = true;
        for (const target of targetSet) {
          const cfg = parseConfig(target);
          if (cfg.repeatInview) {
            shouldUnobserve = false;
            continue;
          }

          if (cfg.once || cfg.inview) {
            ctx.triggeredOnce.add(target);
          }
        }

        if (shouldUnobserve && ctx.io) {
          ctx.io.unobserve(trigger);
        }
      }
    },
    {
      root: null,
      rootMargin: ctx.options.rootMargin,
      threshold: ctx.options.threshold
    }
  );
}

function observeMutations(ctx: RuntimeContext, root: BrowserRoot): MutationObserver | undefined {
  if (!ctx.options.observe || typeof MutationObserver === "undefined") {
    return undefined;
  }

  const mo = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "childList") {
        record.addedNodes.forEach((node) => {
          if (!(node instanceof Element)) {
            return;
          }

          if (node.classList.contains("anim")) {
            processElement(ctx, node);
          }

          node.querySelectorAll?.(".anim").forEach((child) => processElement(ctx, child));
        });
      }

      if (record.type === "attributes" && record.target instanceof Element) {
        if (record.attributeName === "class" && record.target.classList.contains("anim")) {
          processElement(ctx, record.target);
        }
      }
    }
  });

  mo.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class"],
    attributeOldValue: true
  });

  return mo;
}

function scan(ctx: RuntimeContext, root: BrowserRoot): void {
  const targets = toElementList(root);

  if (ctx.options.debug) {
    console.groupCollapsed(`[accelerate] scan (${targets.length} anim elements)`);
  }

  for (const el of targets) {
    processElement(ctx, el);
  }

  if (ctx.options.debug) {
    console.groupEnd();
  }
}

function cleanupContext(ctx: RuntimeContext): void {
  ctx.io?.disconnect();
  ctx.mo?.disconnect();
}

function resolveLeaveAnimation(existing?: string, override?: string): string {
  if (override && ANIMATION_CLASSES.has(override)) {
    return override;
  }

  if (!existing) {
    return "fade-out";
  }

  if (existing.endsWith("-out")) {
    return existing;
  }

  if (existing.endsWith("-in")) {
    const inferredOut = `${existing.slice(0, -3)}-out`;
    if (ANIMATION_CLASSES.has(inferredOut)) {
      return inferredOut;
    }
  }

  return ENTER_TO_LEAVE[existing] ?? "fade-out";
}

function getNumericMs(value: string | null, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function apply(el: Element): void {
  if (!inBrowser()) {
    return;
  }

  if (activeContext) {
    processElement(activeContext, el);
    return;
  }

  const fallback: RuntimeContext = {
    options: {
      observe: false,
      inview: true,
      debug: false,
      rootMargin: DEFAULTS.rootMargin,
      threshold: DEFAULTS.threshold,
      respectReducedMotion: DEFAULTS.respectReducedMotion
    },
    observedTriggers: new WeakSet<Element>(),
    triggerMap: new WeakMap<Element, Set<Element>>(),
    triggeredOnce: new WeakSet<Element>(),
    classSignatureMap: new WeakMap<Element, string>(),
    reduceMotion: false
  };

  fallback.reduceMotion = matchesReduceMotion(fallback.options);
  processElement(fallback, el);
}

export function init(options: InitOptions = {}): (() => void) | void {
  if (!inBrowser()) {
    return;
  }

  if (options.ssrSafe && !options.root && document.readyState === "loading") {
    const listener = () => {
      document.removeEventListener("DOMContentLoaded", listener);
      init({ ...options, ssrSafe: false });
    };

    document.addEventListener("DOMContentLoaded", listener);
    return () => {
      document.removeEventListener("DOMContentLoaded", listener);
    };
  }

  if (activeContext) {
    cleanupContext(activeContext);
  }

  const ctx: RuntimeContext = {
    options: {
      observe: options.observe ?? DEFAULTS.observe,
      inview: options.inview ?? DEFAULTS.inview,
      debug: options.debug ?? DEFAULTS.debug,
      rootMargin: options.rootMargin ?? DEFAULTS.rootMargin,
      threshold: options.threshold ?? DEFAULTS.threshold,
      respectReducedMotion: options.respectReducedMotion ?? DEFAULTS.respectReducedMotion,
      root: options.root
    },
    observedTriggers: new WeakSet<Element>(),
    triggerMap: new WeakMap<Element, Set<Element>>(),
    triggeredOnce: new WeakSet<Element>(),
    classSignatureMap: new WeakMap<Element, string>(),
    reduceMotion: false
  };

  ctx.reduceMotion = matchesReduceMotion(ctx.options);
  ctx.io = createObserver(ctx);

  const rootNode = getRootNode(ctx.options.root);
  scan(ctx, rootNode);
  ctx.mo = observeMutations(ctx, rootNode);

  activeContext = ctx;

  return () => {
    cleanupContext(ctx);
    if (activeContext === ctx) {
      activeContext = undefined;
    }
  };
}

export function leave(el: Element, opts: LeaveOptions = {}): Promise<void> {
  if (!inBrowser()) {
    return Promise.resolve();
  }

  const htmlEl = el as HTMLElement;
  const cfg = parseConfig(el);
  const leaveAnimation = resolveLeaveAnimation(cfg.animation, opts.animation);

  for (const cls of ANIMATION_CLASSES) {
    htmlEl.classList.remove(cls);
  }

  htmlEl.classList.add("anim");
  htmlEl.classList.add(leaveAnimation);
  setReady(htmlEl);

  const duration = opts.duration ?? cfg.duration ?? 150;
  const delay = opts.delay ?? cfg.delay ?? 0;

  htmlEl.style.setProperty("--a-dur", `${duration}ms`);
  htmlEl.style.setProperty("--a-delay", `${delay}ms`);
  if (opts.ease) {
    htmlEl.style.setProperty("--a-ease", opts.ease);
  }

  const mediaReduce = typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

  if (mediaReduce && !htmlEl.classList.contains("force-motion")) {
    return Promise.resolve();
  }

  restartAnimation(htmlEl);

  const computed = getComputedStyle(htmlEl);
  const fallbackMs =
    opts.fallbackMs ??
    getNumericMs(computed.animationDuration, duration) + getNumericMs(computed.animationDelay, delay) + 80;

  return new Promise<void>((resolve) => {
    let done = false;

    const finish = () => {
      if (done) {
        return;
      }
      done = true;
      htmlEl.removeEventListener("animationend", onEnd);
      htmlEl.removeEventListener("animationcancel", onEnd);
      resolve();
    };

    const onEnd = () => finish();

    htmlEl.addEventListener("animationend", onEnd, { once: true });
    htmlEl.addEventListener("animationcancel", onEnd, { once: true });
    window.setTimeout(finish, Math.max(fallbackMs, 0));
  });
}
