import { defineRuntimeKit, defineResource } from "./vendor/nexus.js";
import { createCore, produce } from "./orchard/factory.js";
import {
  fresh,
  validateSave,
  advance,
  dusk,
  trade,
  groups,
  STEP,
  clamp,
} from "./orchard/rules.js";
const Run = defineResource("orchard.run");
const menus = [
  "construction",
  "exchange",
  "roster",
  "inventory",
  "knowledge",
  "interrupt",
];
const source = async (file) => {
  const url = new URL("./orchard/" + file, import.meta.url);
  if (url.protocol === "file:")
    return JSON.parse(
      await (await import("node:fs/promises")).readFile(url, "utf8"),
    );
  const r = await fetch(url);
  if (!r.ok) throw Error("Missing " + file);
  return r.json();
};
export async function createOrchardGame({
  storage = null,
  verify = false,
  fx = true,
  studio = null,
} = {}) {
  let bufferedAttack = false,
    bufferedPick = false;
  let route = "entry",
    back = "entry",
    acc = 0,
    slot = 1,
    eventId = 0,
    status = "",
    input = {},
    ctx;
  const sim = defineRuntimeKit({
    id: "orchard-season",
    resources: { Run },
    systems: [
      {
        phase: "simulate",
        name: "orchard-step",
        system(world) {
          advance(world.getResource(Run), input, ctx);
        },
      },
      {
        phase: "resolve",
        name: "orchard-outcome",
        system(world) {
          if (world.getResource(Run).ended) route = "outcome";
        },
      },
    ],
  });
  const e = createCore([sim], studio ? [studio.operation] : []),
    n = e.n;
  const [doc, brief] = await Promise.all([
    source("collection.nexus"),
    source("brief.json"),
  ]);
  const product = await produce(e, doc, brief, verify),
    field = product.estate;
  if (studio) {
    const doc = await source("models.nexus"),
      inputs = {
        collection: {
          models: product.models,
          estate: field,
          palette: product.palette,
        },
      };
    const lint = n.sequence.lint(doc, { inputs });
    if (!lint.ok) throw Error(JSON.stringify(lint.diagnostics));
    const result = await n.sequence.run(doc, inputs, { record: true });
    if (
      verify &&
      JSON.stringify((await n.sequence.reproduce(result.receipt)).outputs) !==
        JSON.stringify(result.outputs)
    )
      throw Error("Model reproduction mismatch");
    product.manifest = result.outputs.manifest;
    product.modelReceipt = result.receipt;
  }
  const state = () => e.world.getResource(Run);
  const key = (i) => "zombieOrchard.2." + i;
  const read = (i) => {
    try {
      const raw = storage?.getItem(key(i));
      return raw ? validateSave(JSON.parse(raw), field) : null;
    } catch {
      return null;
    }
  };
  const settings = {
    auto: true,
    assist: true,
    volume: 0.65,
    music: true,
    reduced: false,
    quality: "high",
    contrast: false,
  };
  try {
    const stored = JSON.parse(storage?.getItem("orchard.preferences") || "{}");
    for (const k of Object.keys(settings))
      if (typeof stored[k] === typeof settings[k]) settings[k] = stored[k];
  } catch {}
  settings.volume = clamp(settings.volume, 0, 1);
  if (settings.quality !== "low") settings.quality = "high";
  const emit = (type, where) => {
    const event = {
      type,
      x: where.x,
      z: where.z,
      id: ++eventId,
      actor: where.id,
      kind: where.kind,
      yaw: where.yaw,
    };
    n.interaction.publishEvents([event], "keeper");
    if (
      fx &&
      !settings.reduced &&
      [
        "kill",
        "pick",
        "gold",
        "build",
        "hurt",
        "hit",
        "king",
        "won",
        "smash",
      ].includes(type)
    ) {
      const definition = {
        ...product.burst,
        emitters: [
          {
            ...product.burst.emitters[0],
            id: type,
            count: type === "hit" ? 4 : type === "kill" ? 15 : 9,
          },
        ],
      };
      n.particleSystem.launch({
        operationId: "pulse-" + eventId,
        definition,
        origin: [event.x, 0.75, event.z],
      });
    }
  };
  ctx = {
    emit,
    field,
    limits: n.policy.getDescriptors("budget").wave,
    radii: n.physics.getDescriptors("collision").radii,
  };
  function replace(s, screen) {
    e.world.setResource(Run, s);
    route = screen;
    acc = 0;
    input = {};
    status = "";
    n.particleSystem.control({
      operationId: "reset-" + ++eventId,
      action: "reset",
    });
  }
  replace(fresh(field), "entry");
  // Keep the order even after the newest plot ends. Accept the earlier single-ID record.
  function recent() {
    let stored = [];
    try {
      stored = JSON.parse(storage?.getItem("orchard.latest") ?? "[]");
    } catch {}
    return [
      ...new Set(
        [...[stored].flat(), 1, 2, 3].filter((i) => [1, 2, 3].includes(i)),
      ),
    ];
  }
  function remember(current) {
    const others = recent().filter((i) => i !== slot);
    storage?.setItem(
      "orchard.latest",
      JSON.stringify(current ? [slot, ...others] : others),
    );
  }
  function save() {
    if (!storage) {
      status = "Storage unavailable · keep this tab open";
      return false;
    }
    if (state().ended) return false;
    try {
      storage.setItem(key(slot), JSON.stringify(state()));
      remember(true);
      status = "Saved to plot " + slot;
      return true;
    } catch {
      status = "Storage unavailable · keep this tab open";
      return false;
    }
  }
  function act(action, arg) {
    bufferedAttack = bufferedPick = false;
    const s = state();
    if (action === "pref") {
      if (
        !arg ||
        (arg.key === "volume" && !Number.isFinite(arg.value)) ||
        !Object.hasOwn(settings, arg.key) ||
        typeof settings[arg.key] !== typeof arg.value ||
        (arg.key === "quality" && !["low", "high"].includes(arg.value))
      )
        return false;
      settings[arg.key] =
        arg.key === "volume" ? clamp(arg.value, 0, 1) : arg.value;
      try {
        storage?.setItem("orchard.preferences", JSON.stringify(settings));
      } catch {
        status = "Preferences only apply to this tab";
      }
      return true;
    }
    if (action === "settings" && ["entry", "interrupt"].includes(route)) {
      back = route;
      route = "preferences";
      return true;
    }
    if (action === "title") {
      if (route === "preferences" && back === "interrupt") save();
      if (
        route !== "entry" &&
        !["outcome", "session-select", "run-setup", "preferences"].includes(
          route,
        )
      )
        save();
      route = "entry";
      return true;
    }
    if (action === "back" && route !== "outcome") {
      route =
        route === "preferences"
          ? back
          : menus.includes(route)
            ? "active-session"
            : "entry";
      acc = 0;
      return true;
    }
    if (
      action === "new" &&
      ["entry", "session-select", "outcome"].includes(route)
    ) {
      route = "run-setup";
      return true;
    }
    if (action === "saves" && route === "entry") {
      route = "session-select";
      return true;
    }
    if (action === "load" && ["entry", "session-select"].includes(route)) {
      if (![1, 2, 3].includes(arg)) return false;
      const saved = read(arg);
      if (!saved) return false;
      slot = arg;
      replace(saved, "active-session");
      return true;
    }
    if (
      (action === "start" || action === "play") &&
      ["entry", "run-setup", "outcome"].includes(route)
    ) {
      const { mode = "standard", seed = 9182, plot = 1 } = arg || {};
      if (
        !["gentle", "standard", "blight"].includes(mode) ||
        ![1, 2, 3].includes(plot) ||
        !Number.isInteger(seed)
      )
        return false;
      slot = plot;
      replace(fresh(field, seed >>> 0, mode), "active-session");
      save();
      return true;
    }
    if (action === "save" && route === "interrupt") return save();
    if (action === "trade" && groups[route]?.includes(arg)) {
      const ok = trade(s, arg, ctx.limits, field, emit);
      if (ok) {
        if (
          route === "construction" &&
          ["shed", "barricade", "turret"].includes(arg)
        )
          route = "active-session";
        save();
      }
      return ok;
    }
    if (action === "equip" && route === "inventory" && s.owned.includes(arg)) {
      s.tool = arg;
      save();
      return true;
    }
    if (route !== "active-session") return false;
    if (menus.includes(action)) {
      route = action;
      acc = 0;
      if (route === "interrupt") save();
      return true;
    }
    if (action === "dusk" && dusk(s, emit)) {
      save();
      return true;
    }
    if (action === "heal") return trade(s, "heal", ctx.limits, field, emit);
    return false;
  }
  function tick(delta = STEP, controls = {}) {
    if (route !== "active-session" || !Number.isFinite(delta)) return;
    bufferedAttack ||= !!controls.attack;
    bufferedPick ||= !!controls.collect;
    input = {
      x: clamp(Number(controls.x) || 0, -1, 1),
      z: clamp(Number(controls.z) || 0, -1, 1),
      attack: bufferedAttack,
      collect: bufferedPick,
      run: !!controls.run,
      auto: settings.auto,
      assist: settings.assist,
    };
    acc += clamp(delta, 0, 0.25);
    while (acc + 1e-10 >= STEP && route === "active-session") {
      const s = state(),
        old = s.phase;
      e.tick(STEP);
      acc -= STEP;
      bufferedAttack = bufferedPick = false;
      if (s.ended) {
        try {
          storage?.removeItem(key(slot));
          remember(false);
          storage?.setItem(
            "orchard.record",
            String(
              Math.max(s.score, Number(storage.getItem("orchard.record")) || 0),
            ),
          );
        } catch {}
      } else if (old !== s.phase || s.frame % 300 === 0) save();
    }
  }
  function snapshot() {
    const s = state();
    return structuredClone({
      "interface-composition": { active: route },
      "active-session": s,
      "orchard-world": { apples: s.fruit, trees: field.trees },
      "resource-ledger": {
        values: {
          money: s.money,
          wood: s.wood,
          scrap: s.scrap,
          apples: s.apples,
        },
      },
      "pressure-field": {
        channels: { rowPressure: s.pressure, curse: s.curse },
      },
      "construction-runtime": { built: s.built },
      "roster-runtime": { actors: s.hands },
      "inventory-runtime": { items: s.owned, equipped: s.tool },
    });
  }
  return {
    act,
    step: tick,
    tick(dt, c) {
      tick(dt, c);
      return snapshot();
    },
    command(id, type, data) {
      return {
        accepted:
          id === "interface-composition" &&
          type === "activate" &&
          act(data.actionId),
      };
    },
    snapshot,
    view: state,
    product,
    settings,
    read,
    get best() {
      try {
        const value = Number(storage?.getItem("orchard.record"));
        if (Number.isSafeInteger(value) && value >= 0) return value;
      } catch {}
      return 0;
    },
    get latest() {
      return recent().find((i) => read(i));
    },
    get route() {
      return route;
    },
    get slot() {
      return slot;
    },
    get status() {
      return status;
    },
    listen(type, fn) {
      return n.realtime.events.subscribe("interaction." + type, fn);
    },
    particles: () => n.particleSystem.frame().particles,
    capabilities: () => e.kits.map((k) => k.id),
    host(info) {
      n.host.setDescriptor("display", "surface", info);
    },
    metrics(info) {
      n.diagnostics.setDescriptor("session", "latest", info);
    },
    get compact() {
      return n.presentation.getState().config.compact;
    },
  };
}
