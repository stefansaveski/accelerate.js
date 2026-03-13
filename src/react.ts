import { useEffect } from "react";
import { init } from "./index";
import type { InitOptions } from "./types";

export function useaccelerate(options?: InitOptions): void {
  useEffect(() => {
    const cleanup = init(options);
    return () => {
      if (typeof cleanup === "function") {
        cleanup();
      }
    };
    // Pass memoized options when needed.
  }, []);
}

export function initaccelerate(options?: InitOptions): (() => void) | void {
  return init(options);
}
