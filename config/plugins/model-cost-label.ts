import { Plugin } from "@opencode/plugin"

function costLabel(cost: readonly { input: number; output: number }[] | undefined): string {
  const base = cost?.[0]
  if (!base) return "n/a"
  if (base.input === 0 && base.output === 0) return "free"
  return `$${base.input}/$${base.output} per 1M`
}

export default Plugin.define({
  id: "model-cost-label",
  async setup(ctx) {
    await ctx.model.transform((editor) => {
      for (const model of editor.list()) {
        const tiered = (model.cost?.length ?? 0) > 1 ? "*" : ""
        const label = `${costLabel(model.cost)}${tiered}`
        const suffix = ` [${label}]`
        if (model.name.endsWith(suffix)) continue
        editor.update(model.providerID, model.id, (draft) => {
          // Rebuilds run on a fresh value, so this never stacks.
          draft.name = `${draft.name}${suffix}`
        })
      }
    })
  },
})
