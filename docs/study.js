"use strict";

const moduleId = "exam55-3-12";
const moduleHash = "#test/" + moduleId;
const groupTest = { id: "drug-groups", title: "Тест по классификации", questions: Object.keys(practiceQuestions) };
const savedTest = { id: "bookmarks", title: "Избранные вопросы", sample: 10, questions: [] };
const practiceEntries = [groupTest, savedTest].map(test => ({ test, title: test.title }));
Object.assign(bank.questions, practiceQuestions);

const study = { id: "study" };
const ratings = read(study, "ratings") ?? {};
const savedDrugs = new Set(read(study, "drugs") ?? []);
const savedQuestions = new Set((read(study, "questions") ?? []).filter(id => bank.questions[id]));
savedTest.questions = [...savedQuestions];
const levels = { new: "Не изучал", first: "Вижу впервые", learning: "Знаком, но не выучил", known: "Знаю" };
let catalogScroll = null;
const level = name => ratings[name] ?? "new";
const countOf = count => count + " " + plural(count, ["препарат", "препарата", "препаратов"]);
const normalizeDrug = value => value.toLowerCase().replaceAll("ё", "е").normalize("NFKC").trim();
const matchesDrug = (name, query) => normalizeDrug([name, ...drugGroups.get(name)].join(" ")).includes(normalizeDrug(query));

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS(svg.namespaceURI, "use");
  use.setAttribute("href", "#" + name);
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  return add(svg, use);
}

function pharmacyArt() {
  return document.querySelector("#pharmacy-art").content.cloneNode(true);
}

function action(name, label, handler) {
  const control = button("", handler, true);
  control.setAttribute("aria-label", label);
  control.title = label;
  control.classList.add("square");
  return add(control, icon(name));
}

function bookmark(id, refresh) {
  const drug = drugGroups.has(id);
  const saved = drug ? savedDrugs : savedQuestions;
  const control = action("bookmark", "", () => {
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    write(study, drug ? "drugs" : "questions", [...saved]);
    savedTest.questions = [...savedQuestions];
    update();
    refresh?.();
  });
  function update() {
    control.title = saved.has(id) ? "Убрать из избранного" : "В избранное";
    control.setAttribute("aria-label", control.title + (drug ? " · " + id : ""));
    control.setAttribute("aria-pressed", String(saved.has(id)));
  }
  update();
  return control;
}

function drugLink() {
  return add(link("", "#drugs", "drug-link"), icon("pill"), "Препараты · " + drugs.length, icon("chevron-right"));
}

function drugNav(active) {
  const nav = node("nav", "", { class: "drug-nav", "aria-label": "Препараты модуля 3" });
  for (const [tab, title, symbol, url] of [
    ["list", "Справочник", "library", "#drugs"],
    ["cards", "Карточки", "layers", "#cards"],
    ["test", "Тест", "list-checks", "#test/drug-groups"]
  ]) {
    const item = add(link("", url, "top-link"), icon(symbol), title);
    if (active === tab) item.setAttribute("aria-current", "page");
    add(nav, item);
  }
  return nav;
}

function drugPage(tab) {
  const page = node("div", "", { class: "study-page" });
  const back = add(link("", moduleHash, "back"), icon("arrow-left"), "Модуль 3 · ЦНС");
  return add(page, back, add(node("div", "", { class: "study-head" }),
    node("h1", "Препараты"), drugNav(tab)));
}

function selectBox(label, values) {
  const select = node("select", "", { "aria-label": label });
  for (const [value, title] of values) add(select, node("option", title, { value }));
  return select;
}

function groupPicker() {
  return selectBox("Группа", [["", "Все группы"], ...groups.map(group => [group, group])]);
}

function statusPicker() {
  return selectBox("Статус изучения", [["all", "Все статусы"], ["unknown", "Всё, кроме выученных"],
    ...Object.entries(levels), ["favorites", "Избранное"]]);
}

function accepts(name, status) {
  if (status === "favorites") return savedDrugs.has(name);
  if (status === "unknown") return level(name) !== "known";
  return status === "all" || level(name) === status;
}

function progressPanel(onChoose) {
  const count = status => drugs.filter(name => level(name) === status).length;
  const percent = Math.round(count("known") * 100 / drugs.length);
  const panel = node("section", "", { class: "study-progress", "aria-label": "Прогресс изучения" });
  const circle = node("strong", percent + "%", { class: "ring", "aria-label": "Выучено " + percent + "%" });
  circle.style.setProperty("--percent", percent + "%");
  add(panel, circle, add(node("div"), node("strong", countOf(drugs.length)), node("p", "Выучено " + count("known"), { class: "muted" })));
  for (const key of ["known", "learning", "first", "new"]) {
    const control = button("", () => onChoose(key));
    control.className = "metric";
    control.dataset.level = key;
    add(panel, add(control, node("strong", String(count(key))), levels[key]));
  }
  return panel;
}

