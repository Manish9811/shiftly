// Writes an entry to the activity feed (dashboard + notifications bell)
import { Activity } from '../models/index.js'

export function logActivity({ companyId, actorId = null, type = 'general', text }, transaction) {
  return Activity.create({ companyId, actorId, type, text: text.slice(0, 500) }, { transaction })
}
