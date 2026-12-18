import { DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'

export const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Casual']

// A person on the team. They may or may not have a login (userId).
export const Employee = sequelize.define('Employee', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  companyId: { type: DataTypes.UUID, allowNull: false },
  userId: { type: DataTypes.UUID, unique: true },
  firstName: { type: DataTypes.STRING(80), allowNull: false },
  lastName: { type: DataTypes.STRING(80), allowNull: false, defaultValue: '' },
  email: { type: DataTypes.STRING(254), allowNull: false, set(value) { this.setDataValue('email', String(value).trim().toLowerCase()) } },
  phone: { type: DataTypes.STRING(40), allowNull: false, defaultValue: '' },
  jobRoleId: { type: DataTypes.UUID },
  locationId: { type: DataTypes.UUID },
  teamId: { type: DataTypes.UUID },
  accessLevel: { type: DataTypes.ENUM('ADMIN', 'MANAGER', 'EMPLOYEE'), allowNull: false, defaultValue: 'EMPLOYEE' },
  employmentType: { type: DataTypes.ENUM(...EMPLOYMENT_TYPES), allowNull: false, defaultValue: 'Part-time' },
  hourlyRate: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
  status: { type: DataTypes.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
  startDate: { type: DataTypes.DATEONLY },
  emergencyContact: { type: DataTypes.STRING(200), allowNull: false, defaultValue: '' },
}, { tableName: 'employees' })
