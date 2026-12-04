# graph-rag Power

用途：把 SageGraph 的图谱检索能力封装成 Kiro agent 可复用的工作流。

输入：自然语言关键词（工序名、参数名、产品名）。

步骤：
1. 调用 `apps/knowledge-cli/index.mjs query "<关键词>"` 获取真实参数区间与图谱引用。
2. 调用 `apps/knowledge-cli/index.mjs nodes "<关键词>"` 定位节点 ID。
3. 调用 `apps/knowledge-cli/index.mjs neighbors "<节点 ID>"` 展开一跳关系。
4. 汇总时保留来源表与样本数，禁止用模拟数据补齐空缺。

输出：一段可直接作为 LLM prompt 上下文的 Markdown，格式与 `core/knowledge-context.js` 的 `formatForPrompt()` 一致。