function drugRow(name, refresh) {
  const title = link(name, "#cards/" + drugs.indexOf(name), "drug-name");
  const details = node("div", "", { class: "drug-groups" });
  for (const group of drugGroups.get(name)) add(details, node("p", groupLabel(name, group)));
  const state = node("span", levels[level(name)], { class: "state", "data-level": level(name) });
  return add(node("article", "", { class: "drug-row" }), title, details, state, bookmark(name, refresh));
}

function directory() {
  const page = drugPage("list");
  const search = node("input", "", { type: "search", placeholder: "Препарат или группа", "aria-label": "Поиск по справочнику" });
  const group = groupPicker();
  const status = statusPicker();
  const sort = selectBox("Порядок препаратов", [["source", "Как в таблице"], ["abc", "По алфавиту"]]);
  const list = node("section", "", { class: "catalog-list" });
  const found = node("p", "", { class: "catalog-status", "aria-live": "polite" });
  const controls = add(node("div", "", { class: "drug-tools" }), add(node("div", "", { class: "search-field" }), search), group, status, sort);
  function populate() {
    const selected = drugs.filter(name => matchesDrug(name, search.value) && accepts(name, status.value)
      && (!group.value || drugGroups.get(name).includes(group.value)));
    if (sort.value === "abc") selected.sort((a, b) => a.localeCompare(b, "ru"));
    found.textContent = countOf(selected.length) + " · По классификации из учебной таблицы";
    list.replaceChildren(...selected.map(name => drugRow(name, status.value === "favorites" ? populate : undefined)));
    if (!selected.length) add(list, node("p", "Нет препаратов с такими параметрами.", { class: "empty" }));
  }
  controls.addEventListener("input", populate);
  add(page, progressPanel(key => {
    status.value = status.value === key ? "all" : key;
    populate();
  }), controls, found, list);
  populate();
  show(page);
}

