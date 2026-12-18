// ---------------------------------------------------------------------------
// Newsfeed: posts, likes and comments (team communication)
// ---------------------------------------------------------------------------
import { UniqueConstraintError } from 'sequelize'
import { sequelize, Location, Post, PostComment, PostLike } from '../models/index.js'
import { forbidden, notFound } from '../utils/AppError.js'
import { assertInCompany, findInCompany, ok, paginate, paginationMeta } from '../utils/query.js'
import { serializePost } from '../utils/serialize.js'
import { logActivity } from '../services/activityService.js'

const withRelations = [
  { model: PostLike, as: 'likes', attributes: ['employeeId'] },
  { model: PostComment, as: 'comments' },
]

async function loadPost(id, companyId) {
  return findInCompany(Post, id, companyId, 'Post', { include: withRelations })
}

const canModerate = (req) => req.auth.can('manageSettings')

// GET /api/posts?locationId=&page=&limit=
export async function list(req, res) {
  const q = req.validatedQuery
  const where = { companyId: req.auth.companyId }
  if (q.locationId) where.locationId = q.locationId
  const page = paginate(q, 50)
  const [count, rows] = await Promise.all([
    Post.count({ where }),
    Post.findAll({ where, include: withRelations, order: [['pinned', 'DESC'], ['createdAt', 'DESC']], limit: page.limit, offset: page.offset }),
  ])
  ok(res, rows.map(serializePost), paginationMeta(page, count))
}

// POST /api/posts { body, locationId }
export async function create(req, res) {
  const { companyId, employee: me } = req.auth
  await assertInCompany(Location, req.body.locationId, companyId, 'Location')
  const pinned = Boolean(req.body.pinned) && canModerate(req)
  const post = await sequelize.transaction(async (transaction) => {
    const created = await Post.create({ companyId, authorId: me.id, body: req.body.body, locationId: req.body.locationId || null, pinned }, { transaction })
    await logActivity({ companyId, actorId: me.id, type: 'post', text: `${me.firstName} ${me.lastName} posted in the newsfeed` }, transaction)
    return created
  })
  ok(res, serializePost(await loadPost(post.id, companyId)), undefined, 201)
}

// DELETE /api/posts/:id — author or admins
export async function remove(req, res) {
  const post = await findInCompany(Post, req.params.id, req.auth.companyId, 'Post')
  if (post.authorId !== req.auth.employee.id && !canModerate(req)) throw forbidden('You can only delete your own posts.')
  await post.destroy()
  ok(res, { id: post.id })
}

// PATCH /api/posts/:id/pin { pinned } — admins
export async function pin(req, res) {
  if (!canModerate(req)) throw forbidden()
  const post = await findInCompany(Post, req.params.id, req.auth.companyId, 'Post')
  await post.update({ pinned: req.body.pinned })
  ok(res, serializePost(await loadPost(post.id, req.auth.companyId)))
}

// POST /api/posts/:id/like — toggles your like
export async function toggleLike(req, res) {
  const { companyId, employee: me } = req.auth
  const post = await findInCompany(Post, req.params.id, companyId, 'Post')
  const existing = await PostLike.findOne({ where: { postId: post.id, employeeId: me.id } })
  if (existing) await existing.destroy()
  else {
    try {
      await PostLike.create({ companyId, postId: post.id, employeeId: me.id })
    } catch (error) {
      if (!(error instanceof UniqueConstraintError)) throw error // double-click: already liked
    }
  }
  ok(res, serializePost(await loadPost(post.id, companyId)))
}

// POST /api/posts/:id/comments { body }
export async function addComment(req, res) {
  const { companyId, employee: me } = req.auth
  const post = await findInCompany(Post, req.params.id, companyId, 'Post')
  await PostComment.create({ companyId, postId: post.id, authorId: me.id, body: req.body.body })
  ok(res, serializePost(await loadPost(post.id, companyId)), undefined, 201)
}

// DELETE /api/posts/:id/comments/:commentId — comment author or admins
export async function removeComment(req, res) {
  const { companyId, employee: me } = req.auth
  const comment = await PostComment.findOne({ where: { id: req.params.commentId, postId: req.params.id, companyId } })
  if (!comment) throw notFound('Comment')
  if (comment.authorId !== me.id && !canModerate(req)) throw forbidden('You can only delete your own comments.')
  await comment.destroy()
  ok(res, serializePost(await loadPost(req.params.id, companyId)))
}
