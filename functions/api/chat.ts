import { handleEdgeChatStream, type CfPagesContext } from '../_shared/chatEdge.ts'

export function onRequestPost(context: CfPagesContext): Promise<Response> {
  return handleEdgeChatStream(context)
}
