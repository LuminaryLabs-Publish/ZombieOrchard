import {terrainGrid} from "./terrain-grid.js";

self.onmessage = ({data: {id, plot}}) => {
  const grid = terrainGrid(plot);
  self.postMessage({id, key: plot.key, grid}, Object.values(grid).map(a => a.buffer));
};
