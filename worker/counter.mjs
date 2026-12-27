import { DurableObject } from 'cloudflare:workers'
import { ClickTable } from './new-form.mjs'

export class WjaClicks extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.table = new ClickTable(ctx.storage)
  }

  report(offset, limit) {
    return this.table.report(offset, limit)
  }

  increment(address) {
    return this.table.increment(address)
  }
}
