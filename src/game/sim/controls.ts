import type { ShotDirection } from "./cricket";

export function shotDirectionFromKeyCode(code: string): ShotDirection | null {
  switch (code) {
    case "ArrowLeft":
    case "KeyA":
      return -1;
    case "Space":
      return 0;
    case "ArrowRight":
    case "KeyD":
      return 1;
    default:
      return null;
  }
}