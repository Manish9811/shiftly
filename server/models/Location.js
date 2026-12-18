import { DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'

export const Location = sequelize.define('Location', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  companyId: { type: DataTypes.UUID, allowNull: false },
  name: { type: DataTypes.STRING(120), allowNull: false },
  address: { type: DataTypes.STRING(255), allowNull: false, defaultValue: '' },
  phone: { type: DataTypes.STRING(40), allowNull: false, defaultValue: '' },
  timezone: { type: DataTypes.STRING(64), allowNull: false, defaultValue: 'UTC' },
}, { tableName: 'locations' })
