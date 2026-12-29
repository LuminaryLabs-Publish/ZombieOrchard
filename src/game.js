import {unpackPlot,writePlot} from "./orchard/plot-save.js";
import {landOps,frontierKit,at,distance} from "./orchard/frontier.js";
import {plans,choose,hint,prices} from "./orchard/homestead.js";
import {blocksRoute} from "./orchard/land.js";
import {catalog} from "./orchard/rules.js";
import { clockOperations, mineHost } from "./orchard/clock.js";
import { useClock } from "./orchard/descent.js";
import { watchOperations } from "./orchard/watch.js";
import { ledgerOperations } from "./orchard/ledger.js";
import { presentationOperations } from "./orchard/presentation.js";
import { capturePoses, present } from "./renderer/motion.js";
import { footing } from "./orchard/rules.js";
import { defineRuntimeKit, defineResource } from "./vendor/nexus.js";
import { createCore, produce, plant } from "./orchard/factory.js";
import {
  fresh,
  stay,
  validateSave,
  advance,
  dusk,
  trade,
  groups,
  available,
  STEP,
  clamp,
} from "./orchard/rules.js";
import {
  depart,
  develop,
  settle,
  interact,
  newValley,
  validValley,
  validExpedition,
} from "./orchard/valley.js";
import { freshSeed, fingerprint } from "./orchard/estate.js";
const Valley = defineResource("orchard.valley");
const Run = defineResource("orchard.run");
const menus = [
  "ledger",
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
import {lightOps, assembleLight, placeKeeper} from "./orchard/first-light.js";
import {chart} from "./orchard/shroud.js";
export async function createOrchardGame({
  storage = null,
  verify = false,
  fx = true,
  studio = null,
  firstLight = false,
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
    resources: { Run, Valley },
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
  const e = createCore(
      [sim],
      [
        ...watchOperations,
        ...clockOperations,...landOps,...lightOps,
        ...ledgerOperations,
        ...presentationOperations,
        ...(studio ? (studio.operations ?? [studio.operation]) : []),
      ],
    ),
    n = e.n;
  const [doc, brief, ledgerDoc, watchDoc, presentationDoc, threshold, clock, forge, ...scenes] = await Promise.all([
    source("collection.nexus"),
    source("brief.json"),
    source("ledger.nexus"),
    source("watch.nexus"),
    source("presentation.nexus"),
    ...["farmhouse","clock","rewards","dungeon","chambers","encounters"].map(name=>source(name+".nexus")),
  ]);
  const light=await assembleLight(n,source,verify);
  studio?.configure?.(light);
  let opening=null;
  function release(reason){
    if(!opening || !light.transfer.exit.includes(reason))return false;
    opening=null;
    history=null;acc=0;input={};bufferedAttack=bufferedPick=false;
    if(reason==="finish"||reason==="skip")act("pref",{key:"intro",value:false});
    return true;
  }
  const product = await produce(e, doc, brief, verify),
    legacy = product.estate;
  for (const definition of [ledgerDoc, presentationDoc, watchDoc, threshold, clock, forge]) {
    const inputs = { brief };
    if (definition === threshold) inputs.watch = product.watch;
    if (definition === clock) inputs.threshold = product.threshold;
    const check = n.sequence.lint(definition, { inputs });
    if (!check.ok) throw Error(JSON.stringify(check.diagnostics));
    const result = await n.sequence.run(definition, inputs, { record: true });
    if (
      verify &&
      JSON.stringify((await n.sequence.reproduce(result.receipt)).outputs) !==
        JSON.stringify(result.outputs)
    )
      throw Error(definition.id + " receipt mismatch");
    Object.assign(product, result.outputs);
  }
  Object.assign(product.watch, {clock:product.clock, forge:product.forge});
  const mine = mineHost(n, scenes, verify);
  product.verifyFloor = request => mine.produce(request,true);
  const front=await frontierKit(n,source,verify);
  product.front=front;
  product.light=light;
  front.cost=id=>prices[id]??catalog[id]?.[2]??{};
  front.blocked=(s,v,id)=>Math.abs(v.x)>17||Math.abs(v.z)>13||Math.hypot(v.x,v.z)<2.35||
    field.trees.some(t=>distance(t,v)<1.6)||blocksRoute(field,v,s.built,id)?"Keep lanes and trees clear":"";
  let history = null,
    travelled = 0;
  let field = legacy,
    report = "",
    journalBack = "entry";
  const logKey = "orchard.valley.1";
  let valley = newValley(),
    valleyRaw = null,
    blocked = false;
  try {
    const raw = storage?.getItem(logKey);
    if (raw) {
      const value = JSON.parse(raw);
      if (validValley(value)) {
        valley = value;
        valleyRaw = raw;
      }
      else blocked = true;
    }
  } catch {
    blocked = true;
  }
  e.world.setResource(Valley, valley);
  // Other plots share this ledger. Read their committed rewards before
  // changing it. Never write an old snapshot on practice or watch defeat.
  function refreshValley() {
    if (!storage || blocked) return;
    try {
      const raw = storage.getItem(logKey);
      if (raw === valleyRaw) return;
      const newer = JSON.parse(raw);
      if (!validValley(newer)) {
        blocked = true;
        return;
      }
      Object.assign(valley, newer);
      valleyRaw = raw;
    } catch {
      blocked = true;
    }
  }
  function commit() {
    if (!storage || blocked) return false;
    try {
      if (storage.getItem(logKey) !== valleyRaw) return false;
      const next = JSON.stringify(valley);
      storage.setItem(logKey, next);
      valleyRaw = next;
      return true;
    } catch {
      status = "Valley progress is local to this tab";
      return false;
    }
  }
  function estate(seed, voyage, generator = 4) {
    if (!voyage) return legacy;
    return plant.execute({
      brief: { ...brief, seed, site: voyage.site, generator },
      models: product.models,
    }).estate;
  }
  function mount(next) {
    field = next;
    ctx.field = field;
    product.estate = field;
    n.world.setDescriptor("orchard", "layout", field);
  }
  const seq = await source("estate.nexus");
  product.verifyEstate = async (seed, voyage) => {
    const inputs = {
      brief: { ...brief, seed, site: voyage.site },
      models: product.models,
    };
    const result = await n.sequence.run(seq, inputs, { record: true });
    const check = await n.sequence.reproduce(result.receipt);
    if (
      JSON.stringify(result.outputs) !== JSON.stringify(check.outputs) ||
      JSON.stringify(result.outputs.estate) !==
        JSON.stringify(estate(seed, voyage))
    )
      throw Error("Layout replay failed");
    return result.outputs.estate;
  };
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
  const cache = new Map();
  // The paid victory decision is resumable but is never a running game.
  // Bind it to its original plot and ticket to prevent a second settlement.
  const read = (i, includeDecision = false) => {
    try {
      const raw = storage?.getItem(key(i));
      if (!raw) return null;
      if (cache.get(i)?.raw === raw) {
        const cached = cache.get(i).data;
        if (cached.ended && (!includeDecision || valley.paid[i-1] !== cached.ticket))
          return null;
        return structuredClone(cached);
      }
      const parsed = unpackPlot(raw);
      if (parsed.version === 3 && !validExpedition(parsed)) return null;
      const decision = parsed.ended === "won";
      if (decision && (!includeDecision || parsed.version !== 3 ||
          parsed.generator !== 4 || parsed.practice || parsed.endless ||
          parsed.phase !== "night" || parsed.day !== product.watch.rewardThrough ||
          parsed.remaining !== 0 || parsed.pests.length ||
          valley.paid[i - 1] !== parsed.ticket)) return null;
      const data = validateSave(
        decision ? { ...parsed, ended: "" } : parsed,
        estate(
          parsed.seed,
          parsed.version === 3 ? parsed.voyage : null,
          parsed.generator ?? 3,
        ),
        product.watch,
      );
      if (decision) data.ended = "won";
      cache.set(i, { raw, data });
      return structuredClone(data);
    } catch {
      return null;
    }
  };
  const settings = {
    difficulty: "standard",
    latch:false,
    auto: true,
    assist: true,
    volume: 0.65,
    music: true,
    reduced: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false,
    intro: true,
    quality: "high",
    contrast: false,
    miniMap: false,
    zoom: true,
    grain: true,
  };
  try {
    const stored = JSON.parse(storage?.getItem("orchard.preferences") || "{}");
    for (const k of Object.keys(settings))
      if (typeof stored[k] === typeof settings[k]) settings[k] = stored[k];
  } catch {}
  if (!["gentle", "standard", "blight"].includes(settings.difficulty))
    settings.difficulty = "standard";
  settings.volume = clamp(settings.volume, 0, 1);
  if (settings.quality !== "low") settings.quality = "high";
  const emit = (type, where) => {
    const event = {
      type,
      x: where.x,
      z: where.z,
      id: ++eventId,
      actor: where.id,
      lane:where.lane,
      kind: where.kind,
      yaw: where.yaw,
      ...(where.verb?{verb:where.verb,target:where.target,surface:where.surface,
        contact:where.contact,normal:where.normal,tick:where.tick,completion:where.completion,
        collector:where.collector,branch:where.branch}:{}),
    };
    n.interaction.publishEvents([event], "keeper");
    const effect =
      product.effects[event.verb]&&type!=="gold"?event.verb:
      product.effects[event.kind] && type === "build" ? event.kind : type;
    const response = product.effects[effect];
    if (fx && !settings.reduced && response) {
      n.particleSystem.launch({
        operationId: "pulse-" + eventId,
        definition: { ...product.burst, emitters: [response.emitter] },
        origin: [event.x, response.height, event.z],
      });
    }
  };
  ctx = {
    mine,front,current:currentPlot,
    emit,
    field,
    watch: product.watch,
    limits: n.policy.getDescriptors("budget").wave,
    radii: n.physics.getDescriptors("collision").radii,
  };
  function replace(s, screen) {
    opening=null;
    history = null;
    travelled = 0;
    Object.assign(front,{work:null,progress:0,latched:false,dirty:false});
    front.prepare(s);
    e.world.setResource(Run, s);
    mine.prepare(s);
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
  const resumable = (i) => {
    // Another tab can reclaim a farm while this one is still on the title.
    // Check its ticket before considering this plot free for a new game.
    refreshValley();
    return read(i, true);
  };
  let loadedRaw = null;
  function currentPlot() {
    if (!storage) return true;
    try {
      if ((storage.getItem(key(slot)) ?? null) === loadedRaw) return true;
      status = "Plot changed in another tab · reopen from Saves";
      return false;
    } catch {
      // A browser may disable storage while a run is in progress.
      return true;
    }
  }
  function save() {
    if (!storage) {
      status = "Storage unavailable · keep this tab open";
      return false;
    }
    if (state().ended || !currentPlot()) return false;
    try {
      const next = writePlot(storage,key(slot),state(),loadedRaw);
      loadedRaw = next;
      remember(true);
      front.failed=false;
      status = "Saved to plot " + slot;
      return true;
    } catch {
      if(state().range){
        front.failed=true;
        state().message="Save failed · Free space and retry from pause";
        state().note=7
      }
      status = "Storage unavailable · keep this tab open";
      return false;
    }
  }
  function act(action, arg) {
    if(opening)return action==="skip"&&release("skip");
    bufferedAttack = bufferedPick = false;
    const s = state();
    if (s.dive && route !== "entry" &&
        (["page","event","dusk","trade","equip"].includes(action) ||
        (menus.includes(action) && !["ledger","interrupt"].includes(action)))) return false;
    if (
      action === "page" &&
      menus.includes(route) &&
      route !== "interrupt" &&
      menus.includes(arg) &&
      arg !== "interrupt"
    ) {
      route = arg;
      status = "";
      return true;
    }
    if (action === "back" || action === "title" || menus.includes(action))
      history = null;
    if (
      action === "journal" &&
      ["entry", "interrupt", "outcome"].includes(route)
    ) {
      refreshValley();
      journalBack = route;
      route = "journal";
      status = "";
      return true;
    }
    if (route === "journal" || (route === "preferences" && action === "look")) {
      if (action === "back") {
        route = journalBack;
        return true;
      }
      refreshValley();
      if (action === "look" && Number.isInteger(arg) && arg >= -1 && arg < 60)
        valley.hero = arg;
      else if (!develop(valley, action, arg)) return false;
      status = commit() ? "Valley updated" : "Changes kept in this tab";
      return true;
    }
    if (action === "pref") {
      if (
        !arg ||
        (arg.key === "volume" && !Number.isFinite(arg.value)) ||
        !Object.hasOwn(settings, arg.key) ||
        typeof settings[arg.key] !== typeof arg.value ||
        (arg.key === "difficulty" &&
          !["gentle", "standard", "blight"].includes(arg.value)) ||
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
      const saved = resumable(arg);
      if (!saved) return false;
      slot = arg;
      loadedRaw = cache.get(slot).raw;
      mount(estate(saved.seed, saved.voyage, saved.generator ?? 3));
      // A pre-survey Frontier save can resume beyond the rails. Give the
      // keeper a visible landing before the first frame, even while paused.
      if(!saved.mist)chart(saved);
      if (saved.ticket) valley.serial = Math.max(valley.serial, saved.ticket);
      report = saved.ended ? "Valley reward already collected" : "";
      replace(saved, saved.ended ? "outcome" : "active-session");
      return true;
    }
    if (
      (action === "start" || action === "play") &&
      ["entry", "run-setup", "outcome"].includes(route)
    ) {
      const { mode = settings.difficulty, seed = 9182, plot = 1 } = arg || {};
      if (
        !["gentle", "standard", "blight"].includes(mode) ||
        ![1, 2, 3].includes(plot) ||
        !Number.isInteger(seed)
      )
        return false;
      if (route === "outcome" && plot === slot && !currentPlot()) {
        report = status;
        return false;
      }
      refreshValley();
      slot = plot;
      try { loadedRaw = storage?.getItem(key(slot)) ?? null; }
      catch { loadedRaw = null; }
      const retry = route === "outcome" && arg?.retry;
      const voyage = retry ? s.voyage : depart(valley);
      const k = retry
        ? s.seed
        : arg?.autoSeed
          ? freshSeed(seed, voyage.site, valley.recent)
          : seed >>> 0;
      if (!retry) {
        valley.recent = [fingerprint(k, voyage.site), ...valley.recent].slice(
          0,
          10,
        );
        valley.serial++;
        commit();
      }
      mount(estate(k, voyage, retry ? (s.generator ?? 3) : 4));
      report = "";
      replace(
        fresh(
          field,
          k,
          mode,
          voyage,
          retry ? s.ticket : valley.serial,
          !!retry,
        ),
        "active-session",
      );
      if(firstLight && field.homestead) {
        const mark=placeKeeper(state(),field,light);
        if(mark && !retry && settings.intro && !settings.reduced)opening=mark;
      }
      save();
      return true;
    }
    if(s.generator===4&&!s.dive){
      if(action==="preview"&&route==="construction"&&plans.includes(arg)){
        choose(s,front,arg);route="active-session";history=null;return true
      }
      if(front.work&&action==="rotate"){choose(s,front,front.work.id,(front.work.rot+1)%4);return true}
      if(action==="cancel"){front.work=null;front.progress=0;return true}
      if(menus.includes(action)||action==="descend"){front.work=null;front.progress=0}
    }
    if (action === "stay" && route === "outcome") {
      if (!currentPlot()) {
        report = status;
        return false;
      }
      if (!stay(s, field, product.watch, emit)) return false;
      replace(s, "active-session");
      report = "";
      save();
      return true;
    }
    if (action === "save" && route === "interrupt") return save();
    if (
      action === "trade" &&
      groups[route] &&
      available(s, route).includes(arg)
    ) {
      if (!currentPlot()) return false;
      const ok = trade(s, arg, ctx.limits, field, emit, product.watch);
      if (ok && arg === "clock") mine.prepare(s);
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
    if(action==="lantern"&&s.generator===4&&!s.dive&&!s.ended){
      s.lantern=!s.lantern;
      s.note=1.6;s.message=s.lantern?"Lantern lit · Fog rolls back faster":"Lantern stowed";
      save();
      return true;
    }
    if (["descend","extract","deeper"].includes(action)) {
      if (!currentPlot() || !useClock(s,action,ctx)) return false;
      history = null;
      acc = travelled = 0;
      mine.prepare(s);
      save();
      return true;
    }
    if (menus.includes(action)) {
      route = action;
      acc = 0;
      if (route === "interrupt") save();
      return true;
    }
    if (action === "event") {
      const ok = interact(s, arg, emit);
      if (ok) save();
      else {
        s.note = 1.6;
        s.message = "Move closer or gather supplies";
      }
      return ok;
    }
    if (action === "dusk" && dusk(s, emit, product.watch)) {
      save();
      return true;
    }
    if (action === "heal") return trade(s, "heal", ctx.limits, field, emit);
    return false;
  }
  function tick(delta = STEP, controls = {}) {
    if (route !== "active-session" || !Number.isFinite(delta)) return;
    if(opening){
      opening.elapsed+=clamp(delta,0,.25);
      if(opening.elapsed+1e-8>=opening.duration)release("finish");
      return;
    }
    bufferedAttack ||= !!controls.attack;
    bufferedPick ||= !!controls.collect;
    input = {
      x: clamp(Number(controls.x) || 0, -1, 1),
      z: clamp(Number(controls.z) || 0, -1, 1),
      attack: bufferedAttack,
      collect: bufferedPick,
      run: !!controls.run,
      hold:!!controls.hold,
      auto: settings.auto,
      assist: settings.assist,
    };
    acc += clamp(delta, 0, 0.25);
    while (acc + 1e-10 >= STEP && route === "active-session") {
      const s = state(),
        old = s.phase,
        room = s.dive?.room,
        cleared = s.dive?.cleared.length;
      if (studio) history = capturePoses(s, history);
      const beforeX = s.player.x,
        beforeZ = s.player.z;
      e.tick(STEP);
      const crossed = room !== s.dive?.room;
      if (crossed) { history = null; travelled = 0; }
      if (fx && !s.ended && !crossed) {
        travelled += Math.hypot(s.player.x - beforeX, s.player.z - beforeZ);
        if (travelled >= product.strides.step) {
          travelled %= product.strides.step;
          emit(
            footing(s, s.player) < 1 || (!s.dive && s.day > 1 && field.biome === "river")
              ? "splash"
              : "step",
            s.player,
          );
        }
      }
      acc -= STEP;
      bufferedAttack = bufferedPick = false;
      if (s.ended) {
        refreshValley();
        if (!currentPlot()) {
          report = status;
          continue;
        }
        const paidRun = s.voyage && !s.practice && !s.endless;
        report = s.endless
          ? "Held through night " + (s.day - 1) + " · Valley reward kept"
          : s.practice ? "Practice complete · valley unchanged"
          : settle(valley, s, slot);
        const persisted = !paidRun || commit();
        if (!persisted) report += " · in this tab only";
        const decision = paidRun && s.ended === "won" && s.generator === 4;
        try {
          if (decision && persisted) {
            const next = writePlot(storage,key(slot),s,loadedRaw);
            loadedRaw = next;
          } else {
            storage?.removeItem(key(slot));
            loadedRaw = null;
          }
          remember(!!decision && persisted);
          storage?.setItem(
            "orchard.record",
            String(
              Math.max(s.score, Number(storage.getItem("orchard.record")) || 0),
            ),
          );
        } catch {}
      } else {
        if (old !== s.phase) mine.prepare(s);
        if(front.dirty){save();front.dirty=false}
        if (old !== s.phase || crossed || cleared !== s.dive?.cleared.length ||
            (s.dive ? s.dive.ticks % 120 === 0 : s.frame % 300 === 0)) save();
      }
    }
  }
  function snapshot() {
    const s = state();
    return structuredClone({
      opening,
      "interface-composition": { active: route },
      "active-session": s,
      valley: { ...valley, serial: undefined, recent: undefined },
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
    get opening(){return opening},
    bypassIntro(){return release(light.warmup.fallback)},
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
    preview:()=>hint(state(),front),
    presentation: () =>
      present(
        state(),
        route === "active-session" ? history : null,
        acc / STEP,
        product.strides.resetMetres,
      ),
    product,
    settings,
    read,
    resumable,
    get valley() {
      return structuredClone(valley);
    },
    get report() {
      return report;
    },
    get best() {
      try {
        const value = Number(storage?.getItem("orchard.record"));
        if (Number.isSafeInteger(value) && value >= 0) return value;
      } catch {}
      return 0;
    },
    get latest() {
      return recent().find((i) => resumable(i));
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
