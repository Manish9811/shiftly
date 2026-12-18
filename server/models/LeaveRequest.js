import { DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import { LEAVE_TYPES } from '../utils/workforce.js'

export const LeaveRequest = sequelize.define('LeaveRequest', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  companyId: { type: DataTypes.UUID, allowNull: false },
  employeeId: { type: DataTypes.UUID, allowNull: false },
  type: { type: DataTypes.ENUM(...LEAVE_TYPES), allowNull: false },
  startDate: { type: DataTypes.DATEONLY, allowNull: false },
  endDate: { type: DataTypes.DATEONLY, allowNull: false },
  reason: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  status: { type: DataTypes.ENUM('pending', 'approved', 'declined', 'cancelled'), allowNull: false, defaultValue: 'pending' },
  managerNote: { type: DataTypes.TEXT },
  reviewedById: { type: DataTypes.UUID },
  reviewedAt: { type: DataTypes.DATE },
}, { tableName: 'leave_requests' })
