import { WorldReadySignal, type WorldReadySignalProps } from '../../scene/WorldReadySignal'

export function ReadySignal({ minMeshes = 40, ...props }: WorldReadySignalProps) {
  return <WorldReadySignal minMeshes={minMeshes} {...props} />
}
