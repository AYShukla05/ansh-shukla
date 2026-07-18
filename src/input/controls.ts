export const Controls = {
  forward: 'forward',
  back: 'back',
  left: 'left',
  right: 'right',
  drift: 'drift',
} as const

export type Controls = (typeof Controls)[keyof typeof Controls]

export const controlsMap = [
  { name: Controls.forward, keys: ['ArrowUp', 'KeyW'] },
  { name: Controls.back, keys: ['ArrowDown', 'KeyS'] },
  { name: Controls.left, keys: ['ArrowLeft', 'KeyA'] },
  { name: Controls.right, keys: ['ArrowRight', 'KeyD'] },
  { name: Controls.drift, keys: ['Space', 'ShiftLeft', 'ShiftRight'] },
]
