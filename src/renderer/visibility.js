import * as T from "../vendor/three.js";

// Cull patches inside an already batched surface. Keep the original vertices,
// normals, UVs and the two complete grass tiers. Only the element list changes,
// and only when the set of patches changes. Bounds include shader displacement.
export function patchWindow(mesh, size, offset = 0) {
  const geometry = mesh.geometry, source = geometry.index.array;
  const {position, sway} = geometry.attributes;
  const tier = geometry.userData.leanCount ?? source.length;
  const groups = new Map(), a = new T.Vector3(), b = a.clone(), c = a.clone();
  const matrix = mesh.matrixWorld.clone();
  for (let i = 0; i < source.length; i += 3) {
    const j = source[i], k = source[i + 1], l = source[i + 2];
    a.fromBufferAttribute(position, j);
    b.fromBufferAttribute(position, k);
    c.fromBufferAttribute(position, l);
    // Frontier folds the outside of the home grid onto the shared rail.
    if (a.equals(b) || a.equals(c) || b.equals(c)) continue;
    const extra = i >= tier;
    const key = (Math.floor(a.x / size) * 1024 + Math.floor(a.z / size)) * 2 + +extra;
    let patch = groups.get(key);
    if (!patch) {
      patch = {bounds: new T.Box3(), list: [], extra, wind: 0, visible: false};
      groups.set(key, patch);
    }
    patch.bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c);
    if (sway) patch.wind = Math.max(patch.wind, sway.getX(j), sway.getX(k), sway.getX(l));
    patch.list.push(j, k, l);
  }
  const patches = [...groups.values()];
  for (const patch of patches) {
    patch.list = new source.constructor(patch.list);
    patch.bounds.max.y += offset;
    patch.bounds.expandByScalar(0.02 + patch.wind * 0.5).applyMatrix4(matrix);
  }
  const indices = new T.BufferAttribute(new source.constructor(source.length), 1);
  indices.setUsage(T.DynamicDrawUsage);
  geometry.setIndex(indices);
  geometry.setDrawRange(0, 0);
  return (frustum, detailed) => {
    let changed = false;
    for (const patch of patches) {
      const inside = (!patch.extra || detailed) && frustum.intersectsBox(patch.bounds);
      if (patch.visible !== inside) changed = true;
      patch.visible = inside;
    }
    if (!changed) return;
    let count = 0;
    for (const patch of patches) {
      if (!patch.visible) continue;
      indices.array.set(patch.list, count);
      count += patch.list.length;
    }
    geometry.setDrawRange(0, count);
    if (count) {
      indices.clearUpdateRanges();
      indices.addUpdateRange(0, count);
      indices.needsUpdate = true;
    }
  };
}

// The color pass consumes a prefix. The depth pass alone consumes the
// additional casters. Both passes share one matrix buffer and material.
export function splitPasses(mesh) {
  mesh.onBeforeShadow = () => { mesh.count = mesh.userData.casters; };
  mesh.onAfterShadow = () => { mesh.count = mesh.userData.drawn; };
}
export function counts(mesh, drawn, casters) {
  mesh.userData.drawn = mesh.count = drawn;
  mesh.userData.casters = casters;
  mesh.visible = casters > 0;
}

function include() {
  return true;
}
export function partition(items, order, clip, view, filter = include) {
  let drawn = 0;
  order.length = 0;
  for (const item of items) {
    if (!clip.intersectsSphere(item.sphere) || !filter(item)) {
      item.slot = -1;
      continue;
    }
    if (view.intersectsSphere(item.sphere)) {
      if (drawn < order.length) order.push(order[drawn]);
      order[drawn++] = item;
    } else order.push(item);
  }
  return drawn;
}

// Apply the same conservative camera test to individual trail instances.
// Bake their full world-space bounds once. The caller passes the expanded
// frustum so a nearby pine can still cast onto the visible road.
export function instanceWindow(mesh, entries) {
  const {geometry} = mesh;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const items = entries.map(([matrix, color], slot) => {
    const sphere = geometry.boundingSphere.clone().applyMatrix4(matrix);
    sphere.radius += 0.12; // wind in the pine and apple crowns
    return {matrix, color: color == null ? null : new T.Color(color), sphere, slot};
  });
  mesh.frustumCulled = false;
  splitPasses(mesh);
  const order = [];
  return (clip, view) => {
    const drawn = partition(items, order, clip, view);
    let count = 0, changed = false;
    for (const item of order) {
      if (item.slot !== count) {
        mesh.setMatrixAt(count, item.matrix);
        if (item.color) mesh.setColorAt(count, item.color);
        item.slot = count;
        changed = true;
      }
      count++;
    }
    counts(mesh, drawn, count);
    if (changed) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}
