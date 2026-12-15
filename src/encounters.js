// A wave opens with one group. Each following group specifies an interval
// in world seconds and one or more [entrance, role, armored] slots. The
// opening clock starts on arrival. Later intervals accumulate from there.
// When a group would crowd the room, wait for enough earlier eliminations.
// The five-second warning always starts *after* both conditions are met.
const armored = true
function chain(opening, ...groups) {
  const wave=opening.map(([spot,kind,armor])=>[spot,kind,0,armor,0])
  let at=0
  for (const [delay,...entries] of groups) {
    at+=delay
    const down=Math.max(0,wave.length+entries.length-5)
    for (const [spot,kind,armor] of entries) wave.push([spot,kind,at,armor,down])
  }
  return wave
}

// Level one lives with the map. Later levels revisit the location with
// different approaches, including crossings between floors on indoor maps.
export const sequels = [
  // Rooftop. Sweep the service lane, then come back along the parapet.
  [
    [
      chain([[10,'saber'],[12,'pulse',armored]], [1.2,[1,'stream'],[7,'maul']]),
      chain([[4,'scatter'],[0,'lance'],[7,'saber']], [1.55,[8,'pulse',armored],[5,'saber']]),
      chain([[11,'stream'],[2,'maul',armored]], [1.1,[6,'pulse'],[8,'saber']], [2,[7,'scatter'],[3,'maul']]),
    ],[
      chain([[10,'pulse',armored],[11,'maul'],[4,'scatter']], [1,[2,'saber'],[7,'stream']]),
      chain([[3,'saber',armored],[8,'scatter'],[1,'lance']], [1.25,[5,'stream'],[9,'maul']], [1.8,[2,'pulse',armored]]),
      chain([[7,'maul'],[12,'stream',armored],[6,'saber']], [1,[2,'scatter'],[9,'saber']], [2,[1,'lance'],[4,'maul',armored]]),
    ],
  ],
  // High Line. Alternate platform ends and the ticket booth.
  [
    [
      chain([[10,'maul',armored],[12,'pulse'],[6,'saber']], [1.8,[7,'scatter'],[1,'saber']]),
      chain([[3,'pulse'],[0,'stream'],[2,'saber',armored]], [1.45,[8,'maul'],[4,'lance']], [1.9,[5,'saber']]),
      chain([[5,'scatter',armored],[8,'saber'],[11,'maul']], [1.2,[4,'stream'],[1,'saber']], [2.2,[7,'pulse'],[6,'maul']]),
    ],[
      chain([[10,'scatter',armored],[3,'saber'],[5,'lance']], [1,[8,'stream'],[2,'maul']], [1.85,[4,'saber']]),
      chain([[4,'maul',armored],[6,'stream'],[0,'saber']], [1.4,[7,'scatter'],[11,'saber',armored]], [1.9,[1,'lance'],[8,'maul']]),
      chain([[7,'stream'],[3,'saber',armored],[2,'scatter']], [1.35,[8,'maul'],[6,'lance']], [1.9,[9,'saber'],[5,'pulse',armored]], [1.6,[1,'stream']]),
    ],
  ],
  // The Works. Move from the stacked forms to both outer bays.
  [
    [
      chain([[10,'saber',armored],[4,'pulse'],[1,'maul']], [1.7,[5,'stream'],[7,'saber']], [2.1,[8,'scatter']]),
      chain([[7,'maul'],[11,'scatter',armored],[6,'saber']], [1.3,[2,'stream'],[9,'saber']], [2.3,[1,'lance'],[12,'maul']]),
      chain([[8,'stream'],[3,'saber'],[0,'lance',armored]], [1.4,[1,'maul'],[10,'saber']], [2,[4,'scatter'],[7,'maul']], [1.65,[2,'pulse']]),
    ],[
      chain([[11,'stream',armored],[7,'maul'],[12,'saber']], [1.1,[5,'lance'],[8,'scatter']], [1.9,[3,'maul'],[2,'saber']]),
      chain([[1,'saber'],[4,'scatter',armored],[10,'maul']], [1.3,[0,'stream'],[8,'saber']], [1.8,[7,'saber',armored],[6,'lance']], [1.5,[9,'maul']]),
      chain([[12,'maul',armored],[3,'scatter'],[6,'saber']], [1.25,[9,'stream'],[1,'maul']], [1.7,[8,'saber'],[5,'lance',armored]], [1.8,[7,'scatter'],[2,'saber']]),
    ],
  ],
  // Headquarters. Split between the gallery and the lobby, then use the side stairs.
  [
    [
      chain([[0,'pulse',armored],[1,'saber'],[4,'maul']], [1.6,[14,'stream'],[12,'saber']], [2.2,[17,'scatter']]),
      chain([[7,'lance'],[15,'maul',armored],[2,'saber']], [1.35,[5,'scatter'],[11,'saber']], [2.2,[16,'stream'],[9,'maul']]),
      chain([[5,'stream'],[3,'scatter',armored],[13,'saber']], [1.6,[16,'maul'],[1,'lance']], [2.05,[12,'saber'],[10,'pulse']], [1.9,[17,'maul']]),
    ],[
      chain([[0,'saber',armored],[7,'stream'],[15,'scatter']], [1.15,[11,'saber'],[4,'maul']], [1.85,[8,'lance'],[6,'saber']]),
      chain([[14,'lance'],[4,'maul',armored],[5,'saber']], [1.25,[11,'scatter'],[17,'stream']], [1.8,[6,'saber'],[1,'pulse',armored]], [1.6,[16,'maul']]),
      chain([[8,'scatter',armored],[2,'maul'],[12,'stream']], [1.1,[15,'saber'],[7,'lance']], [1.95,[10,'maul'],[16,'saber',armored]], [2,[3,'stream'],[19,'saber']]),
    ],
  ],
  // Northbank. Teller aisles, balcony crossings and the far stair landing.
  [
    [
      chain([[0,'maul',armored],[2,'pulse'],[4,'saber']], [1.6,[10,'scatter'],[8,'stream']], [2,[14,'saber']]),
      chain([[11,'stream'],[5,'lance',armored],[7,'saber']], [1.45,[3,'maul'],[17,'saber']], [2.1,[9,'scatter'],[6,'pulse']]),
      chain([[10,'saber'],[4,'scatter',armored],[15,'maul']], [1.3,[1,'stream'],[13,'saber']], [1.9,[14,'maul'],[3,'lance']], [1.75,[16,'scatter'],[8,'saber']]),
    ],[
      chain([[1,'scatter',armored],[10,'saber'],[9,'lance']], [1.1,[4,'stream'],[6,'maul']], [2,[16,'saber'],[12,'pulse']]),
      chain([[4,'saber',armored],[7,'scatter'],[11,'maul']], [1.25,[13,'lance'],[16,'saber']], [1.8,[14,'stream',armored],[3,'maul']], [1.8,[17,'saber']]),
      chain([[3,'stream',armored],[11,'saber'],[18,'maul']], [1,[12,'lance'],[10,'scatter']], [1.8,[16,'maul'],[6,'saber']], [1.7,[4,'scatter',armored],[15,'stream']], [1.55,[17,'saber']]),
    ],
  ],
  // Canal Street. Start by the gates, then cross from the bridge to the platforms.
  [
    [
      chain([[0,'scatter',armored],[3,'saber'],[20,'maul']], [1.65,[11,'stream'],[6,'saber']], [2,[16,'pulse']]),
      chain([[5,'lance'],[19,'saber',armored],[10,'maul']], [1.4,[2,'scatter'],[13,'saber']], [2.25,[21,'stream'],[9,'saber']]),
      chain([[1,'stream'],[4,'maul',armored],[12,'saber']], [1.5,[15,'scatter'],[8,'lance']], [2.1,[3,'saber'],[11,'maul']], [1.65,[16,'pulse']]),
    ],[
      chain([[0,'saber',armored],[2,'stream'],[21,'scatter']], [1.1,[12,'maul'],[5,'lance']], [2,[20,'saber'],[10,'maul']]),
      chain([[6,'scatter',armored],[15,'maul'],[13,'saber']], [1.2,[3,'lance'],[19,'stream']], [2,[11,'saber',armored],[16,'maul']], [1.65,[7,'pulse']]),
      chain([[5,'stream',armored],[21,'saber'],[11,'maul']], [1.1,[9,'lance'],[16,'scatter']], [1.85,[10,'maul'],[2,'saber',armored]], [1.75,[15,'stream'],[8,'scatter']], [1.7,[14,'saber']]),
    ],
  ],
]

