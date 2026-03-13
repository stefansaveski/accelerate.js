export interface InitOptions {
  root?: Document | Element | ShadowRoot;
  observe?: boolean;
  inview?: boolean;
  debug?: boolean;
  ssrSafe?: boolean;
  rootMargin?: string;
  threshold?: number | number[];
  respectReducedMotion?: boolean;
}

export interface ParsedConfig {
  animation?: string;
  duration?: number;
  delay?: number;
  ease?: string;
  repeat?: number | "infinite";
  infinite: boolean;
  once: boolean;
  inview: boolean;
  repeatInview: boolean;
  forceMotion: boolean;
  dist?: number;
  scale?: number;
  blur?: number;
}

export interface LeaveOptions {
  animation?: string;
  duration?: number;
  delay?: number;
  ease?: string;
  fallbackMs?: number;
}
