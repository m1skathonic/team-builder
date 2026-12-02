
import { useEffect, useState } from "react";
import "./App.css";

const API = "https://pokeapi.co/api/v2";

const TYPES = [
  "normal", "fire", "water", "electric", "grass", "ice",
  "fighting", "poison", "ground", "flying", "psychic", "bug",
  "rock", "ghost", "dragon", "dark", "steel", "fairy",
];


const GENERATIONS = [
  { value: 1, label: "Generation I" },
  { value: 2, label: "Generation II" },
  { value: 3, label: "Generation III" },
  { value: 4, label: "Generation IV" },
  { value: 5, label: "Generation V" },
  { value: 6, label: "Generation VI" },
  { value: 7, label: "Generation VII" },
  { value: 8, label: "Generation VIII" },
  { value: 9, label: "Generation IX" },
];

const TYPE_ORDER_BY_GENERATION = {
  1: TYPES.filter((type) => !["dark", "steel", "fairy"].includes(type)),
  2: TYPES.filter((type) => type !== "fairy"),
  3: TYPES.filter((type) => type !== "fairy"),
  4: TYPES.filter((type) => type !== "fairy"),
  5: TYPES.filter((type) => type !== "fairy"),
  6: TYPES,
  7: TYPES,
  8: TYPES,
  9: TYPES,
  10: TYPES,
};

function generationNumber(generationName) {
  const match = generationName?.match(
    /generation-(ix|viii|vii|vi|iv|iii|ii|i)$/
  );

  if (!match) return 99;

  const values = {
    i: 1,
    ii: 2,
    iii: 3,
    iv: 4,
    v: 5,
    vi: 6,
    vii: 7,
    viii: 8,
    ix: 9,
    x: 10,
  };

  return values[match[1]] || 99;
}

function getRelationsForGeneration(typeData, generation) {
  const historical = typeData.past_damage_relations || [];

  // A historical entry applies through the generation named in its record.
  const applicable = historical
    .filter((entry) => generationNumber(entry.generation.name) >= generation)
    .sort(
      (a, b) =>
        generationNumber(a.generation.name) -
        generationNumber(b.generation.name)
    );

  return applicable[0]?.damage_relations || typeData.damage_relations;
}

function singleTypeEffectiveness(attackingType, defendingType, generation, typeData) {
  const attackData = typeData[attackingType];
  if (!attackData) return 1;

  const relations = getRelationsForGeneration(attackData, generation);

  if (relations.no_damage_to.some((item) => item.name === defendingType)) return 0;
  if (relations.half_damage_to.some((item) => item.name === defendingType)) return 0.5;
  if (relations.double_damage_to.some((item) => item.name === defendingType)) return 2;

  return 1;
}

function getDefensiveMultiplier(attackingType, defendingTypes, generation, typeData, ability) {
  let multiplier = defendingTypes.reduce(
    (result, defendingType) =>
      result * singleTypeEffectiveness(attackingType, defendingType, generation, typeData),
    1
  );

  const currentAbility = ability || "";

  const immunities = {
    levitate: ["ground"],
    "earth-eater": ["ground"],
    "flash-fire": ["fire"],
    "well-baked-body": ["fire"],
    "water-absorb": ["water"],
    "storm-drain": ["water"],
    "dry-skin": ["water"],
    "volt-absorb": ["electric"],
    "motor-drive": ["electric"],
    "lightning-rod": ["electric"],
    "sap-sipper": ["grass"],
  };

  if (immunities[currentAbility]?.includes(attackingType)) return 0;

  if (
    currentAbility === "thick-fat" &&
    ["fire", "ice"].includes(attackingType)
  ) {
    multiplier *= 0.5;
  }

  if (
    ["heatproof", "water-bubble"].includes(currentAbility) &&
    attackingType === "fire"
  ) {
    multiplier *= 0.5;
  }

  if (currentAbility === "purifying-salt" && attackingType === "ghost") {
    multiplier *= 0.5;
  }

  if (currentAbility === "fluffy" && attackingType === "fire") {
    multiplier *= 2;
  }

  if (currentAbility === "wonder-guard" && multiplier <= 1) {
    multiplier = 0;
  }

  return multiplier;
}

