import { DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'

// Newsfeed post. locationId = null means it's for everyone in the company.
export const Post = sequelize.define('Post', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  companyId: { type: DataTypes.UUID, allowNull: false },
  authorId: { type: DataTypes.UUID, allowNull: false },
  locationId: { type: DataTypes.UUID },
  body: { type: DataTypes.TEXT, allowNull: false },
  pinned: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
}, { tableName: 'posts' })

export const PostComment = sequelize.define('PostComment', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  companyId: { type: DataTypes.UUID, allowNull: false },
  postId: { type: DataTypes.UUID, allowNull: false },
  authorId: { type: DataTypes.UUID, allowNull: false },
  body: { type: DataTypes.TEXT, allowNull: false },
}, { tableName: 'post_comments' })

export const PostLike = sequelize.define('PostLike', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  companyId: { type: DataTypes.UUID, allowNull: false },
  postId: { type: DataTypes.UUID, allowNull: false },
  employeeId: { type: DataTypes.UUID, allowNull: false },
}, { tableName: 'post_likes', updatedAt: false })
