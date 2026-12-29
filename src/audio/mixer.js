// One gesture unlocks both stems. All effects are synchronized to interaction events.
export function mixer(game) {
  const tracks = ["day", "night"].map((name) => {
    const a = new Audio(new URL(name + ".mp3", import.meta.url));
    a.loop = true;
    a.volume = 0;
    a.preload = "none";
    return a;
  });
  let ac,
    bus,
    ready = false;
  const cues = {
    step: [96, 35, 0.073],
    splash: [248, 68, 0.12],
    heal: [330, 610, 0.2],
    smash: [130, 30, 0.45],
    pick: [610, 1140, 0.14],
    gold: [940, 1680, 0.3],
    build: [210, 50, 0.22],
    clear:[282,61,.13], wood:[160,78,.11], sapling:[118,48,.19],
    harvest:[338,108,.12], fence:[170,59,.18],gate:[326,94,.21],repair:[420,107,.14],
    trade: [720, 890, 0.1],
    hurt: [156, 45, 0.21],
    hit: [220, 63, 0.11],
    kill: [176, 38, 0.3],
    swing: [112, 36, 0.11],
    night: [121, 63, 1],
    warning:[151,46,.24], sealed:[500,702,.41], last:[370,142,.47], exposed:[121,63,.82],
    day: [340, 660, 0.46],
    king: [98, 33, 1.4],
    won: [290, 910, 0.75],
    lost: [230, 52, 0.75],
    bolt: [565, 145, 0.12],
    click: [390, 520, 0.08],
    latch: [246,61,.138],
    hinge: [96,163,.48],
    cloth: [62,31,.154],
  };
  function sound(key, x = 0) {
    if (!ac || !bus || !game.settings.volume) return;
    if(key==="cloth"||key==="latch"||key==="hinge"||key==="step"){
      // A short filtered noise transient for canvas, worn iron and boot soles.
      const seconds=cues[key][2],time=ac.currentTime;
      const data=ac.createBuffer(1,Math.ceil(ac.sampleRate*seconds),ac.sampleRate);
      const samples=data.getChannelData(0);
      let seed=427;
      for(let i=0;i<samples.length;i++){
        seed=Math.imul(seed,1664525)+1013904223|0;
        const time=i/ac.sampleRate;
        samples[i]=(seed/2147483648)*Math.exp(-4*time/seconds)*
          (key==="hinge"?.5+.45*Math.sin(101*time+6*Math.sin(17*time)):1);
      }
      const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),level=ac.createGain();
      filter.type="bandpass";
      filter.frequency.value={step:132,cloth:2370,hinge:455,latch:1430}[key];
      filter.Q.value=key==="hinge"?7:.83;
      level.gain.value={step:.21,cloth:.035,hinge:.18,latch:.25}[key];
      src.buffer=data;src.connect(filter).connect(level).connect(bus);
      src.start(time);
      if(key!=="step")return;
    }
    const [from, to, length] = cues[key],
      a = ac.createOscillator(),
      g = ac.createGain(),
      pan = ac.createStereoPanner(),
      now = ac.currentTime;
    pan.pan.value = Math.max(
      -0.9,
      Math.min(0.9, (x - game.view().player.x) / 12),
    );
    a.type = ["hit", "hurt", "king", "swing", "build"].includes(key)
      ? "sawtooth"
      : "triangle";
    a.frequency.setValueAtTime(from, now);
    a.frequency.exponentialRampToValueAtTime(to, now + length);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(
      key === "step"
        ? 0.014
        : key === "splash"
          ? 0.02
          : key === "swing"
            ? 0.026
            : 0.115,
      now + 0.009,
    );
    g.gain.exponentialRampToValueAtTime(0.001, now + length);
    a.connect(g).connect(pan).connect(bus);
    a.start();
    a.stop(now + length + 0.01);
  }
  for(const k of Object.keys(cues))game.listen(k,ev=>{
    const e=ev.payload??ev;
    sound(k!=="gold"&&Object.hasOwn(cues,e.verb)?e.verb:k,e.x);
  });
  function unlock() {
    if (!ready) {
      try {
        ac = new AudioContext();
        bus = ac.createGain();
        bus.connect(ac.destination);
        ready = true;
      } catch {
        return;
      }
    }
    if (ac.state === "suspended") ac.resume().catch(() => {});
    if (game.settings.music)
      for (const track of tracks)
        if (track.paused) track.play().catch(() => {});
  }
  let lastShot=0;
  function update(dt) {
    const now=game.opening?.elapsed||0;
    if(ready && !document.hidden)
      for(const [at,id] of game.product.light.cut.cues)
        if(lastShot<at&&now>=at)sound(id);
    lastShot=now;
    if (!ready) return;
    const muted = document.hidden || !game.settings.music;
    bus.gain.value = game.settings.volume;
    const active =
      game.view().phase === "night" && game.route !== "entry" ? 1 : 0;
    tracks.forEach((a, i) => {
      const v =
        muted || i !== active
          ? 0
          : game.settings.volume *
            (game.route === "active-session" ? 0.76 : 0.44);
      a.volume = Math.max(
        0,
        Math.min(1, a.volume + (v - a.volume) * Math.min(1, dt * 3)),
      );
      if (muted && a.volume < 0.008) a.pause();
    });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      for (const a of tracks) a.pause();
      ac?.suspend();
    }
  });
  return { unlock, update, click: () => sound("click") };
}