function formatMultiplier(value) {
  if (value === 0) return "0×";
  if (value === 0.25) return "0.25×";
  if (value === 0.5) return "0.5×";
  if (value === 1) return "1×";
  if (value === 2) return "2×";
  if (value === 4) return "4×";
  return `${value}×`;
}

function multiplierSymbol(value) {
  const symbols = {
    0: "✕",
    0.5: "▲",
    1: "—",
    2: <span className="multiplier-two-symbol">●</span>,
    4: "⊙",
  };

if (value === 0.25) {
  return (
    <span className="quarter-multiplier-symbol">
      ▲
    </span>
  );
}

  return symbols[value] ?? formatMultiplier(value);
}

function getCoverageColor(value) {
  if (value === 0) return "coverage-zero";

  const intensity = Math.min(Math.abs(value), 4);
  return value > 0
    ? `coverage-positive coverage-level-${intensity}`
    : `coverage-negative coverage-level-${intensity}`;
}

function getEffectiveAbilityForChart(member) {
  return member.abilityOverrideEnabled
    ? member.overrideAbility
    : member.defaultAbility;
}

function getEffectiveTypesForChart(member) {
  return member.typeOverrideEnabled
    ? member.overrideTypes.filter(Boolean)
    : member.defaultTypes.filter(Boolean);
}

const TYPE_AFFECTING_ABILITIES = new Set([
  "levitate",
  "flash-fire",
  "water-absorb",
  "volt-absorb",
  "motor-drive",
  "lightning-rod",
  "storm-drain",
  "sap-sipper",
  "dry-skin",
  "thick-fat",
  "heatproof",
  "wonder-guard",
  "fluffy",
  "purifying-salt",
  "earth-eater",
  "well-baked-body",
]);

async function getData(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`PokéAPI request failed: ${response.status}`);
  }
  return response.json();
}

