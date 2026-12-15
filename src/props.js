// [x, z, kind, support height, visible surface height], in metres.
// A desk or bench uses one collision box including its back. Keep the
// pickup ray above that box and rest the model on the worktop or seat.
export const propPlacements = [
  // Rooftop. A maintenance crew's coffee break around the condensers.
  [
    [-2.29, 7.55, 'can'], [1.65, 6.94, 'mug'], [2.91, 8.53, 'brick'],
    [-5.18, 6.77, 'mug', 1.05, 1.063], [-6.11, 6.5, 'book', 1.05, 1.063],
    [6.85, 6.14, 'can'], [-8.85, 2.45, 'brick'],
    [-4.22, -1.96, 'can', 1.05, 1.063], [3.03, -2.23, 'brick', 1.05, 1.063],
    [4.36, -2.01, 'mug', 1.05, 1.063], [-2.66, -7.18, 'brick'],
    [6.19, -8.41, 'can', 1.05, 1.063], [9.03, -3.21, 'book'],
  ],

  // High Line. Lost reading material and drinks mark both platform lanes.
  [
    [-2.44, 9.69, 'book'], [1.69, 8.98, 'can'], [-2.78, 12.23, 'shard'],
    [6.19, 9.32, 'shard'], [-6.89, 4.7, 'can'],
    [-5.91, .24, 'book', 1.05, 1.063], [6.12, .12, 'mug', 1.05, 1.063],
    [1.32, .38, 'shard'], [4.16, -4.69, 'can'], [-3.33, -6.24, 'brick'],
    [-5.25, -9.61, 'can', 1.05, 1.063], [5.14, -9.93, 'book', 1.05, 1.063],
    [-8.23, -11.75, 'shard'],
  ],

  // The Works. Loose masonry and lunch supplies on the concrete forms.
  [
    [-2.37, 6.61, 'brick'], [1.69, 6.03, 'shard'], [2.81, 7.56, 'can'],
    [-8.3, 7.35, 'brick', 1.05], [-9.39, 7.7, 'mug', 1.05],
    [9.56, 7.22, 'can', 1.05], [-6.12, 1.68, 'brick'],
    [4.45, -.87, 'brick'], [-2.46, -2.62, 'shard', 1.05],
    [2.38, -2.68, 'brick', 1.05], [3.33, -2.46, 'can', 1.05],
    [-9.12, -6.63, 'brick'], [8.87, -5.62, 'book'], [1.48, -9.36, 'brick'],
  ],

  // Headquarters. Leave the keyboards and folder stacks clear on every desk.
  [
    [-2.29, 10.74, 'stapler'], [1.63, 10.14, 'mug'], [-2.98, 12.12, 'book'],
    [-3.81, 3.94, 'phone', 1.02, .773], [-2.96, 4.48, 'mug', 1.02, .773],
    [5.13, 8.72, 'stapler', 1.08, .773], [5.72, 8.03, 'phone', 1.08, .773],
    [-7.53, 14.85, 'book'], [2.76, -7.36, 'phone', 1.02, .773],
    [-9.56, -11.05, 'mug', 1.06, .773], [12.25, -9.26, 'can'],
    [-12.7, 2.75, 'stapler', 4.66, 4.373], [10.94, -7, 'phone', 4.66, 4.373],
    [-1.71, -2.1, 'book', 3.6],
  ],

  // Northbank. Reception desks, the two teller rows and the upper galleries.
  [
    [-2.31, 10.75, 'book'], [1.59, 10.11, 'stapler'], [2.8, 12.05, 'mug'],
    [-5.67, 10.92, 'phone', 1.09, 1.003], [6.37, 10.73, 'book', 1.25, 1.143],
    [-4.55, 4.36, 'stapler', 1.08, .995], [4.52, 4.41, 'mug', 1.08, .995],
    [-5.62, -.2, 'phone', 1.08, .995], [5.68, -.23, 'stapler', 1.08, .995],
    [1.12, -1.17, 'book'], [-11.38, -4.45, 'mug', 4.68, 4.595],
    [11.35, -4.25, 'stapler', 4.68, 4.595], [-6.36, -10.61, 'phone', 4.68, 4.595],
    [6.25, -10.56, 'book', 4.68, 4.595],
  ],

  // Canal Street. Seats on both levels and the landings of all three stairs.
  [
    [-2.37, 13.6, 'shard'], [1.62, 12.93, 'book'], [2.95, 14.89, 'can'],
    [-11.22, 13.21, 'book'], [11.67, 13.93, 'shard'],
    [-4.29, 3.77, 'can', 1.02, .47], [2.83, 3.77, 'book', 1.02, .47],
    [-6.41, -7.63, 'shard', 1.07, .47], [6.41, -9.01, 'mug', 1.07, .47],
    [-11.14, 2.21, 'can', 3.6], [2.27, -2.53, 'book', 3.6],
    [12.86, -8.69, 'can', 3.6], [-6.72, -15.1, 'book', 4.65, 4.07],
    [5.52, -15.1, 'shard', 4.65, 4.07],
  ],
]
