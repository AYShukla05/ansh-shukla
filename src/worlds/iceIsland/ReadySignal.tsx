import { WorldReadySignal, type WorldReadySignalProps } from '../../scene/WorldReadySignal'

export function ReadySignal({ minMeshes = 28, ...props }: WorldReadySignalProps) {
  return <WorldReadySignal minMeshes={minMeshes} {...props} />
}
