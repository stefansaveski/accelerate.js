import { describe, expect, it } from "vitest";
import { ANIMATION_CLASSES, parseClassTokens } from "../src/core/parser";

describe("parseClassTokens", () => {
  it("parses composable utility classes", () => {
    const parsed = parseClassTokens([
      "anim",
      "slide-up",
      "dur-250",
      "delay-50",
      "ease-out",
      "repeat-2",
      "inview",
      "repeat-inview",
      "dist-24",
      "scale-105",
      "blur-4"
    ]);

    expect(parsed.animation).toBe("slide-up");
    expect(parsed.duration).toBe(250);
    expect(parsed.delay).toBe(50);
    expect(parsed.ease).toBe("cubic-bezier(0, 0, 0.2, 1)");
    expect(parsed.repeat).toBe(2);
    expect(parsed.inview).toBe(true);
    expect(parsed.repeatInview).toBe(true);
    expect(parsed.dist).toBe(24);
    expect(parsed.scale).toBe(105);
    expect(parsed.blur).toBe(4);
  });

  it("ignores invalid numeric tokens", () => {
    const parsed = parseClassTokens(["anim", "fade-in", "dur-fast", "delay-a", "dist-abc"]);

    expect(parsed.animation).toBe("fade-in");
    expect(parsed.duration).toBeUndefined();
    expect(parsed.delay).toBeUndefined();
    expect(parsed.dist).toBeUndefined();
  });

  it("supports infinite and force-motion", () => {
    const parsed = parseClassTokens(["anim", "spin", "infinite", "force-motion"]);

    expect(parsed.animation).toBe("spin");
    expect(parsed.infinite).toBe(true);
    expect(parsed.repeat).toBe("infinite");
    expect(parsed.forceMotion).toBe(true);
  });

  it("contains 100 supported animation classes", () => {
    expect(ANIMATION_CLASSES.size).toBe(100);

    const parsed = parseClassTokens(["anim", "zoom-spin-in", "dur-350"]);
    expect(parsed.animation).toBe("zoom-spin-in");
  });
});
