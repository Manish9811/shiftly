import { DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'

// A work area inside a location (e.g. "Kitchen"), shown with a colour on the schedule
export const TEAM_COLORS = ['amber', 'rose', 'sky', 'emerald', 'violet', 'indigo', 'teal', 'slate']

export const Team = sequelize.define('Team', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  companyId: { type: DataTypes.UUID, allowNull: false },
  locationId: { type: DataTypes.UUID, allowNull: false },
  name: { type: DataTypes.STRING(120), allowNull: false },
  color: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'sky', validate: { isIn: [TEAM_COLORS] } },
}, { tableName: 'teams' })
