// Small helpers for building the page. Text is always added as text, never as
// HTML, so a customer named "<script>" is only a strange name.

/** h('p.note', { title: 'x' }, 'Hello') -> <p class="note" title="x">Hello</p> */
export function h(tag, props = {}, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name);
  if (classes.length) el.className = classes.join(' ');
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key.startsWith('--')) el.style.setProperty(key, value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

let toastTimer;
export function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4000);
}

/** A labelled input. Read it later with new FormData(form). */
export function field(label, props, hint) {
  const id = `f-${props.name}`;
  return h('div.field', {},
    h('label', { for: id }, label),
    h('input', { id, autocomplete: 'off', ...props, 'aria-describedby': hint && `${id}-hint` }),
    hint && h('p.hint', { id: `${id}-hint` }, hint));
}

/** A row of radio buttons that looks like one control. */
export function choice(label, name, options, selected, onchange) {
  return h('fieldset.choice', { onchange },
    h('legend', {}, label),
    h('div', {}, options.map(([value, text]) => h('label', {},
      h('input', { type: 'radio', name, value, checked: value === selected }),
      h('span', {}, text)))));
}

/**
 * Opens a sheet with a form. `save` gets the form values and returns a problem
 * to show in the sheet, or null to close it.
 */
export function openForm({ title, body, action, save, done }) {
  const problem = h('p.problem', { role: 'alert' });
  const submit = h('button.primary', { type: 'submit' }, action);
  const form = h('form', {
    novalidate: true,
    oninput: () => { problem.textContent = ''; },
    onsubmit: async (e) => {
      e.preventDefault();
      if (submit.disabled) return; // a double tap must not save twice
      submit.disabled = true;
      problem.textContent = '';
      const result = await save(Object.fromEntries(new FormData(form)));
      submit.disabled = false;
      if (result) problem.textContent = result;
      else {
        dialog.close();
        if (done) toast(done);
      }
    },
  }, body, problem, submit);
  const dialog = openSheet(title, form);
  return dialog;
}

export function openSheet(title, ...body) {
  const dialog = h('dialog', { 'aria-label': title, onclose: () => dialog.remove() },
    h('header', {},
      h('h2', {}, title),
      h('button.close', { type: 'button', 'aria-label': 'Close', onclick: () => dialog.close() }, '×')),
    ...body);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
