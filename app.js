import {
  TYPES, TYPE_LABELS, effectiveness, describeEffectiveness,
  createInitialState, validateState, resetChecklistIfNewDay, localDateKey
} from "./domain.js";

const STORAGE_KEY = "pokeworld-helper-v1";
const $ = selector => document.querySelector(selector);
const appStatus = $("#app-status");
let state;
let editingPokemonId = null;
let lastNotified = new Set();
let statusTimer;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function showStatus(message, isError = false) {
  appStatus.textContent = message;
  appStatus.classList.toggle("error", isError);
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { appStatus.textContent = ""; }, 4500);
}

function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? validateState(JSON.parse(stored)) : createInitialState();
  } catch (error) {
    showStatus(`Não foi possível carregar os dados salvos: ${error.message}`, true);
    return createInitialState();
  }
}

function saveState(message) {
  try {
    state = resetChecklistIfNewDay(state);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    render();
    if (message) showStatus(message);
    return true;
  } catch (error) {
    showStatus(`Falha ao salvar neste navegador: ${error.message}`, true);
    return false;
  }
}

function makeOption(value, label) {
  const option = element("option", "", label);
  option.value = value;
  return option;
}

function fillTypeSelects() {
  const selects = [$("#team-form [name=type]"), $("#type-form [name=attack]"),
    $("#type-form [name=defense1]"), $("#type-form [name=defense2]")];
  for (const select of selects) {
    const optional = select.name === "defense2";
    select.replaceChildren(...(optional ? [makeOption("", "Nenhum")] : []),
      ...TYPES.map(type => makeOption(type, TYPE_LABELS[type])));
    if (optional) select.value = "";
  }
}

function render() {
  renderOverview();
  renderTeam();
  renderTasks();
  renderCaptures();
  renderReminders();
}

function renderOverview() {
  const date = new Date();
  $("#today-label").textContent = date.toLocaleDateString("pt-BR", {
    weekday: "long", day: "numeric", month: "long"
  });
  const completed = state.tasks.filter(task => task.done).length;
  $("#stat-team").textContent = `${state.roster.length} / 6`;
  $("#stat-tasks").textContent = `${completed} / ${state.tasks.length}`;
  $("#stat-captures").textContent = String(state.captures.length);
  $("#team-count").textContent = `${state.roster.length} / 6`;
  $("#capture-count").textContent = `${state.captures.length} captura${state.captures.length === 1 ? "" : "s"}`;
  $("#checklist-date").textContent = date.toLocaleDateString("pt-BR");

  const list = $("#overview-tasks");
  list.replaceChildren();
  if (!state.tasks.length) {
    list.append(element("p", "muted-copy", "Adicione tarefas no seu checklist diário."));
    return;
  }
  for (const task of state.tasks.slice(0, 4)) {
    const row = element("div", `compact-item${task.done ? " is-done" : ""}`);
    const mark = element("span", "mini-check", task.done ? "✓" : "");
    row.append(mark, element("span", "", task.name));
    list.append(row);
  }
}

function renderTeam() {
  const list = $("#team-list");
  list.replaceChildren();
  for (const pokemon of state.roster) {
    const card = element("article", "pokemon-card");
    const top = element("div", "pokemon-card-top");
    const monogram = element("span", "pokemon-monogram", pokemon.name.trim().slice(0, 1).toUpperCase());
    const identity = element("div", "pokemon-identity");
    identity.append(element("h3", "", pokemon.name), element("span", "muted-copy", `Nível ${pokemon.level}`));
    const type = element("span", `type-chip type-${pokemon.type}`, TYPE_LABELS[pokemon.type]);
    top.append(monogram, identity, type);
    const moves = element("div", "move-list");
    if (pokemon.moves.length) {
      pokemon.moves.forEach(move => moves.append(element("span", "move-chip", move)));
    } else {
      moves.append(element("span", "muted-copy", "Nenhum golpe anotado"));
    }
    const actions = element("div", "card-actions");
    const edit = element("button", "text-button", "Editar");
    edit.type = "button";
    edit.addEventListener("click", () => beginEditPokemon(pokemon));
    const remove = element("button", "text-button danger-text", "Remover");
    remove.type = "button";
    remove.addEventListener("click", () => {
      state.roster = state.roster.filter(item => item.id !== pokemon.id);
      if (editingPokemonId === pokemon.id) resetPokemonForm();
      saveState("Pokémon removido do time.");
    });
    actions.append(edit, remove);
    card.append(top, moves, actions);
    list.append(card);
  }
  if (!state.roster.length) list.append(element("p", "empty-state wide-empty", "Seu time ainda está vazio. Adicione seu primeiro Pokémon acima."));
}

function beginEditPokemon(pokemon) {
  editingPokemonId = pokemon.id;
  const form = $("#team-form");
  form.elements.name.value = pokemon.name;
  form.elements.level.value = pokemon.level;
  form.elements.type.value = pokemon.type;
  form.elements.moves.value = pokemon.moves.join(", ");
  $("#team-form-title").textContent = "Editar Pokémon";
  $("#team-submit").textContent = "Salvar alterações";
  $("#team-cancel").classList.remove("hidden");
  form.elements.name.focus();
}

