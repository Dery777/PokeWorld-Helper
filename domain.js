export const TYPES = [
  "normal", "fire", "water", "electric", "grass", "ice", "fighting",
  "poison", "ground", "flying", "psychic", "bug", "rock", "ghost",
  "dragon", "dark", "steel", "fairy"
];

export const TYPE_LABELS = {
  normal: "Normal", fire: "Fogo", water: "Água", electric: "Elétrico",
  grass: "Grama", ice: "Gelo", fighting: "Lutador", poison: "Veneno",
  ground: "Terrestre", flying: "Voador", psychic: "Psíquico", bug: "Inseto",
  rock: "Pedra", ghost: "Fantasma", dragon: "Dragão", dark: "Sombrio",
  steel: "Aço", fairy: "Fada"
};

const EFFECTIVENESS = {
  normal: { rock: 0.5, ghost: 0, steel: 0.5 },
  fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  grass: { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
  ice: { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
  poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying: { grass: 2, fighting: 2, bug: 2, electric: 0.5, rock: 0.5, steel: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug: { grass: 2, psychic: 2, dark: 2, fire: 0.5, fighting: 0.5, poison: 0.5, flying: 0.5, ghost: 0.5, steel: 0.5, fairy: 0.5 },
  rock: { fire: 2, ice: 2, flying: 2, bug: 2, fighting: 0.5, ground: 0.5, steel: 0.5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel: { ice: 2, rock: 2, fairy: 2, fire: 0.5, water: 0.5, electric: 0.5, steel: 0.5 },
  fairy: { fighting: 2, dragon: 2, dark: 2, fire: 0.5, poison: 0.5, steel: 0.5 }
};

export function effectiveness(attackType, defenseTypes) {
  if (!TYPES.includes(attackType) || !Array.isArray(defenseTypes) ||
      defenseTypes.length < 1 || defenseTypes.some(type => !TYPES.includes(type))) {
    throw new TypeError("Selecione tipos válidos para calcular a efetividade.");
  }
  return defenseTypes.reduce((multiplier, type) => multiplier * (EFFECTIVENESS[attackType][type] ?? 1), 1);
}

export function describeEffectiveness(multiplier) {
  if (multiplier === 0) return { title: "Sem efeito", detail: "Este golpe não causa dano.", tone: "immune" };
  if (multiplier > 1) return { title: "Super efetivo", detail: `${formatMultiplier(multiplier)} de dano`, tone: "strong" };
  if (multiplier < 1) return { title: "Pouco efetivo", detail: `${formatMultiplier(multiplier)} de dano`, tone: "weak" };
  return { title: "Dano neutro", detail: "Multiplicador ×1", tone: "neutral" };
}

function formatMultiplier(multiplier) {
  return `×${Number.isInteger(multiplier) ? multiplier : multiplier.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}`;
}

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function resetChecklistIfNewDay(state, today = localDateKey()) {
  if (state.checklistDate === today) return state;
  return {
    ...state,
    checklistDate: today,
    tasks: state.tasks.map(task => ({ ...task, done: false }))
  };
}

export function createInitialState(today = localDateKey()) {
  return {
    version: 1,
    roster: [],
    tasks: [
      { id: "hatchery-eggs", name: "Conferir ovos do Hatchery", done: false },
      { id: "daily-quests", name: "Fazer quests diárias", done: false },
      { id: "events", name: "Verificar eventos e recompensas", done: false }
    ],
    checklistDate: today,
    captures: [],
    reminders: []
  };
}

export function validateState(value, today = localDateKey()) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("O arquivo não contém um objeto JSON válido.");
  }
  if (!Array.isArray(value.roster) || value.roster.length > 6 ||
      !Array.isArray(value.tasks) || !Array.isArray(value.captures) ||
      !Array.isArray(value.reminders)) {
    throw new TypeError("O JSON não tem o formato esperado do PokeWorld Helper.");
  }

  const roster = value.roster.map(pokemon => {
    if (!isRecord(pokemon) || !cleanText(pokemon.name, 40) ||
        !Number.isInteger(pokemon.level) || pokemon.level < 1 || pokemon.level > 100 ||
        !TYPES.includes(pokemon.type) || !Array.isArray(pokemon.moves) ||
        pokemon.moves.some(move => typeof move !== "string" || move.length > 40)) {
      throw new TypeError("Há um Pokémon inválido no arquivo JSON.");
    }
    return { id: validId(pokemon.id), name: cleanText(pokemon.name, 40), level: pokemon.level,
      type: pokemon.type, moves: pokemon.moves.map(move => move.trim()).filter(Boolean).slice(0, 4) };
  });
  const tasks = value.tasks.map(task => {
    if (!isRecord(task) || !cleanText(task.name, 90) || typeof task.done !== "boolean") {
      throw new TypeError("Há uma tarefa inválida no arquivo JSON.");
    }
    return { id: validId(task.id), name: cleanText(task.name, 90), done: task.done };
  });
  const captures = value.captures.map(capture => {
    if (!isRecord(capture) || !cleanText(capture.name, 50) ||
        !cleanText(capture.location, 100) || typeof capture.shiny !== "boolean") {
      throw new TypeError("Há uma captura inválida no arquivo JSON.");
    }
    return { id: validId(capture.id), name: cleanText(capture.name, 50),
      location: cleanText(capture.location, 100), shiny: capture.shiny,
      createdAt: typeof capture.createdAt === "string" ? capture.createdAt : "" };
  });
  const reminders = value.reminders.map(reminder => {
    if (!isRecord(reminder) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(reminder.time) ||
        !cleanText(reminder.label, 80)) {
      throw new TypeError("Há um lembrete inválido no arquivo JSON.");
    }
    return { id: validId(reminder.id), time: reminder.time, label: cleanText(reminder.label, 80) };
  });
  return resetChecklistIfNewDay({
    version: 1, roster, tasks,
    checklistDate: typeof value.checklistDate === "string" ? value.checklistDate : "",
    captures, reminders
  }, today);
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value, maxLength) {
  return typeof value === "string" && value.trim() && value.length <= maxLength
    ? value.trim()
    : "";
}

function validId(value) {
  return typeof value === "string" && /^[\w-]{1,80}$/.test(value)
    ? value
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
