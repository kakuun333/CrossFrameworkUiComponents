export interface ListMove { itemId: string; fromIndex: number; toIndex: number }
export function mountListReorder(list: HTMLElement): {
  update(callback?: (move: ListMove) => void): void
  destroy(): void
}