function resetPokemonForm() {
  editingPokemonId = null;
  $("#team-form").reset();
  $("#team-form-title").textContent = "Adicionar Pokémon";
  $("#team-submit").textContent = "Adicionar ao time";
  $("#team-cancel").classList.add("hidden");
}

function renderTasks() {
  const list = $("#task-list");
  list.replaceChildren();
  $("#empty-tasks").classList.toggle("hidden", state.tasks.length !== 0);
  for (const task of state.tasks) {
    const row = element("div", `task-row${task.done ? " is-done" : ""}`);
    const label = element("label", "task-label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    checkbox.setAttribute("aria-label", `Marcar ${task.name} como concluída`);
    checkbox.addEventListener("change", () => {
      task.done = checkbox.checked;
      saveState();
    });
    label.append(checkbox, element("span", "", task.name));
    const actions = element("div", "task-actions");
    const edit = element("button", "text-button", "Editar");
    edit.type = "button";
    edit.addEventListener("click", () => {
      const updatedName = window.prompt("Nome da tarefa:", task.name)?.trim();
      if (!updatedName) return;
      if (updatedName.length > 90) {
        showStatus("O nome da tarefa deve ter até 90 caracteres.", true);
        return;
      }
      task.name = updatedName;
      saveState("Tarefa atualizada.");
    });
    const remove = element("button", "icon-button", "×");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remover tarefa ${task.name}`);
    remove.addEventListener("click", () => {
      state.tasks = state.tasks.filter(item => item.id !== task.id);
      saveState("Tarefa removida.");
    });
    actions.append(edit, remove);
    row.append(label, actions);
    list.append(row);
  }
}

function renderCaptures() {
  const list = $("#capture-list");
  list.replaceChildren();
  const search = $("#capture-search").value.trim().toLocaleLowerCase("pt-BR");
  const captures = [...state.captures].reverse().filter(capture =>
    capture.name.toLocaleLowerCase("pt-BR").includes(search));
  $("#empty-captures").classList.toggle("hidden", captures.length !== 0);
  for (const capture of captures) {
    const row = element("article", "capture-card");
    const icon = element("span", `capture-icon${capture.shiny ? " shiny" : ""}`, capture.shiny ? "✦" : "◉");
    const details = element("div", "capture-details");
    const title = element("div", "capture-title");
    title.append(element("h3", "", capture.name));
    if (capture.shiny) title.append(element("span", "shiny-badge", "SHINY"));
    details.append(title, element("p", "", capture.location));
    if (capture.createdAt) details.append(element("span", "capture-date", capture.createdAt));
    const remove = element("button", "text-button danger-text", "Remover");
    remove.type = "button";
    remove.addEventListener("click", () => {
      state.captures = state.captures.filter(item => item.id !== capture.id);
      saveState("Captura removida.");
    });
    row.append(icon, details, remove);
    list.append(row);
  }
}

function renderReminders() {
  const list = $("#reminder-list");
  list.replaceChildren();
  for (const reminder of [...state.reminders].sort((a, b) => a.time.localeCompare(b.time))) {
    const row = element("article", "reminder-card");
    row.append(element("span", "reminder-clock", "◷"), element("strong", "reminder-time", reminder.time),
      element("span", "reminder-label", reminder.label));
    const remove = element("button", "icon-button", "×");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remover lembrete ${reminder.label}`);
    remove.addEventListener("click", () => {
      state.reminders = state.reminders.filter(item => item.id !== reminder.id);
      saveState("Lembrete removido.");
    });
    row.append(remove);
    list.append(row);
  }
  updateNotificationStatus();
}

function updateNotificationStatus() {
  const status = $("#notification-status");
  const button = $("#notification-enable");
  if (!("Notification" in window)) {
    status.textContent = "Este navegador não oferece notificações.";
    button.classList.add("hidden");
  } else if (Notification.permission === "granted") {
    status.textContent = "Notificações permitidas neste navegador.";
    button.classList.add("hidden");
  } else if (Notification.permission === "denied") {
    status.textContent = "Notificações bloqueadas. Altere a permissão nas configurações do navegador.";
    button.classList.add("hidden");
  } else {
    status.textContent = "Permita notificações para receber avisos enquanto o app estiver aberto.";
    button.classList.remove("hidden");
  }
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function showTypeResult(attack, defenseTypes) {
  const multiplier = effectiveness(attack, defenseTypes);
  const result = describeEffectiveness(multiplier);
  const target = $("#type-result");
  target.className = `type-result tone-${result.tone}`;
  target.replaceChildren(
    element("span", "result-symbol", result.tone === "strong" ? "↑" : result.tone === "weak" ? "↓" : result.tone === "immune" ? "⊘" : "→"),
    (() => {
      const copy = element("div");
      copy.append(element("strong", "", result.title), element("p", "", `${result.detail} contra ${defenseTypes.map(type => TYPE_LABELS[type]).join(" / ")}.`));
      return copy;
    })()
  );
}

function checkReminders() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const day = localDateKey(now);
  for (const reminder of state.reminders) {
    const key = `${day}:${reminder.id}`;
    if (reminder.time === time && !lastNotified.has(key)) {
      lastNotified.add(key);
      new Notification("PokeWorld Helper", { body: reminder.label, tag: key });
    }
  }
  if (lastNotified.size > 200) lastNotified = new Set([...lastNotified].slice(-100));
}

