const ENGLISH_LANDMARKS = Object.freeze({
  "oriental-pearl": "Oriental Pearl Tower",
  "shanghai-tower": "Shanghai Tower",
  "jin-mao": "Jin Mao Tower",
  swfc: "Shanghai World Financial Center",
  bund: "The Bund",
  "customs-house": "Customs House",
});

const ENGLISH_RELAYS = Object.freeze({
  "relay-pearl": "Pearl Plaza Relay",
  "relay-river": "Riverside Promenade Relay",
  "relay-tower": "Shanghai Tower Relay",
});

const ENGLISH_CLUES = Object.freeze({
  "paper-01": {
    kind: "NEWSPAPER",
    kicker: "SHEN CITY EVENING NEWS · EXTRA",
    title: "Dusk Has Not Ended",
    date: "OCTOBER 17, 2037 · 18:42",
    body: "The weather bureau confirms that the sun has remained on the horizon for four hours. Experts say this is not an eclipse. Residents are ordered to stay indoors and shutter every west-facing window.",
  },
  "metro-02": {
    kind: "METRO NOTICE",
    kicker: "SHANGHAI METRO EMERGENCY NOTICE",
    title: "All Lines Suspended",
    date: "OCTOBER 17, 2037 · 20:10",
    body: "Unknown electromagnetic interference has severed dispatch control for every train. Do not enter the tunnels. The final Line 2 service never reached Lujiazui Station.",
  },
  "radio-03": {
    kind: "RECORDING",
    kicker: "FM 105.7 RECORDING",
    title: "Do Not Answer the River",
    date: "OCTOBER 17, 2037 · 21:03",
    body: "A second chain of lights has appeared on the river. They move against the current, but there are no hulls beneath them. If you hear your own name, do not answer. Repeat: do not answer.",
  },
  "paper-04": {
    kind: "NEWSPAPER",
    kicker: "PUDONG OBSERVER · FINAL EDITION",
    title: "City Communications Lost",
    date: "OCTOBER 17, 2037 · 22:26",
    body: "Mobile, satellite and wired networks failed at once. The Bund clock rang thirteen times without power, and then the entire city fell silent.",
  },
  "notice-05": {
    kind: "EVACUATION ORDER",
    kicker: "JING'AN EMERGENCY COMMAND",
    title: "Evacuation Point Moved to Lujiazui",
    date: "OCTOBER 17, 2037 · 23:40",
    body: "The original shelters are no longer responding. Survivors should move east along the Huangpu. Do not enter buildings without shadows. Do not follow distant human shapes.",
  },
  "radio-06": {
    kind: "RECORDING",
    kicker: "ORIENTAL PEARL MAINTENANCE CHANNEL",
    title: "The Last Operator",
    date: "OCTOBER 18, 2037 · 00:11",
    body: "No one is beneath the tower. The whole city seems to be waiting for a sentence. A red light has appeared at the top of Shanghai Tower, although its power failed two hours ago.",
  },
  "signal-07": {
    kind: "UNKNOWN SIGNAL",
    kicker: "SOURCE: SHANGHAI TOWER",
    title: "The Afterglow Protocol",
    date: "TIMESTAMP CORRUPTED",
    body: "If you can hear this broadcast, the city still remembers you. Dusk is not weather. It is a door, and it has learned how to open by borrowing Shanghai's lights.",
  },
});

