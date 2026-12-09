// Atom: a DOM element with a class name and optional text. Player text is always set as plain
// text (textContent), never as HTML (design-notes 1.18).
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
