import { handleEdgeChatHealth, type CfPagesContext } from '../../_shared/chatEdge.ts'

export function onRequestGet(context: CfPagesContext): Response {
  return handleEdgeChatHealth(context)
}