const ENGLISH_NPCS = Object.freeze({
  "chen-auntie": {
    label: "Auntie Chen",
    role: "Convenience Store Clerk",
    dialogue: [
      "The radio only speaks when you stand near a red relay.",
      "People are still walking across the river, but none of them ever look up.",
      "I left the last battery beneath the East Nanjing Road gate.",
    ],
  },
  "lin-engineer": {
    label: "Engineer Lin",
    role: "Communications Engineer",
    dialogue: [
      "Aim the shortwave radio at a relay, then press E.",
      "When all three stations are lit, Shanghai Tower will broadcast one final time.",
      "Do not trust the lights walking backward across the river.",
    ],
  },
  "zhao-nurse": {
    label: "Nurse Zhao",
    role: "Field Nurse",
    dialogue: [
      "A ration will give you a moment to breathe in all this silence.",
      "Everyone at the metro entrance vanished before dusk stopped moving.",
      "I heard the Customs House clock strike fourteen.",
    ],
  },
  "wu-guard": {
    label: "Guard Wu",
    role: "Lujiazui Watch",
    dialogue: [
      "Something inside the opening of the World Financial Center is blocking the sun.",
      "Hold the compass and the nearest clue will answer you.",
      "Stay away from anyone whose footsteps make no sound.",
    ],
  },
  "qian-student": {
    label: "Student Qian",
    role: "Missing Student",
    dialogue: [
      "On the last Line 2 train, my reflection moved one second after I did.",
      "The map marks every newspaper you have not read.",
      "The bridge is safe. The water is not.",
    ],
  },
  "sun-courier": {
    label: "Courier Sun",
    role: "Courier",
    dialogue: [
      "A signal flare will draw nearby survivors toward you.",
      "Every parcel in the last batch had the same recipient.",
      "The name was Shanghai.",
    ],
  },
  "he-photographer": {
    label: "Reporter He",
    role: "Photojournalist",
    dialogue: [
      "The lights on all four towers blink in the same rhythm.",
      "There is still power inside the Oriental Pearl's third sphere.",
      "Every newspaper has the same date. Only the ink keeps getting fresher.",
    ],
  },
  "luo-mechanic": {
    label: "Mechanic Luo",
    role: "Bus Mechanic",
    dialogue: [
      "That bus has no fuel, yet every dusk it moves half a meter by itself.",
      "There is only enough battery to alternate between the torch and the radio.",
      "If the broadcast uses your own voice, turn it off immediately.",
    ],
  },
  "shen-clerk": {
    label: "Clerk Shen",
    role: "Emergency Office Recorder",
    dialogue: [
      "We did not issue that evacuation order.",
      "The last official seal was lost beneath Shanghai Tower.",
      "When the relays are complete, do not look at the sky right away.",
    ],
  },
  "ai-grandpa": {
    label: "Uncle Ai",
    role: "Bund Clockmaker",
    dialogue: [
      "The clock is not broken. Time simply refuses to move forward.",
      "The compass does not point north. It points to the next thing that remembers you.",
      "When dusk ends, Shanghai may end with it.",
    ],
  },
});

const ENGLISH_NOTICES = Object.freeze({
  batteryEmpty: "The battery is empty. Use a spare battery before lighting the torch.",
  torchOn: "The redstone torch ignites. Footprints appear in the ash.",
  torchOff: "The torch goes dark, and the city sinks back into shadow.",
  cluebookEmpty: "The cluebook is empty. Search the streets and the foot of the towers for newspapers.",
  radioLow: "Only static answers: the radio battery is too low.",
  radioScan: "Shortwave scan active: orange pulses reveal nearby clues and relay stations.",
  compassComplete: "The compass is still. Every clue has been found.",
  flare: "Signal flare launched: nearby survivors are moving toward you.",
  ration: "You eat an emergency ration. The exhaustion from running briefly fades.",
  battery: "Spare battery connected. Power returns to the torch and shortwave radio.",
  emptySlot: "This slot is empty.",
  relayNeedsRadio: "The relay needs a shortwave handshake. Switch to slot 2 and press E again.",
  relayLow: "The radio battery is too low to complete the relay handshake.",
  relaysComplete: "All three relays are online. Shanghai Tower is repeating an unknown set of coordinates.",
  torchDepleted: "The torch flickers twice. The reserve power is gone.",
});

export function localizeClue(clue, isEnglish) {
  if (!isEnglish || !clue) return clue;
  return { ...clue, ...(ENGLISH_CLUES[clue.id] ?? {}) };
}

export function localizeLandmark(landmark, isEnglish) {
  if (!isEnglish || !landmark) return landmark;
  return { ...landmark, label: ENGLISH_LANDMARKS[landmark.id] ?? landmark.label };
}

export function localizeRelay(relay, isEnglish) {
  if (!isEnglish || !relay) return relay;
  return { ...relay, label: ENGLISH_RELAYS[relay.id] ?? relay.label };
}

export function localizeNpc(npc, isEnglish) {
  if (!isEnglish || !npc) return npc;
  const copy = ENGLISH_NPCS[npc.id];
  if (!copy) return npc;
  const lineIndex = Array.isArray(npc.dialogue) ? npc.dialogue.indexOf(npc.line) : -1;
  return {
    ...npc,
    label: copy.label,
    role: copy.role,
    dialogue: copy.dialogue,
    ...(npc.line ? { line: copy.dialogue[lineIndex] ?? npc.line } : {}),
  };
}

export function localizeNotice(key, values, isEnglish) {
  if (!isEnglish) return values.zh;
  if (key === "compassTarget") return `The needle is tracking: ${values.target}.`;
  if (key === "itemEmpty") return `${values.item} is depleted.`;
  if (key === "relayOnline") return `${values.relay} is already online.`;
  if (key === "relayActivated") return `${values.relay} activated · ${values.frequency}`;
  return ENGLISH_NOTICES[key] ?? values.zh;
}