function titleCase(value = "") {
  return value
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function megaLabel(name) {
  const suffix = name.replace(/^.*-mega-?/, "");
  const letter = suffix ? ` ${suffix.toUpperCase()}` : "";
  const base = name.replace(/-mega.*$/, "");
  return `Mega ${titleCase(base)}${letter}`;
}

function getTypes(pokemon) {
  return pokemon.types
    .sort((a, b) => a.slot - b.slot)
    .map((entry) => entry.type.name);
}

function getAbility(pokemon) {
  return pokemon.abilities?.[0]?.ability?.name || "";
}

function TypeBadge({ type, compact = false }) {
  if (!type) return null;

  return (
    <span
      className={`type-badge type-${type} ${compact ? "type-icon" : ""}`}
      title={titleCase(type)}
      aria-label={titleCase(type)}
    >
      {compact ? (
        <img
          src={`${import.meta.env.BASE_URL}type-icons/${type.toLowerCase()}.png`}
          alt={titleCase(type)}
        />
      ) : (
        titleCase(type)
      )}
    </span>
  );
}


function MoveSlot({
  move,
  moveOptions,
  allowAllMoves,
  onChange,
  index,
  pokemonIndex,
}) {
  const listId = `move-options-${pokemonIndex}-${index}`;

  return (
    <div className="move-slot">
      <input
        type="text"
        list={listId}
        placeholder={`Move ${index + 1}`}
        value={move?.input ?? (move?.name ? titleCase(move.name) : "")}
        onChange={(event) => onChange(event.target.value)}
      />

      <datalist id={listId}>
        {moveOptions.map((option) => (
          <option key={option.name} value={titleCase(option.name)} />
        ))}
      </datalist>

      {move?.name && (
        <div className="move-details">
          <TypeBadge type={move.type} />
          <span className={`damage-class damage-${move.damageClass || "unknown"}`}>
            {move.damageClass
              ? titleCase(move.damageClass)
              : "Loading details…"}
          </span>
        </div>
      )}
    </div>
  );
}

function PokemonRow({
  pokemon,
  index,
  draft,
  pokemonNames,
  abilities,
  allMoves,
  allowAllMoves,
  onDraftChange,
  onAdd,
  onRemove,
  onTypeChange,
  onTypeOverrideChange,
  onAbilityChange,
  onAbilityOverrideChange,
  onFormChange,
  onMoveChange,
}) {
  const moveOptions = allowAllMoves
    ? allMoves
    : (pokemon?.learnedMoves || []);
      console.log("PokemonRow props:", {
      index,
      pokemon,
      learnedMoves: pokemon?.learnedMoves?.length,
    });

  const canShowAbility =
    pokemon &&
    (TYPE_AFFECTING_ABILITIES.has(pokemon.defaultAbility) ||
      pokemon.abilityOverrideEnabled ||
      TYPE_AFFECTING_ABILITIES.has(pokemon.overrideAbility));

  return (
    <section className="team-member">
      <div className="team-row">
        <div className="pokemon-number">{index + 1}</div>

        <div className="pokemon-entry">
         {pokemon?.sprite ? (
        <img
          className="pokemon-sprite"
          src={pokemon.sprite}
          alt={pokemon.name}
        />
      ) : (
        <div className="sprite-placeholder">?</div>
      )}

      {pokemon && (
        <div className="pokemon-type-icons">
          {(pokemon.typeOverrideEnabled
            ? pokemon.overrideTypes
            : pokemon.defaultTypes
          )
            .filter(Boolean)
            .map((type, typeIndex) => (
              <TypeBadge
                key={`${type}-${typeIndex}`}
                type={type}
                compact
              />
            ))}
        </div>
      )}

          <div className="pokemon-search">
            <label htmlFor={`pokemon-search-${index}`}>
              Pokémon
            </label>
            <input
              id={`pokemon-search-${index}`}
              type="text"
              list="pokemon-options"
              placeholder="Search Pokémon..."
              value={draft}
              onChange={(event) => onDraftChange(index, event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  onAdd(index);
                }
              }}
            />
          </div>

          <button className="add-button" onClick={() => onAdd(index)}>
            {pokemon ? "Change" : "Add"}
          </button>

          {pokemon && (
            <button
              className="remove-button"
              onClick={() => onRemove(index)}
              title="Remove Pokémon"
            >
              ×
            </button>
          )}
        </div>

        {pokemon && (
          <>
            <div className="form-control">
              <label htmlFor={`form-${index}`}>Form</label>
              {pokemon.forms.length > 1 ? (
                <select
                  id={`form-${index}`}
                  value={pokemon.formName}
                  onChange={(event) => onFormChange(index, event.target.value)}
                >
                  {pokemon.forms.map((form) => (
                    <option key={form.name} value={form.name}>
                      {form.name === pokemon.baseName
                        ? "Standard Form"
                        : megaLabel(form.name)}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="no-form">Standard Form</span>
              )}
            </div>

            <div className="type-controls">
              <div className="control-heading">
                <label>Types</label>
                <label className="small-toggle">
                  <input
                    type="checkbox"
                    checked={pokemon.typeOverrideEnabled}
                    onChange={(event) =>
                      onTypeOverrideChange(index, event.target.checked)
                    }
                  />
                  Override
                </label>
              </div>

              <div className="type-selects">
                {[0, 1].map((slot) => (
                  <select
                    key={slot}
                    aria-label={`Type ${slot + 1}`}
                    value={pokemon.typeOverrideEnabled
                      ? pokemon.overrideTypes[slot] || ""
                      : pokemon.defaultTypes[slot] || ""}
                    disabled={!pokemon.typeOverrideEnabled}
                    onChange={(event) =>
                      onTypeChange(index, slot, event.target.value)
                    }
                  >
                    <option value="">
                      {slot === 1 ? "—" : "Select type"}
                    </option>
                    {TYPES.map((type) => (
                      <option key={type} value={type}>
                        {titleCase(type)}
                      </option>
                    ))}
                  </select>
                ))}
              </div>
            </div>

              <div className="ability-controls">
                <div className="control-heading">
                  <label>Ability</label>
                  <label className="small-toggle">
                    <input
                      type="checkbox"
                      checked={pokemon.abilityOverrideEnabled}
                      onChange={(event) =>
                        onAbilityOverrideChange(index, event.target.checked)
                      }
                    />
                    Override
                  </label>
                </div>
              {canShowAbility && (
                <select
                  value={pokemon.abilityOverrideEnabled
                    ? pokemon.overrideAbility
                    : pokemon.defaultAbility}
                  disabled={!pokemon.abilityOverrideEnabled}
                  onChange={(event) =>
                    onAbilityChange(index, event.target.value)
                  }
                >
                  {abilities.map((ability) => (
                    <option key={ability.name} value={ability.name}>
                      {titleCase(ability.name)}
                    </option>
                  ))}
                </select>
              )}
              </div>
          </>
        )}
      </div>

      {pokemon && (
        <div className="moves-area">
          <div className="moves-heading">Moves</div>
          <div className="moves-grid">
            {pokemon.selectedMoves.map((move, moveIndex) => (
              <MoveSlot
                key={moveIndex}
                index={moveIndex}
                pokemonIndex={index}
                move={move}
                moveOptions={moveOptions}
                allowAllMoves={allowAllMoves}
                onChange={(value) =>
                  onMoveChange(index, moveIndex, value)
                }
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function CoverageCharts({
  team,
  generation,
  typeData,
  multiplierDisplay,
}) {
  const types = TYPE_ORDER_BY_GENERATION[generation];

  const members = team.map((member) => member || null);

  const defensiveRows = types.map((attackingType) => {
    const multipliers = members.map((member) => {
      if (!member) return null;

      return getDefensiveMultiplier(
        attackingType,
        getEffectiveTypesForChart(member),
        generation,
        typeData,
        getEffectiveAbilityForChart(member)
      );
    });

    const weak = multipliers.filter((value) => value >= 2).length;
    const resist = multipliers.filter(
      (value) => value !== null && value <= 0.5
    ).length;

    return {
      type: attackingType,
      multipliers,
      weak,
      resist,
      coverage: resist - weak,
    };
  });

  const offensiveRows = types.map((defendingType) => {
    const counts = members.map((member) => {
      if (!member) return null;

      return member.selectedMoves.filter((move) => {
        if (!move?.type || !types.includes(move.type)) return false;

        const multiplier = getDefensiveMultiplier(
          move.type,
          [defendingType],
          generation,
          typeData,
          ""
        );

        return multiplier >= 2;
      }).length;
    });

    return {
      type: defendingType,
      counts,
      noCoverage: counts.filter((count) => count === 0).length,
      covered: counts.filter((count) => count > 0).length,
    };
  });

  function renderTypeHeader(type) {
    return (
      <span className="coverage-type-heading">
        <img src={`${import.meta.env.BASE_URL}type-icons/${type.toLowerCase()}.png`} alt="" />
        <span>{titleCase(type)}</span>
      </span>
    );
  }

  return (
    <section className="coverage-section">
      <h2>Defensive Coverage</h2>
      <p className="coverage-description">
        Incoming damage multipliers for each attacking type.
      </p>

      <div className="coverage-table-wrap">
        <table className="coverage-table defensive-table">
          <thead>
            <tr>
              <th>Attack Type</th>
              {members.map((member, index) => (
                <th key={index}>
                  {member ? (
                    <img
                      className="coverage-sprite"
                      src={member.sprite}
                      alt={member.name}
                      title={titleCase(member.name)}
                    />
                  ) : (
                    <span className="empty-column">—</span>
                  )}
                </th>
              ))}
              <th>Weak</th>
              <th>Resist</th>
              <th>Coverage</th>
            </tr>
          </thead>

          <tbody>
            {defensiveRows.map((row) => (
              <tr key={row.type}>
                <th>{renderTypeHeader(row.type)}</th>

                {row.multipliers.map((value, index) => (
                  <td key={index} className="matchup-cell">
                    {value === null ? (
                      <span className="empty-column">—</span>
                    ) : (
                      <span className={`multiplier multiplier-${String(value).replace(".", "-")}`}>
                        {multiplierDisplay === "symbols"
                          ? multiplierSymbol(value)
                          : formatMultiplier(value)}
                      </span>
                    )}
                  </td>
                ))}

                <td className="summary-number weak-number">{row.weak}</td>
                <td className="summary-number resist-number">{row.resist}</td>
                <td className={`summary-number coverage-number ${getCoverageColor(row.coverage)}`}>
                  {row.coverage > 0 ? `+${row.coverage}` : row.coverage}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="offensive-heading">Offensive Coverage</h2>
      <p className="coverage-description">
        Number of selected moves that hit each defending type super-effectively.
      </p>

      <div className="coverage-table-wrap">
        <table className="coverage-table offensive-table">
          <thead>
            <tr>
              <th>Defending Type</th>
              {members.map((member, index) => (
                <th key={index}>
                  {member ? (
                    <img
                      className="coverage-sprite"
                      src={member.sprite}
                      alt={member.name}
                      title={titleCase(member.name)}
                    />
                  ) : (
                    <span className="empty-column">—</span>
                  )}
                </th>
              ))}
              <th>Covered</th>
            </tr>
          </thead>

          <tbody>
            {offensiveRows.map((row) => (
              <tr key={row.type}>
                <th>{renderTypeHeader(row.type)}</th>

                {row.counts.map((count, index) => (
                  <td key={index} className="matchup-cell">
                    {count === null ? (
                      <span className="empty-column">—</span>
                    ) : count === 0 ? (
                      <span className="no-offensive-coverage">X</span>
                    ) : (
                      <span className="offensive-count">{count}</span>
                    )}
                  </td>
                ))}

                <td
                  className={`summary-number covered-number ${
                    row.covered === 0
                      ? "no-coverage-zero"
                      : `coverage-level-${Math.min(row.covered, 4)}`
                  }`}
                >
                  {row.covered}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const STORAGE_KEY = "pokemon-team-builder";
  export default function App() {
    const [pokemonNames, setPokemonNames] = useState([]);
    const [abilities, setAbilities] = useState([]);
    const [allMoves, setAllMoves] = useState([]);
    const [team, setTeam] = useState(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(saved?.team) && saved.team.length === 6
          ? saved.team
          : Array(6).fill(null);
      } catch {
        return Array(6).fill(null);
      }
    });

    const [drafts, setDrafts] = useState(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(saved?.drafts) && saved.drafts.length === 6
          ? saved.drafts
          : Array(6).fill("");
      } catch {
        return Array(6).fill("");
      }
    });
    const [allowAllMoves, setAllowAllMoves] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [generation, setGeneration] = useState(9);
    const [multiplierDisplay, setMultiplierDisplay] = useState("text");
    const [typeData, setTypeData] = useState({});

    // Save the team automatically
    useEffect(() => {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ team, drafts })
      );
    }, [team, drafts]);

    // Existing code that loads Pokémon data
    useEffect(() => {

async function loadLists() {  try {
    const [pokemonData, abilityData, moveData, typeList] = await Promise.all([
      getData(`${API}/pokemon?limit=2000`),
      getData(`${API}/ability?limit=2000`),
      getData(`${API}/move?limit=2000`),
      getData(`${API}/type?limit=1000`),
    ]);

    setPokemonNames(pokemonData.results.map((item) => item.name));
    setAbilities(abilityData.results);
    setAllMoves(moveData.results);

    const usableTypes = typeList.results.filter((item) =>
      TYPES.includes(item.name)
    );

    const typeDetails = await Promise.all(
      usableTypes.map((item) => getData(item.url))
    );

    const typeLookup = Object.fromEntries(
      typeDetails.map((item) => [item.name, item])
    );

    setTypeData(typeLookup);
  } catch (err) {
    setError("Could not load PokéAPI data. Please refresh the page.");
    console.error(err);
  } finally {
    setLoading(false);
  }
}

    loadLists();
  }, []);

  function updatePokemon(index, updates) {
    setTeam((current) =>
      current.map((member, i) =>
        i === index ? { ...member, ...updates } : member
      )
    );
  }

  function updateDraft(index, value) {
    setDrafts((current) =>
      current.map((draft, i) => (i === index ? value : draft))
    );
  }

  async function addPokemon(index) {
    const name = drafts[index].trim().toLowerCase().replaceAll(" ", "-");
    if (!name) return;

    try {
      const data = await getData(`${API}/pokemon/${name}`);
      const baseTypes = getTypes(data);
      const baseAbility = getAbility(data);

      // Find Mega Pokémon entries in the full PokéAPI Pokémon list.
      const megaForms = pokemonNames
        .filter((name) => name.startsWith(`${data.name}-mega`))
        .map((name) => ({
          name,
          url: `${API}/pokemon/${name}`,
        }));

      const forms = [
        { name: data.name, url: `${API}/pokemon/${data.name}` },
        ...megaForms,
      ];
      
      const member = {
        name: data.name,
        baseName: data.name,
        sprite: data.sprites.front_default,
        formName: data.name,
        forms,
        defaultTypes: baseTypes,
        defaultAbility: baseAbility,
        typeOverrideEnabled: false,
        overrideTypes: [...baseTypes, ""].slice(0, 2),
        abilityOverrideEnabled: false,
        overrideAbility: baseAbility,
        learnedMoves: data.moves.map((entry) => ({
          name: entry.move.name,
        })),
        selectedMoves: Array(4).fill(null),
      };

      setTeam((current) =>
        current.map((memberAtIndex, i) =>
          i === index ? member : memberAtIndex
        )
      );
      updateDraft(index, titleCase(data.name));
      setError("");
    } catch (err) {
      setError(`Couldn't find "${name}". Check the spelling and try again.`);
      console.error(err);
    }
  }

  async function changeForm(index, formName) {
    const member = team[index];
    if (!member) return;

    const selectedForm = member.forms.find((form) => form.name === formName);
    if (!selectedForm) return;

    try {
      const data = await getData(selectedForm.url);

      updatePokemon(index, {
        formName: data.name,
        sprite:
          data.sprites.front_default ||
          member.sprite,
        defaultTypes: getTypes(data),
        defaultAbility: getAbility(data),
        learnedMoves: data.moves.map((entry) => ({
          name: entry.move.name,
        })),
      });
    } catch (err) {
      setError("Couldn't load that form. Please try again.");
      console.error(err);
    }
  }

  function changeType(index, slot, value) {
    const member = team[index];
    if (!member) return;

    const updated = [...member.overrideTypes];
    updated[slot] = value;

    updatePokemon(index, { overrideTypes: updated });
  }

function changeMove(index, moveIndex, value) {
  const cleanValue = value.trim().toLowerCase().replaceAll(" ", "-");

  const updated = [...team[index].selectedMoves];

  if (!value.trim()) {
    updated[moveIndex] = null;
    updatePokemon(index, { selectedMoves: updated });
    return;
  }

  // Keep the exact text the user is typing.
  updated[moveIndex] = {
    name: cleanValue,
    input: value,
    type: "",
    damageClass: "",
  };

  updatePokemon(index, { selectedMoves: updated });

  // Only look up a move once its name matches a real PokéAPI move.
  const knownMove = allMoves.some((move) => move.name === cleanValue);

  if (!knownMove) return;

  getData(`${API}/move/${cleanValue}`)
    .then((data) => {
      const moveDetails = {
        name: data.name,
        input: titleCase(data.name),
        type: data.type?.name || "",
        damageClass: data.damage_class?.name || "",
      };

      setTeam((current) =>
        current.map((member, i) => {
          if (i !== index || !member) return member;

          const moves = [...member.selectedMoves];

          if (moves[moveIndex]?.name === cleanValue) {
            moves[moveIndex] = moveDetails;
          }

          return { ...member, selectedMoves: moves };
        })
      );
    })
    .catch((err) => {
      console.error("Could not load move details:", err);
    });
}

  function removePokemon(index) {
    setTeam((current) =>
      current.map((member, i) => (i === index ? null : member))
    );
    updateDraft(index, "");
  }

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="pokeball" aria-hidden="true"></span>
          <span>Pokémon Team Builder</span>
        </div>
        <span className="header-label">TEAM BUILDER</span>
      </header>

      <main className="main-content">
        <div className="page-heading">
          <div>
            <h1>Build Your Team</h1>
            <p>Choose up to six Pokémon and plan their movesets.</p>
          </div>
        </div>

        <datalist id="pokemon-options">
          {pokemonNames.map((name) => (
            <option key={name} value={titleCase(name)} />
          ))}
        </datalist>

        {loading && <p className="status-message">Loading Pokémon data…</p>}
        {error && <p className="error-message">{error}</p>}

        <div className="team-rows">
          {team.map((member, index) => (
            <PokemonRow
              key={index}
              pokemon={member}
              index={index}
              draft={drafts[index]}
              pokemonNames={pokemonNames}
              abilities={abilities}
              allMoves={allMoves}
              allowAllMoves={allowAllMoves}
              onDraftChange={updateDraft}
              onAdd={addPokemon}
              onRemove={removePokemon}
              onTypeChange={changeType}
              onTypeOverrideChange={(i, value) =>
                updatePokemon(i, { typeOverrideEnabled: value })
              }
              onAbilityChange={(i, value) =>
                updatePokemon(i, { overrideAbility: value })
              }
              onAbilityOverrideChange={(i, value) =>
                updatePokemon(i, { abilityOverrideEnabled: value })
              }
              onFormChange={changeForm}
              onMoveChange={changeMove}
            />
          ))}
        </div>

      <div className="global-settings">
        <label className="global-toggle">
          <input
            type="checkbox"
            checked={allowAllMoves}
            onChange={(event) => setAllowAllMoves(event.target.checked)}
          />
          <span className="toggle-copy">
            <strong>Allow non-standard movesets</strong>
            <small>
              {allowAllMoves
                ? "Suggestions include all moves in PokéAPI, even if a Pokémon cannot normally learn them."
                : "Suggestions are limited to each Pokémon's PokéAPI learnset."}
            </small>
          </span>
        </label>
      </div>

      <div className="chart-settings">
        <div className="chart-setting">
          <label htmlFor="generation-select">Game Generation</label>
          <select
            id="generation-select"
            value={generation}
            onChange={(event) => setGeneration(Number(event.target.value))}
          >
            {GENERATIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="chart-setting">
          <label htmlFor="multiplier-display">
            Defensive Multiplier Display
          </label>
          <select
            id="multiplier-display"
            value={multiplierDisplay}
            onChange={(event) => setMultiplierDisplay(event.target.value)}
          >
            <option value="text">Text</option>
            <option value="symbols">Symbols</option>
          </select>
        </div>
      </div>

      {Object.keys(typeData).length > 0 && (
        <CoverageCharts
          team={team}
          generation={generation}
          typeData={typeData}
          multiplierDisplay={multiplierDisplay}
        />
      )}

      </main>

      <footer className="footer">
        <p>© of m1skathonic, 2026</p>
        <p>Pokémon is © of Nintendo, 1995–2026</p>
        <p>
          Credit to{" "}
          <a href="https://pokeapi.co/" target="_blank" rel="noreferrer">
            PokéAPI
          </a>{" "}
          for Pokémon data and Marriland.com for inspiration
        </p>
        <p>
          Please report bugs or leave feedback by{" "}
          <a
            href="https://github.com/m1skathonic/pokemon-team-planner/issues"
            target="_blank"
            rel="noreferrer"
          >
            opening an issue in GitHub
          </a>
        </p>
      </footer>
    </div>
  );
}