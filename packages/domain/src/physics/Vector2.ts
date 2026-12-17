export class Vector2 {
  constructor(
    public readonly x: number,
    public readonly y: number,
  ) {}

  static readonly ZERO = new Vector2(0, 0);

  add(other: Vector2): Vector2 {
    return new Vector2(this.x + other.x, this.y + other.y);
  }

  sub(other: Vector2): Vector2 {
    return new Vector2(this.x - other.x, this.y - other.y);
  }

  scale(factor: number): Vector2 {
    return new Vector2(this.x * factor, this.y * factor);
  }

  withX(x: number): Vector2 {
    return new Vector2(x, this.y);
  }

  withY(y: number): Vector2 {
    return new Vector2(this.x, y);
  }

  length(): number {
    return Math.hypot(this.x, this.y);
  }
}
