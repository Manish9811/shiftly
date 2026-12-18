import { DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'

// A job role such as "Barista" with a default pay rate. Called "roles" in the API and UI.
export const JobRole = sequelize.define('JobRole', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  companyId: { type: DataTypes.UUID, allowNull: false },
  name: { type: DataTypes.STRING(120), allowNull: false },
  hourlyRate: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
}, { tableName: 'job_roles' })