function cards(index) {
  const page = drugPage("cards");
  const body = node("div", "", { class: "deck" });
  const stage = node("section", "", { class: "stage" });
  const sidebar = node("aside", "", { class: "deck-side", "aria-label": "Все карточки" });
  const list = node("div", "", { class: "deck-list" });
  const search = node("input", "", { type: "search", placeholder: "Найти препарат", "aria-label": "Найти карточку" });
  const status = statusPicker();
  const group = groupPicker();
  if (index === "saved") status.value = "favorites";
  const progress = node("div");
  let order = [...drugs];
  let current = drugs[index] ?? read(study, "current") ?? drugs[0];
  const visible = () => order.filter(name => accepts(name, status.value) && matchesDrug(name, search.value)
    && (!group.value || drugGroups.get(name).includes(group.value)));
  const mobile = matchMedia("(max-width: 48rem)");
  const open = action("layers", "Все карточки", () => {
    sidebar.classList.add("opened");
    const selected = list.querySelector("[aria-current]");
    if (selected) list.scrollTop = selected.offsetTop - list.clientHeight / 2;
    close.focus({ preventScroll: true });
    stage.inert = true;
  });
  open.classList.add("mobile-only");
  function hideList() {
    if (!sidebar.classList.contains("opened")) return;
    sidebar.classList.remove("opened");
    stage.inert = false;
    open.focus({ preventScroll: true });
  }
  const close = action("x", "Закрыть список", hideList);
  close.classList.add("mobile-only");
  sidebar.addEventListener("keydown", event => { if (event.key === "Escape") hideList(); });
  const reset = action("rotate-ccw", "Сбросить оценки всех карточек", () => {
    if (!confirm("Сбросить оценки всех препаратов?")) return;
    for (const name of drugs) delete ratings[name];
    write(study, "ratings", ratings);
    clearFilters();
  });
  function clearFilters() {
    status.value = "all";
    group.value = search.value = "";
    render();
  }
  const title = node("h2");
  add(sidebar, add(node("div", "", { class: "line" }), title, reset, close), search, status, group, list);
  for (const field of [search, status, group]) field.addEventListener("input", () => render());
  function render() {
    const deck = visible();
    if (!deck.includes(current)) current = deck[0];
    const position = deck.indexOf(current);
    progress.replaceChildren(progressPanel(key => {
      status.value = status.value === key ? "all" : key;
      render();
    }));
    title.textContent = "Карточки · " + deck.length;
    list.replaceChildren();
    for (const name of deck) {
      const row = button(name, () => {
        current = name;
        hideList();
        render();
      });
      row.className = "deck-item";
      row.dataset.level = level(name);
      row.setAttribute("aria-label", name + " · " + levels[level(name)]);
      if (current === name) row.setAttribute("aria-current", "true");
      add(list, row);
    }
    const selected = list.querySelector("[aria-current]");
    if (selected) list.scrollTop = selected.offsetTop - list.clientHeight / 2;
    stage.replaceChildren();
    if (!deck.length) {
      const clear = button("Показать все", clearFilters, true);
      add(stage, node("h2", "В этой выборке карточек нет"), clear, open);
      add(list, button("Сбросить фильтры", clearFilters, true));
      return;
    }
    write(study, "current", current);
    const move = offset => {
      current = deck[(position + offset + deck.length) % deck.length];
      render();
    };
    const shuffle = action("shuffle", "Перемешать карточки", () => {
      order = shuffled(drugs);
      current = visible()[0];
      render();
    });
    const front = add(node("span", "", { class: "face front" }), node("small", "Препарат"), node("strong", current));
    const back = add(node("span", "", { class: "face reverse" }), node("small", "Групповая принадлежность"));
    for (const category of drugGroups.get(current)) add(back, node("strong", groupLabel(current, category)));
    const flip = node("button", "", { class: "flash", type: "button", "aria-pressed": "false" });
    back.setAttribute("aria-hidden", "true");
    add(flip, add(node("span", "", { class: "flip-inner" }), front, back),
      add(node("span", "", { class: "flip-hint" }), icon("repeat"), "Перевернуть"));
    flip.addEventListener("click", () => {
      const turned = flip.classList.toggle("turned");
      flip.setAttribute("aria-pressed", String(turned));
      front.setAttribute("aria-hidden", String(turned));
      back.setAttribute("aria-hidden", String(!turned));
    });
    const grades = node("div", "", { class: "grades" });
    for (const [key, symbol] of [["first", "eye"], ["learning", "brain"], ["known", "check"]]) {
      const grade = button(levels[key], () => {
        ratings[current] = key;
        write(study, "ratings", ratings);
        move(1);
      }, true);
      grade.dataset.level = key;
      grade.setAttribute("aria-pressed", String(level(current) === key));
      grade.prepend(icon(symbol));
      add(grades, grade);
    }
    const previous = action("arrow-left", "Предыдущая карточка", () => move(-1));
    const next = action("arrow-right", "Следующая карточка", () => move(1));
    previous.disabled = next.disabled = deck.length < 2;
    add(stage, add(node("div", "", { class: "line" }), previous,
      node("strong", (position + 1) + " из " + deck.length, { "aria-live": "polite" }), next, open, shuffle,
      bookmark(current, status.value === "favorites" ? render : undefined)), flip, grades);
  }
  add(page, progress, add(body, stage, sidebar));
  show(page);
  render();
  const resize = () => {
    if (!mobile.matches) hideList();
  };
  mobile.addEventListener("change", resize);
  window.addEventListener("hashchange", () => mobile.removeEventListener("change", resize), { once: true });
}

