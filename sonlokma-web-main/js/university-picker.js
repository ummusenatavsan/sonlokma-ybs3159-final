const collator = new Intl.Collator('tr');
const fold = (value) => value.trim().toLocaleLowerCase('tr-TR').normalize('NFD')
  .replace(/\p{M}/gu, '').replaceAll('ı', 'i');

export function createUniversityPicker(select, directory, onChange) {
  const records = directory.map((record) => ({ ...record, searchName: fold(record.name), searchCity: fold(record.city ?? '') }))
    .sort((a, b) => collator.compare(a.name, b.name));
  const input = document.createElement('input');
  const list = document.createElement('ul');
  const status = document.createElement('p');
  input.type = 'text';
  input.id = select.id + '-arama';
  input.placeholder = 'Üniversite Seçin';
  input.autocomplete = 'off';
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-required', 'true');
  input.setAttribute('aria-describedby', select.id + '-hata ' + select.id + '-durum');
  list.id = select.id + '-secenekler';
  list.className = 'account-universities';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Üniversiteler');
  input.setAttribute('aria-controls', list.id);
  list.hidden = true;
  status.id = select.id + '-durum';
  status.className = 'account-universities__status';
  status.setAttribute('role', 'status');

  const label = select.labels[0];
  label.htmlFor = input.id;
  select.hidden = true;
  select.replaceChildren(new Option('', ''), ...records.map((record) => new Option(record.name, record.name)));
  select.after(input, list, status);
  let matches = [];
  let active = -1;
  let open = false;

  function close() {
    open = false;
    active = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    list.hidden = true;
    status.textContent = select.value ? onChange(select.value) : '';
  }

  function choose(name) {
    select.value = name;
    input.value = select.value;
    close();
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function render(query) {
    const key = fold(query);
    matches = records.filter((record) => record.searchName.includes(key) || record.searchCity.includes(key))
      .sort((a, b) => Number(b.searchName.startsWith(key)) - Number(a.searchName.startsWith(key)));
    active = -1;
    input.removeAttribute('aria-activedescendant');
    list.replaceChildren(...matches.map((record, index) => {
      const item = document.createElement('li');
      item.id = list.id + '-' + index;
      item.dataset.index = index;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(record.name === select.value));
      item.textContent = record.name;
      return item;
    }));
    open = true;
    list.hidden = !matches.length;
    list.scrollTop = 0;
    input.setAttribute('aria-expanded', String(matches.length > 0));
    status.textContent = matches.length ? '' : 'Üniversite Bulunamadı.';
  }

  function setActive(index) {
    const previous = list.children[active];
    if (previous) previous.setAttribute('aria-selected', String(matches[active].name === select.value));
    active = index;
    const item = list.children[index];
    item.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', item.id);
    const bounds = list.getBoundingClientRect();
    const row = item.getBoundingClientRect();
    if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom;
    if (row.top < bounds.top) list.scrollTop -= bounds.top - row.top;
  }

  input.addEventListener('focus', () => render(''));
  input.addEventListener('click', () => { if (!open) render(''); });
  input.addEventListener('input', () => {
    if (input.value !== select.value) select.value = '';
    render(input.value);
  });
  input.addEventListener('blur', () => { input.value = select.value; close(); });
  list.addEventListener('pointerdown', (event) => event.preventDefault());
  list.addEventListener('click', (event) => {
    const option = event.target.closest('[role=option]');
    if (option) choose(matches[Number(option.dataset.index)].name);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      input.value = select.value;
      close();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) render(select.value === input.value ? '' : input.value);
      if (!matches.length) return;
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      setActive(active < 0 && direction < 0 ? matches.length - 1
        : (active + direction + matches.length) % matches.length);
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      if (active >= 0) choose(matches[active].name);
    }
  });
  return { input, choose };
}
