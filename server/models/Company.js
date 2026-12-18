import { DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'

// A business using Shiftly. Every other record belongs to exactly one company.
export const Company = sequelize.define('Company', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  // Short public identifier shown to admins, e.g. "SHF-7K3P9Q"
  code: { type: DataTypes.STRING(16), allowNull: false, unique: true },
  name: { type: DataTypes.STRING(120), allowNull: false },
  industry: { type: DataTypes.STRING(60), allowNull: false, defaultValue: 'Other' },
  timezone: { type: DataTypes.STRING(64), allowNull: false, defaultValue: 'UTC' },
  weekStart: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'Monday' },
  currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: 'USD' },
  permissions: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  leaveEntitlements: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  isDemo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
}, { tableName: 'companies' })
