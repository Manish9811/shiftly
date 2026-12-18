import { DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'

// A scheduled shift. employeeId = null means it's an open shift that needs cover.
export const Shift = sequelize.define('Shift', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  companyId: { type: DataTypes.UUID, allowNull: false },
  employeeId: { type: DataTypes.UUID },
  locationId: { type: DataTypes.UUID, allowNull: false },
  teamId: { type: DataTypes.UUID },
  jobRoleId: { type: DataTypes.UUID },
  date: { type: DataTypes.DATEONLY, allowNull: false },
  start: { type: DataTypes.TIME, allowNull: false, field: 'start_time' },
  end: { type: DataTypes.TIME, allowNull: false, field: 'end_time' },
  breakMinutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  notes: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  published: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  createdById: { type: DataTypes.UUID },
}, { tableName: 'shifts' })
