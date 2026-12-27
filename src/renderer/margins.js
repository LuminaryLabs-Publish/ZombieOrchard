import { figure, pose } from "../art/figures.js";

// Derive the ink marks from the same walker skeleton as its full-size counterpart.
// No second GL context or gameplay entity is needed for a printed silhouette.
function prepare(rig) {
  const actor = figure(rig.kind, rig.index);
  const skin = actor.getObjectByName("actor-surface");
  const frames = Array.from({ length: 24 }, (_, i) => {
    const time = (i * 2 * Math.PI) / 24 / 7.8;
    pose(actor, { time, moving: true });
    actor.updateMatrixWorld(true);
    const joints = {};
    for (const bone of skin.skeleton.bones) {
      const m = bone.matrixWorld.elements;
      joints[bone.name] = [m[12] * 34, m[14] * 30 - 4];
      if (bone.name.startsWith("elbow")) {
        joints["hand" + bone.name.slice(5)] = [
          (m[12] - 0.31 * m[4]) * 34,
          (m[14] - 0.31 * m[6]) * 30 - 4,
        ];
      }
    }
    return joints;
  });
  skin.skeleton.dispose();
  return frames;
}

function ink(c, joint, eye) {
  const rim = "#2c251b",
    coat = "#8d3528",
    skin = "#849351";
  function oval([x, y], w, h, color, border = 0) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    if (border) {
      c.strokeStyle = rim;
      c.lineWidth = border;
      c.stroke();
    }
  }
  function mark(a, b, w, color) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.stroke();
  }
  c.lineCap = "round";
  oval([0, 1], 15, 11, "#35190930");
  for (const n of [-1, 1]) {
    const boot = joint["ankle" + n];
    mark(joint.hips, boot, 5, rim);
    oval(boot, 3.4, 5, "#4c4537", 1.4);
    const shoulder = joint["arm" + n],
      elbow = joint["elbow" + n],
      hand = joint["hand" + n];
    mark(shoulder, elbow, 7, rim);
    mark(elbow, hand, 5, rim);
    mark(shoulder, elbow, 4.5, coat);
    mark(elbow, hand, 3, skin);
    oval(hand, 2.6, 3, skin, 1.3);
    for (let k = -1; k <= 1; k++)
      mark(
        [hand[0] + k, hand[1] + 2],
        [hand[0] + k * 2, hand[1] + 4],
        1.2,
        rim,
      );
  }
  oval(joint.hips, 8, 6, coat, 1.5);
  oval(joint.head, 8, 7.5, skin, 1.7);
  const [x, y] = joint.head;
  mark([x - 6, y - 2], [x - 4, y - 5], 1.6, "#c5bf79");
  mark([x - 3, y - 6], [x + 3, y - 7], 1.6, rim);
  mark([x + 1, y - 6], [x + 5, y - 3], 1.6, rim);
  for (const n of [-1, 1]) {
    oval([x + n * 3.5, y + 2], 2.3, 2.3, rim);
    oval([x + n * 3.5, y + 2], 1.25, 1.25, eye);
  }
  mark([x - 2, y + 6], [x + 2, y + 6], 1.7, rim);
}

export const margin = '<canvas class="margin" aria-hidden="true"></canvas>';

export function pursuer(root, ledger) {
  const rig = ledger.walker;
  let canvas,
    frames,
    page,
    width,
    height,
    scale,
    x = 0,
    gaze = 0,
    pace = 0,
    last = 0;
  let prints = [],
    activeUntil = 0,
    pointer = null,
    changed = false;
  const look = (event) => {
    if (!canvas || !canvas.isConnected) return;
    pointer = [event.clientX, event.clientY];
    activeUntil = performance.now() + rig.idleMs;
    changed = true;
  };
  window.addEventListener("pointermove", look, { passive: true });
  window.addEventListener("pointerdown", look, { passive: true });
  window.addEventListener(
    "resize",
    () => {
      changed = true;
    },
    { passive: true },
  );

  function open() {
    canvas = root.querySelector(".margin");
    page = null;
    last = 0;
    changed = true;
    prints = [];
  }
  function draw(reduced) {
    if (
      !canvas ||
      (!changed && !prints.length && performance.now() > activeUntil)
    )
      return;
    const now = performance.now();
    if (last && now - last < 1000 / 32 && !changed) return;
    const still = reduced || window.innerWidth < ledger.sheet.compactBelow;
    if (changed || !page) {
      page = canvas.getBoundingClientRect();
      if (!page.width || !page.height) return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      scale = Math.min(2, window.devicePixelRatio || 1);
      if (
        canvas.width !== Math.round(width * scale) ||
        canvas.height !== Math.round(height * scale)
      ) {
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        x = width * 0.33;
      }
      changed = false;
    }
    const dt = last ? Math.min(0.07, (now - last) / 1000) : 0;
    last = now;
    const c = canvas.getContext("2d");
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, width, height);
    const chase = !still && pointer && now < activeUntil;
    const goal = chase
      ? Math.max(
          24,
          Math.min(width - 24, ((pointer[0] - page.left) * width) / page.width),
        )
      : x;
    const step =
      Math.sign(goal - x) *
      Math.min(
        Math.abs(goal - x),
        dt * rig.speed * (0.88 + 0.3 * Math.sin((pace / rig.stride) * 6.28)),
      );
    if (chase) {
      const target =
        Math.atan2(goal - x, pointer[1] - page.top - height * 0.5) * -1;
      gaze +=
        Math.atan2(Math.sin(target - gaze), Math.cos(target - gaze)) *
        Math.min(1, dt * 7);
    }
    if (still) {
      x = width * 0.5;
      gaze = -0.44;
      prints = [];
      activeUntil = 0;
    }
    if (
      Math.floor((pace * 2) / rig.stride) !==
      Math.floor(((pace + Math.abs(step)) * 2) / rig.stride)
    )
      prints.push({
        x,
        y: height / 2 + (Math.floor((pace * 2) / rig.stride) % 2 ? 4 : -4),
        at: now,
      });
    pace += Math.abs(step);
    x += step;
    prints = prints.filter((p) => now - p.at < rig.printMs);
    for (const p of prints) {
      c.globalAlpha = 0.58 * (1 - (now - p.at) / rig.printMs);
      c.fillStyle = "#572811";
      c.fillRect(p.x - 4, p.y - 1.4, 4, 3);
      c.fillRect(p.x + 1.5, p.y - 1.4, 2, 3);
    }
    c.globalAlpha = 1;
    c.translate(x, height / 2);
    c.rotate(gaze);
    const size = Math.min(1, height / 51);
    c.scale(size, size);
    frames ??= prepare(rig);
    ink(
      c,
      frames[Math.floor((pace / rig.stride) * frames.length) % frames.length],
      rig.eye,
    );
  }
  return { open, draw };
}
