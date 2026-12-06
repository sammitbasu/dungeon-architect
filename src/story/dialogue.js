// A dialogue is a list of lines; a line may offer choices, and a choice may set flags (Mercy,
// Dread) and add its own reply lines. Pure and UI-free.
// line: { who?, text, vael?, choices?: [{ text, set?: { flag: amount }, then?: [lines] }], input? }

export function createDialogue(lines, flags = {}) {
  const queue = [...lines];
  let i = 0;
  return {
    flags,
    get current() {
      return queue[i] ?? null;
    },
    get done() {
      return i >= queue.length;
    },
    next() {
      const line = queue[i];
      if (line && !line.choices) i++;
      return queue[i] ?? null;
    },
    choose(k) {
      const line = queue[i];
      const c = line?.choices?.[k];
      if (!c) return queue[i] ?? null;
      for (const [f, n] of Object.entries(c.set || {})) flags[f] = (flags[f] || 0) + n;
      queue.splice(i + 1, 0, ...(c.then || []));
      i++;
      return queue[i] ?? null;
    },
  };
}

export function fillName(text, name) {
  return text.replaceAll('{name}', name || 'Wren');
}
