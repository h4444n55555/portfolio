export type RoomOptions = {
  /** Width of the drawing in art pixels; the 240-wide scene stays centred. */
  cols?: number;
  /** Local time as a decimal hour, 0 to 24. */
  hour?: number;
  /** Seconds since the animation began. */
  t?: number;
  rain?: boolean;
  /** Dissolve the floor at both edges instead of running it full width. */
  fade?: boolean;
  /** Soft pool of shade and lamplight on the wall. */
  shade?: boolean;
};
export const H: number;
export const SCENE: number;
export function draw(canvas: HTMLCanvasElement, options?: RoomOptions): void;
