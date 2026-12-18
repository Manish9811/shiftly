import { DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'

// Worked time for one employee on one day.
// breaks:  [{ start: 'HH:MM', end: 'HH:MM' | null }]
// history: [{ text, at }] — an audit trail shown on the timesheet page
export const Timesheet = sequelize.define('Timesheet', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  companyId: { type: DataTypes.UUID, allowNull: false },
  employeeId: { type: DataTypes.UUID, allowNull: false },
  shiftId: { type: DataTypes.UUID },
  locationId: { type: DataTypes.UUID },
  date: { type: DataTypes.DATEONLY, allowNull: false },
  clockIn: { type: DataTypes.TIME, allowNull: false },
  clockOut: { type: DataTypes.TIME },
  // Exact timestamps recorded by the Time Clock (used for the live timer)
  clockInAt: { type: DataTypes.DATE },
  clockOutAt: { type: DataTypes.DATE },
  breaks: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  status: { type: DataTypes.ENUM('pending', 'approved', 'rejected'), allowNull: false, defaultValue: 'pending' },
  notes: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  history: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  reviewedById: { type: DataTypes.UUID },
  reviewedAt: { type: DataTypes.DATE },
}, { tableName: 'timesheets' })
