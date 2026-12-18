import { DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'

// A login account. Each user is linked to one employee record (see Employee.userId).
// Sensitive columns are excluded by default and never sent to the browser.
export const User = sequelize.define('User', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  companyId: { type: DataTypes.UUID, allowNull: false },
  email: { type: DataTypes.STRING(254), allowNull: false, unique: true, set(value) { this.setDataValue('email', String(value).trim().toLowerCase()) } },
  passwordHash: { type: DataTypes.STRING(100), allowNull: true },
  isVerified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  emailVerifiedAt: { type: DataTypes.DATE },
  otpHash: { type: DataTypes.STRING(128) },
  otpExpiresAt: { type: DataTypes.DATE },
  otpAttempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  otpLastSentAt: { type: DataTypes.DATE },
  resetTokenHash: { type: DataTypes.STRING(128) },
  resetTokenExpiresAt: { type: DataTypes.DATE },
  inviteTokenHash: { type: DataTypes.STRING(128) },
  inviteExpiresAt: { type: DataTypes.DATE },
  // Bumped on password change/reset so older login cookies stop working
  tokenVersion: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  lastLoginAt: { type: DataTypes.DATE },
  notificationPrefs: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  notificationsSeenAt: { type: DataTypes.DATE },
}, {
  tableName: 'users',
  defaultScope: {
    attributes: { exclude: ['passwordHash', 'otpHash', 'resetTokenHash', 'inviteTokenHash'] },
  },
  scopes: { withSecrets: {} },
})
