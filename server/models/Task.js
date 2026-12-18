import { DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'

export const Task = sequelize.define('Task', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  companyId: { type: DataTypes.UUID, allowNull: false },
  title: { type: DataTypes.STRING(200), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  assigneeId: { type: DataTypes.UUID },
  locationId: { type: DataTypes.UUID },
  dueDate: { type: DataTypes.DATEONLY, allowNull: false },
  status: { type: DataTypes.ENUM('todo', 'in_progress', 'done'), allowNull: false, defaultValue: 'todo' },
  priority: { type: DataTypes.ENUM('High', 'Medium', 'Low'), allowNull: false, defaultValue: 'Medium' },
  createdById: { type: DataTypes.UUID },
  completedAt: { type: DataTypes.DATE },
}, { tableName: 'tasks' })
