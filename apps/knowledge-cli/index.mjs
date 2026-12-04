#!/usr/bin/env node
/**
 * SageGraph Knowledge CLI — Skeleton Crew 的第二个独立 app。
 * 与 apps/web 共用 core/ 里的图谱与知识上下文骨架。
 */

import { getGraphStats, queryNodesByKeyword, queryNeighbors, getGraphSubgraph } from '../../core/graph-rag.js'
import { knowledgeContext, formatForPrompt } from '../../core/knowledge-context.js'

const [command = 'stats', ...args] = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : fallback
}

async function main() {
  switch (command) {
    case 'stats': {
      console.log(JSON.stringify(await getGraphStats(), null, 2))
      break
    }
    case 'query': {
      const q = args.filter((a) => !a.startsWith('--')).join(' ')
      if (!q) throw new Error('用法: cli.mjs query "淬火"')
      const kc = await knowledgeContext({ keywords: [q], limit: Number(flag('limit', 5)) })
      console.log(formatForPrompt(kc) || '未命中知识，请换个关键词。')
      break
    }
    case 'nodes': {
      const q = args.filter((a) => !a.startsWith('--')).join(' ')
      if (!q) throw new Error('用法: cli.mjs nodes "后底" --limit 10')
      const nodes = await queryNodesByKeyword(q, Number(flag('limit', 10)))
      console.log(JSON.stringify(nodes, null, 2))
      break
    }
    case 'neighbors': {
      const id = args.filter((a) => !a.startsWith('--'))[0]
      if (!id) throw new Error('用法: cli.mjs neighbors "proc:淬火" --limit 10')
      console.log(JSON.stringify(await queryNeighbors(id, Number(flag('limit', 10))), null, 2))
      break
    }
    case 'sample': {
      const data = await getGraphSubgraph(Number(flag('limit', 40)), flag('seed', null))
      console.log(JSON.stringify({
        seed: data.seed,
        sampleNodes: data.sampleNodes,
        sampleEdges: data.sampleEdges,
        totalNodes: data.totalNodes,
        totalEdges: data.totalEdges,
        nodes: data.nodes.slice(0, 5),
      }, null, 2))
      break
    }
    default:
      throw new Error(`未知命令: ${command}\n可用命令: stats | query | nodes | neighbors | sample`)
  }
}

main().catch((e) => {
  console.error(`[SageGraph CLI] ${e.message}`)
  process.exitCode = 1
})
