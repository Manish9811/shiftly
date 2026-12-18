// ---------------------------------------------------------------------------
// Loads every model and wires up the relationships between them.
// Import models from here: `import { Employee, Shift } from '../models/index.js'`
// ---------------------------------------------------------------------------
import { sequelize } from '../config/database.js'
import { Company } from './Company.js'
import { User } from './User.js'
import { Location } from './Location.js'
import { Team } from './Team.js'
import { JobRole } from './JobRole.js'
import { Employee } from './Employee.js'
import { Shift } from './Shift.js'
import { Timesheet } from './Timesheet.js'
import { LeaveRequest } from './LeaveRequest.js'
import { Task } from './Task.js'
import { Post, PostComment, PostLike } from './Post.js'
import { Activity } from './Activity.js'

// ---- Company owns everything
for (const Model of [User, Location, Team, JobRole, Employee, Shift, Timesheet, LeaveRequest, Task, Post, PostComment, PostLike, Activity]) {
  Company.hasMany(Model, { foreignKey: 'companyId' })
  Model.belongsTo(Company, { foreignKey: 'companyId' })
}

// ---- Organisation structure
Location.hasMany(Team, { foreignKey: 'locationId', as: 'teams' })
Team.belongsTo(Location, { foreignKey: 'locationId', as: 'location' })

// ---- People
User.hasOne(Employee, { foreignKey: 'userId', as: 'employee' })
Employee.belongsTo(User, { foreignKey: 'userId', as: 'user' })
Employee.belongsTo(JobRole, { foreignKey: 'jobRoleId', as: 'jobRole' })
Employee.belongsTo(Location, { foreignKey: 'locationId', as: 'location' })
Employee.belongsTo(Team, { foreignKey: 'teamId', as: 'team' })

// ---- Scheduling & time
Shift.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' })
Shift.belongsTo(Location, { foreignKey: 'locationId', as: 'location' })
Shift.belongsTo(Team, { foreignKey: 'teamId', as: 'team' })
Shift.belongsTo(JobRole, { foreignKey: 'jobRoleId', as: 'jobRole' })
Employee.hasMany(Shift, { foreignKey: 'employeeId', as: 'shifts' })

Timesheet.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' })
Timesheet.belongsTo(Shift, { foreignKey: 'shiftId', as: 'shift' })
Timesheet.belongsTo(Location, { foreignKey: 'locationId', as: 'location' })
Employee.hasMany(Timesheet, { foreignKey: 'employeeId', as: 'timesheets' })

LeaveRequest.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' })
LeaveRequest.belongsTo(Employee, { foreignKey: 'reviewedById', as: 'reviewer' })
Employee.hasMany(LeaveRequest, { foreignKey: 'employeeId', as: 'leaveRequests' })

// ---- Collaboration
Task.belongsTo(Employee, { foreignKey: 'assigneeId', as: 'assignee' })
Task.belongsTo(Employee, { foreignKey: 'createdById', as: 'createdBy' })
Task.belongsTo(Location, { foreignKey: 'locationId', as: 'location' })

Post.belongsTo(Employee, { foreignKey: 'authorId', as: 'author' })
Post.belongsTo(Location, { foreignKey: 'locationId', as: 'location' })
Post.hasMany(PostComment, { foreignKey: 'postId', as: 'comments' })
Post.hasMany(PostLike, { foreignKey: 'postId', as: 'likes' })
PostComment.belongsTo(Post, { foreignKey: 'postId' })
PostComment.belongsTo(Employee, { foreignKey: 'authorId', as: 'author' })
PostLike.belongsTo(Post, { foreignKey: 'postId' })
PostLike.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' })

Activity.belongsTo(Employee, { foreignKey: 'actorId', as: 'actor' })

export { sequelize, Company, User, Location, Team, JobRole, Employee, Shift, Timesheet, LeaveRequest, Task, Post, PostComment, PostLike, Activity }
