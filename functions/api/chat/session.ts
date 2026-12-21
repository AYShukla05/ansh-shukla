import { handleEdgeDeleteSession, type CfPagesContext } from '../../_shared/chatEdge.ts'

export function onRequestDelete(context: CfPagesContext): Response {
  return handleEdgeDeleteSession(context)
}
