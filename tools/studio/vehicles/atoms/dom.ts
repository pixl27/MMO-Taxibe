// Atom: tiny DOM helpers for the editor's panel. Text always goes in as text, never as HTML.

type Child = Node | string | false | undefined;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<Record<string, string>> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value !== undefined) element.setAttribute(name, value);
  }
  for (const child of children) if (child) element.append(child);
  return element;
}

export function button(label: string, onClick: () => void, title?: string): HTMLButtonElement {
  const element = el('button', { type: 'button', title });
  element.textContent = label;
  element.addEventListener('click', onClick);
  return element;
}

/** A labelled number input that calls onChange with the new value when it is valid. */
export function numberField(
  label: string,
  value: number,
  onChange: (value: number) => void,
  step = 0.01,
): HTMLLabelElement {
  const input = el('input', { type: 'number', step: String(step), value: String(value) });
  input.addEventListener('change', () => {
    const next = Number(input.value);
    if (input.value !== '' && Number.isFinite(next)) onChange(next);
  });
  return el('label', { class: 'field' }, el('span', {}, label), input);
}

export function textField(
  label: string,
  value: string,
  onChange: (value: string) => void,
): HTMLLabelElement {
  const input = el('input', { type: 'text', value });
  input.addEventListener('change', () => onChange(input.value.trim()));
  return el('label', { class: 'field' }, el('span', {}, label), input);
}