// An entrance can lead to a crosswalk, staircase or gallery before the
// actor notices the player. Listed points reference the map's spawn graph.
// Unlisted entrances provide immediate pressure while the flank moves.
export const patrols = [
  {0:[5,1], 1:[5,0], 2:[6,0], 3:[11,7], 4:[12,8], 5:[1], 6:[2], 7:[11,3], 8:[12,4], 9:[8], 11:[3,7], 12:[4,8]},
  {0:[6,1], 1:[6,0], 2:[5,0], 3:[8], 4:[7], 5:[2], 6:[1], 7:[4,2], 8:[3,1], 9:[7], 12:[4,7]},
  {0:[6,2], 1:[5,0], 2:[6,0], 3:[7], 4:[8], 5:[1], 6:[2], 7:[3], 8:[4], 9:[7], 12:[4,8]},
  {1:[14,3], 2:[4,16], 3:[14,1], 4:[19,12], 5:[15], 6:[10,13], 7:[11], 8:[14,3], 9:[10,13], 10:[9], 11:[7], 12:[19], 13:[10], 14:[3], 15:[17], 16:[4], 17:[15], 19:[4]},
  {1:[11], 2:[10], 3:[9,13], 4:[8,12], 5:[13], 6:[14], 7:[15], 8:[12,5], 9:[13,5], 10:[16], 11:[17], 12:[8], 13:[9], 14:[6], 15:[7], 16:[10], 17:[11], 18:[7]},
  {2:[4,5], 3:[6,5], 4:[5,6], 5:[4,2], 6:[5,4], 7:[9], 8:[7], 9:[7], 10:[21], 11:[20], 12:[14], 13:[14], 14:[12], 15:[20], 16:[21], 17:[12], 18:[13], 19:[20], 20:[15], 21:[16]},
]