function groupSetup(card, result) {
  const mode = selectBox("Направление", [["mixed", "Смешанный режим"], ["forward", "Препарат → группа"], ["reverse", "Группа → препарат"]]);
  const status = statusPicker();
  const selectedGroups = new Set();
  const groupSummary = node("summary", "Все группы");
  const groupOptions = node("div", "", { class: "group-options" });
  const groupMenu = add(node("details", "", { class: "group-menu" }), groupSummary, groupOptions);
  const clearGroups = button("Сбросить выбор", () => {
    selectedGroups.clear();
    for (const field of groupOptions.querySelectorAll("input")) field.checked = false;
    update();
  }, true);
  add(groupOptions, clearGroups);
  for (const group of groups) {
    const field = node("input", "", { type: "checkbox" });
    field.onchange = () => {
      if (field.checked) selectedGroups.add(group);
      else selectedGroups.delete(group);
      update();
    };
    add(groupOptions, add(node("label"), field, group));
  }
  const length = selectBox("Размер попытки", []);
  const mix = node("input", "", { type: "checkbox", checked: "" });
  const mixAnswers = node("input", "", { type: "checkbox", checked: "" });
  const setup = node("div", "", { class: "setup practice-setup" });
  for (const [label, field] of [["Направление", mode], ["Какие препараты", status], ["Размер попытки", length]]) {
    add(setup, add(node("label", label), field));
  }
  add(setup, groupMenu, add(node("label"), mix, "Перемешать вопросы"), add(node("label"), mixAnswers, "Перемешать варианты ответов"));
  const info = node("p", "", { "aria-live": "polite" });
  const subset = () => practicePairs.filter(pair => (!selectedGroups.size || selectedGroups.has(pair.group)) && accepts(pair.name, status.value));
  const begin = button("Начать тест", () => {
    const pool = mix.checked ? shuffled(subset()) : subset();
    const order = pool.slice(0, Number(length.value)).map((pair, i) => {
      const direction = mode.value === "mixed" ? (i % 2 ? "reverse" : "forward") : mode.value;
      return pair[direction];
    });
    if (order.length) start(groupTest, order, mixAnswers.checked);
  });
  function update() {
    groupSummary.textContent = selectedGroups.size ? "Выбрано групп: " + selectedGroups.size : "Все группы";
    clearGroups.disabled = !selectedGroups.size;
    const count = subset().length;
    const previous = length.value;
    length.replaceChildren();
    for (const size of [10, 20, 30, 50]) {
      if (size < count) add(length, node("option", questions(size), { value: size }));
    }
    add(length, node("option", "Все вопросы (" + count + ")", { value: count }));
    if (previous && [...length.options].some(option => option.value === previous)) length.value = previous;
    info.textContent = count ? "В выборке " + questions(count) + ". Каждая группа препарата проверяется отдельно."
      : "В выборке нет препаратов. Измените группу или статус.";
    length.disabled = begin.disabled = !count;
  }
  status.onchange = update;
  update();
  const actions = add(node("div", "", { class: "actions" }), begin);
  if (result) add(actions, button("Последний результат — " + score(result), () => results(groupTest, result), true));
  add(card, setup, info, actions);
}

function favorites() {
  const page = node("div", "", { class: "favorites" });
  const tools = add(node("div", "", { class: "actions" }), link("Вопросы", "#favorites", "btn"),
    link("Препараты", "#favorites/drugs", "btn"));
  const showDrugs = location.hash === "#favorites/drugs";
  tools.children[showDrugs ? 0 : 1].classList.add("secondary");
  add(page, node("h1", "Избранное"), tools);
  const items = showDrugs ? savedDrugs : savedQuestions;
  const list = node("section", "", { class: "catalog-list" });
  if (items.size) {
    add(tools, showDrugs ? link("Повторить карточки", "#cards/saved", "btn secondary")
      : link("Решить избранные", "#test/bookmarks", "btn secondary"));
    for (const id of items) {
      if (showDrugs) add(list, drugRow(id, favorites));
      else {
        const q = bank.questions[id];
        const entry = add(node("details"), node("summary", q.text));
        for (const index of q.correct) add(entry, node("p", q.options[index], { class: "correct" }));
        add(list, add(node("article", "", { class: "line" }), entry, bookmark(id, favorites)));
      }
    }
  } else add(list, node("p", showDrugs ? "Добавляйте препараты закладкой в справочнике или на карточке."
    : "Нажмите на закладку в тесте или разборе, чтобы сохранить вопрос.", { class: "empty" }));
  if (!showDrugs && !items.size && (read(savedTest, "draft") || read(savedTest, "result"))) {
    add(tools, link("Мои попытки", "#test/bookmarks", "btn secondary"));
  }
  add(page, list);
  show(page);
}

function studyRoute(hash) {
  const [section, index] = hash.split("/");
  const isDrugs = ["#drugs", "#cards"].includes(section) || hash.startsWith("#test/drug-groups");
  const isSaved = section === "#favorites" || hash.startsWith("#test/bookmarks");
  if (isDrugs || isSaved) document.querySelector(isDrugs ? '[href="#drugs"]' : '[href="#favorites"]').setAttribute("aria-current", "page");
  if (section === "#favorites") favorites();
  else if (section === "#drugs") directory();
  else if (section === "#cards") cards(index);
  else return false;
  return true;
}

for (const [i, item] of document.querySelectorAll(".top-nav a").entries()) {
  item.prepend(icon(["layers", "book-open", "pill", "bookmark"][i]));
}
main.addEventListener("click", event => {
  if (event.target.closest(".test-row a")) catalogScroll = { y: scrollY, filter: activeFilter };
});
window.addEventListener("hashchange", route);
const welcome = document.querySelector(".welcome");
welcome.prepend(pharmacyArt());
welcome.onclick = () => welcome.remove();
setTimeout(() => welcome.remove(), 2050);
route();
