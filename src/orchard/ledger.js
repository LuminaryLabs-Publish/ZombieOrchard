import { groupName, places, town } from "./valley.js";

// Store page recipes with other portable Nexus outputs. The live route graph,
// player resources and valley status are read only when drawing the pages.
export const ledgerOperations = [
  {
    id: "orchard.cartography", version: "1", pure: true,
    inputs: { brief: "object" }, outputs: { map: "object" },
    execute({ brief }) {
      const [x,z] = brief.extent;
      const districts = [0, 6, 12].map(start => ({
        title: groupName(start),
        places: places.map((name,index) => ({
          id: start + index, name, title: town(start + index),
        })),
      }));
      return { map: {
        extent: [x,z], districts,
        gates: [[x,0],[0,z],[-x,0],[0,-z]],
        names: ["East", "South", "West", "North"],
        pin: brief.palette.gold, apple: brief.palette.apple,
      }};
    },
  },
  {
    id: "orchard.margin-zombie", version: "1", pure: true,
    inputs: { brief: "object" }, outputs: { rig: "object" },
    execute({ brief }) {
      const count = brief.families.actor.walker[3];
      return { rig: {
        kind:"walker", index:brief.seed % count, stride:34,
        speed:102, idleMs:1650, printMs:2400, eye:brief.palette.spirit,
      }};
    },
  },
  {
    id: "orchard.ledger", version: "1", pure: true,
    inputs: { atlas: "object", walker: "object" }, outputs: { ledger: "object" },
    execute({ atlas, walker }) {
      const pages = [
        ["ledger","Map","map","L"],
        ["construction","Farm","build","B"],
        ["exchange","Market","shop","M"],
        ["roster","Crew","hand","R"],
        ["inventory","Satchel","bag","I"],
        ["knowledge","Guide","book","G"],
      ].map(([route, title, icon, key]) => ({ route, title, icon, key }));
      return { ledger: {
        pages, atlas, walker,
        valley: ["Map", "Works", "People", "Seeds"],
        sheet: { touch: 44, compactBelow: 680, paperSeed:2867 },
      }};
    },
  },
];
