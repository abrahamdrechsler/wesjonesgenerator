import { DurableObject } from 'cloudflare:workers'
import { ClickTable } from './new-form.mjs'

export class WjaClicks extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.table = new ClickTable(ctx.storage)
  }

  increment(address) {
    return this.table.increment(address)
  }
}
