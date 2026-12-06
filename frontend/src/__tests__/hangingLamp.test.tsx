import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { HangingLampToggle } from "@/components/shared/HangingLampToggle";

describe("HangingLampToggle", () => {
  beforeEach(() => {
    document.documentElement.classList.remove("dark");
    delete document.documentElement.dataset.theme;
    localStorage.clear();
  });

  it("toggles dark and light mode when clicked or pulled down", () => {
    render(<HangingLampToggle />);
    const cord = screen.getByTestId("hanging-lamp-cord");
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    // Click toggle -> switches to dark
    fireEvent.click(cord);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");

    // Drag down -> switches back to light
    fireEvent.pointerDown(cord, { button: 0, clientY: 100 });
    fireEvent.pointerMove(cord, { clientY: 126 });
    fireEvent.pointerUp(cord, { clientY: 126 });
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
