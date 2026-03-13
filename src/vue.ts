import type { App, Directive } from "vue";
import { apply, init } from "./index";
import type { InitOptions } from "./types";

function applyWithin(el: Element): void {
  if (el.classList.contains("anim")) {
    apply(el);
  }

  el.querySelectorAll(".anim").forEach((child) => apply(child));
}

export const vaccelerate: Directive<Element, void> = {
  mounted(el) {
    applyWithin(el);
  },
  updated(el) {
    applyWithin(el);
  }
};

export const acceleratePlugin = {
  install(app: App, options?: InitOptions) {
    init(options);
    app.directive("accelerate", vaccelerate);
  }
};

export function createaccelerate(options?: InitOptions): (() => void) | void {
  return init(options);
}
