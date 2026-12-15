// Exercise combat from its opening pose without simulating five seconds
// of unrelated movement or adding spawn sounds to action event assertions.
export function skipOpening(game) {
  const emit=game.emit
  try {
    game.emit=()=>{}
    for (const warning of game.warnings) warning.left=0
    game.reinforce()
    return game
  } finally {
    game.emit=emit
  }
}
