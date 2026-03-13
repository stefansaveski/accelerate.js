import type { ParsedConfig } from "../types";

export const ANIMATION_CLASSES = new Set([
  "fade-in",
  "fade-out",
  "slide-up",
  "slide-down",
  "slide-left",
  "slide-right",
  "scale-in",
  "scale-out",
  "bounce",
  "spin",
  "zoom-in",
  "zoom-out",
  "pop-in",
  "pop-out",
  "blur-in",
  "blur-out",
  "rotate-in",
  "rotate-out",
  "flip-x",
  "flip-y",
  "drift-up",
  "drift-down",
  "drift-left",
  "drift-right",
  "skew-in",
  "skew-out",
  "pulse",
  "flash",
  "shake-x",
  "shake-y",
  "wobble",
  "swing",
  "float",
  "heartbeat",
  "fade-up",
  "fade-down",
  "fade-left",
  "fade-right",
  "roll-in",
  "roll-out",
  "twirl-in",
  "twirl-out",
  "zoom-spin-in",
  "zoom-spin-out",
  "flip-in",
  "flip-out",
  "reveal-up",
  "reveal-down",
  "reveal-left",
  "reveal-right",
  "lift-up",
  "lift-down",
  "lift-left",
  "lift-right",
  "snap-in",
  "snap-out",
  "swirl-in",
  "swirl-out",
  "spin-in",
  "spin-out",
  "ghost-in",
  "ghost-out",
  "drop-in",
  "drop-out",
  "rise-in",
  "rise-out",
  "tilt-in",
  "tilt-out",
  "hinge-in",
  "hinge-out",
  "squash-in",
  "squash-out",
  "stretch-in",
  "stretch-out",
  "ripple-in",
  "ripple-out",
  "shimmer",
  "blink",
  "jolt-x",
  "jolt-y",
  "tremor",
  "bob",
  "hover-up",
  "hover-down",
  "pop-left",
  "pop-right",
  "soft-zoom-in",
  "soft-zoom-out",
  "blur-zoom-in",
  "blur-zoom-out",
  "sweep-left",
  "sweep-right",
  "curtain-up",
  "curtain-down",
  "fold-in",
  "fold-out",
  "unfold-in",
  "unfold-out",
  "arc-in",
  "arc-out"
]);

const EASING_MAP: Record<string, string> = {
  "ease-linear": "linear",
  "ease-in": "cubic-bezier(0.4, 0, 1, 1)",
  "ease-out": "cubic-bezier(0, 0, 0.2, 1)",
  "ease-in-out": "cubic-bezier(0.4, 0, 0.2, 1)"
};

function parsePositiveInt(token: string, prefix: string): number | undefined {
  if (!token.startsWith(prefix)) {
    return undefined;
  }

  const raw = token.slice(prefix.length);
  if (!/^\d+$/.test(raw)) {
    return undefined;
  }

  return Number(raw);
}

function parseEasing(token: string): string | undefined {
  if (!token.startsWith("ease-")) {
    return undefined;
  }

  if (EASING_MAP[token]) {
    return EASING_MAP[token];
  }

  const raw = token.slice(5).trim();
  if (!raw) {
    return undefined;
  }

  return raw;
}

type ClassTokens = Iterable<string> | ArrayLike<string>;

function asTokenArray(classList: ClassTokens): string[] {
  return Array.from(classList as ArrayLike<string>);
}

export function parseStaggerValue(classList: ClassTokens): number | undefined {
  for (const token of asTokenArray(classList)) {
    const value = parsePositiveInt(token, "stagger-");
    if (value !== undefined) {
      return value;
    }
  }

  return undefined;
}

export function parseClassTokens(classList: ClassTokens): ParsedConfig {
  const parsed: ParsedConfig = {
    infinite: false,
    once: false,
    inview: false,
    repeatInview: false,
    forceMotion: false
  };

  for (const token of asTokenArray(classList)) {
    if (!parsed.animation && ANIMATION_CLASSES.has(token)) {
      parsed.animation = token;
      continue;
    }

    const duration = parsePositiveInt(token, "dur-");
    if (duration !== undefined) {
      parsed.duration = duration;
      continue;
    }

    const delay = parsePositiveInt(token, "delay-");
    if (delay !== undefined) {
      parsed.delay = delay;
      continue;
    }

    const repeat = parsePositiveInt(token, "repeat-");
    if (repeat !== undefined) {
      parsed.repeat = repeat;
      continue;
    }

    const dist = parsePositiveInt(token, "dist-");
    if (dist !== undefined) {
      parsed.dist = dist;
      continue;
    }

    const scale = parsePositiveInt(token, "scale-");
    if (scale !== undefined) {
      parsed.scale = scale;
      continue;
    }

    const blur = parsePositiveInt(token, "blur-");
    if (blur !== undefined) {
      parsed.blur = blur;
      continue;
    }

    const ease = parseEasing(token);
    if (ease) {
      parsed.ease = ease;
      continue;
    }

    if (token === "infinite") {
      parsed.infinite = true;
      parsed.repeat = "infinite";
      continue;
    }

    if (token === "once") {
      parsed.once = true;
      continue;
    }

    if (token === "inview") {
      parsed.inview = true;
      continue;
    }

    if (token === "repeat-inview") {
      parsed.repeatInview = true;
      continue;
    }

    if (token === "force-motion") {
      parsed.forceMotion = true;
    }
  }

  return parsed;
}