function switchView(name) {
  document.querySelectorAll(".tab").forEach(tab => tab.classList.toggle("active", tab.dataset.view === name));
  document.querySelectorAll(".view").forEach(view => view.classList.toggle("active", view.id === `view-${name}`));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => switchView(tab.dataset.view)));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => switchView(button.dataset.go)));

$("#team-form").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  const name = form.elements.name.value.trim();
  const level = Number(form.elements.level.value);
  const type = form.elements.type.value;
  const moves = form.elements.moves.value.split(",").map(move => move.trim()).filter(Boolean).slice(0, 4);
  if (!name || !Number.isInteger(level) || level < 1 || level > 100 || !TYPES.includes(type)) {
    showStatus("Confira o nome, nível (1 a 100) e tipo do Pokémon.", true);
    return;
  }
  const pokemon = { id: editingPokemonId ?? makeId(), name, level, type, moves };
  const wasEditing = Boolean(editingPokemonId);
  if (editingPokemonId) {
    state.roster = state.roster.map(item => item.id === editingPokemonId ? pokemon : item);
  } else {
    if (state.roster.length >= 6) {
      showStatus("O time já tem seis Pokémon. Remova um antes de adicionar outro.", true);
      return;
    }
    state.roster.push(pokemon);
  }
  resetPokemonForm();
  saveState(wasEditing ? "Pokémon atualizado." : "Pokémon adicionado ao time.");
});
$("#team-cancel").addEventListener("click", resetPokemonForm);

$("#type-form").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  const defenseTypes = [form.elements.defense1.value, form.elements.defense2.value].filter(Boolean);
  showTypeResult(form.elements.attack.value, defenseTypes);
});

$("#task-form").addEventListener("submit", event => {
  event.preventDefault();
  const input = event.currentTarget.elements.name;
  const name = input.value.trim();
  if (!name) return;
  state.tasks.push({ id: makeId(), name, done: false });
  input.value = "";
  saveState("Tarefa adicionada.");
});

$("#capture-form").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  const name = form.elements.name.value.trim();
  const location = form.elements.location.value.trim();
  if (!name || !location) return;
  state.captures.push({
    id: makeId(), name, location, shiny: form.elements.shiny.checked,
    createdAt: new Date().toLocaleDateString("pt-BR")
  });
  form.reset();
  saveState("Captura registrada.");
});
$("#capture-search").addEventListener("input", renderCaptures);

$("#reminder-form").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  state.reminders.push({ id: makeId(), time: form.elements.time.value, label: form.elements.label.value.trim() });
  form.reset();
  saveState("Lembrete adicionado.");
});

$("#notification-enable").addEventListener("click", async () => {
  if (!("Notification" in window)) return updateNotificationStatus();
  try {
    await Notification.requestPermission();
    updateNotificationStatus();
    showStatus(Notification.permission === "granted" ? "Notificações ativadas." : "Permissão de notificação não concedida.");
  } catch (error) {
    showStatus(`Não foi possível solicitar permissão: ${error.message}`, true);
  }
});

$("#export-data").addEventListener("click", () => {
  const blob = new Blob([`${JSON.stringify(state, null, 2)}\n`], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `pokeworld-helper-${localDateKey()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showStatus("Backup JSON exportado.");
});

$("#import-data").addEventListener("click", () => $("#import-file").click());
$("#import-file").addEventListener("change", async event => {
  const file = event.currentTarget.files?.[0];
  if (!file) return;
  try {
    const imported = validateState(JSON.parse(await file.text()));
    state = imported;
    if (saveState("Backup importado com sucesso.")) resetPokemonForm();
  } catch (error) {
    showStatus(`Não foi possível importar o arquivo: ${error.message}`, true);
  } finally {
    event.currentTarget.value = "";
  }
});

fillTypeSelects();
state = loadState();
state = resetChecklistIfNewDay(state);
render();
setInterval(() => {
  const updated = resetChecklistIfNewDay(state);
  if (updated !== state) {
    state = updated;
    saveState("Checklist reiniciado para o novo dia.");
  }
  checkReminders();
}, 15_000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    const updated = resetChecklistIfNewDay(state);
    if (updated !== state) {
      state = updated;
      saveState("Checklist reiniciado para o novo dia.");
    }
    checkReminders();
  }
});