import { DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'

// Activity feed entries ("Marcus clocked in"). Shown on the dashboard and as in-app notifications.
export const Activity = sequelize.define('Activity', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  companyId: { type: DataTypes.UUID, allowNull: false },
  actorId: { type: DataTypes.UUID },
  type: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'general' },
  text: { type: DataTypes.STRING(500), allowNull: false },
}, { tableName: 'activities', updatedAt: false })
