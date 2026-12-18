import { useState } from 'react'
import { Heart, MessageCircle, Pin, Send, Trash2, Megaphone } from 'lucide-react'
import { Avatar, Badge, Button, Card, EmptyState, PageHeader, RequestBoundary, SelectField, MockNotice } from '../components/ui'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import useLookups, { useCurrentUser } from '../hooks/useLookups'
import useDataRequest from '../hooks/useDataRequest'
import { timeAgo } from '../utils/date'
import { classNames } from '../utils/format'

function Composer({ onPost }) {
  const { locations } = useData()
  const { session } = useCurrentUser()
  const [body, setBody] = useState('')
  const [locationId, setLocationId] = useState('')
  const [error, setError] = useState('')
  const [posting, setPosting] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!body.trim()) return setError('Write something before posting.')
    setPosting(true)
    try {
      await onPost({ body: body.trim(), locationId: locationId || null })
      setBody('')
      setError('')
    } catch (err) {
      setError(err.message) // keep the text so nothing is lost
    } finally {
      setPosting(false)
    }
  }

  return (
    <Card className="mb-6">
      <form onSubmit={submit} className="p-4">
        <div className="flex gap-3">
          <Avatar name={session?.name} size="md" />
          <div className="flex-1">
            <label htmlFor="post-body" className="sr-only">Write a post</label>
            <textarea
              id="post-body"
              rows={3}
              value={body}
              onChange={(e) => { setBody(e.target.value); setError('') }}
              placeholder="Share an update with your team…"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'post-error' : undefined}
              className="block w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
            />
            {error && <p id="post-error" className="mt-1 text-xs font-medium text-red-600">{error}</p>}
            <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
              <SelectField label="Audience" className="w-56" value={locationId} onChange={(e) => setLocationId(e.target.value)} placeholder="Everyone" options={locations.map((l) => ({ value: l.id, label: l.name }))} />
              <Button type="submit" icon={Send} loading={posting}>Post</Button>
            </div>
          </div>
        </div>
      </form>
    </Card>
  )
}

function PostCard({ post }) {
  const { action, mergeRecords, remove } = useData()
  const { employee: me, can } = useCurrentUser()
  const lookups = useLookups()
  const toast = useToast()
  const [comment, setComment] = useState('')
  const [showComments, setShowComments] = useState(post.comments.length > 0 && post.comments.length <= 2)
  const liked = post.likes.includes(me?.id)

  async function toggleLike() {
    try {
      mergeRecords('posts', await action('post', `/posts/${post.id}/like`))
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  async function addComment(e) {
    e.preventDefault()
    if (!comment.trim()) return
    try {
      mergeRecords('posts', await action('post', `/posts/${post.id}/comments`, { body: comment.trim() }))
      setComment('')
      setShowComments(true)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  async function deletePost() {
    try {
      await remove('posts', post.id)
      toast('Post deleted')
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  return (
    <Card>
      <article className="p-5">
        <header className="flex items-start gap-3">
          <Avatar name={lookups.employeeName(post.authorId)} size="md" />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-slate-900">{lookups.employeeName(post.authorId)}</p>
            <p className="text-xs text-slate-500">
              {timeAgo(post.createdAt)} · {post.locationId ? lookups.locationName(post.locationId) : 'Everyone'}
            </p>
          </div>
          {post.pinned && <Badge tone="blue"><Pin className="h-3 w-3" aria-hidden="true" /> Pinned</Badge>}
          {(post.authorId === me?.id || can('manageSettings')) && (
            <button onClick={deletePost} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Delete post">
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </header>
        <p className="mt-3 whitespace-pre-line text-sm text-slate-800">{post.body}</p>
        <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-3 text-sm">
          <button onClick={toggleLike} aria-pressed={liked} className={classNames('flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-slate-100', liked ? 'text-rose-600' : 'text-slate-500')}>
            <Heart className={classNames('h-4 w-4', liked && 'fill-current')} aria-hidden="true" />
            {post.likes.length} <span className="sr-only">likes{liked ? ', liked by you' : ''}</span>
          </button>
          <button onClick={() => setShowComments((s) => !s)} aria-expanded={showComments} className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100">
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            {post.comments.length} comment{post.comments.length === 1 ? '' : 's'}
          </button>
        </div>
        {showComments && (
          <div className="mt-3 space-y-3">
            {post.comments.map((c) => (
              <div key={c.id} className="flex gap-2">
                <Avatar name={lookups.employeeName(c.authorId)} size="xs" />
                <div className="rounded-lg bg-slate-50 px-3 py-2">
                  <p className="text-xs font-semibold text-slate-800">{lookups.employeeName(c.authorId)} <span className="font-normal text-slate-400">· {timeAgo(c.createdAt)}</span></p>
                  <p className="text-sm text-slate-700">{c.body}</p>
                </div>
              </div>
            ))}
            <form onSubmit={addComment} className="flex gap-2">
              <label htmlFor={`comment-${post.id}`} className="sr-only">Write a comment</label>
              <input id={`comment-${post.id}`} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write a comment…" className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40" />
              <Button type="submit" size="sm" variant="secondary" disabled={!comment.trim()}>Reply</Button>
            </form>
          </div>
        )}
      </article>
    </Card>
  )
}

export default function NewsfeedPage() {
  const request = useDataRequest()
  const { posts, locations, create } = useData()
  const { employee: me } = useCurrentUser()
  const toast = useToast()
  const [filter, setFilter] = useState('')

  const visible = posts
    .filter((p) => !filter || p.locationId === filter || p.locationId === null)
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.createdAt.localeCompare(a.createdAt))

  async function handlePost({ body, locationId }) {
    await create('posts', { body, locationId })
    toast('Posted to the newsfeed')
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Newsfeed"
        description="Announcements and conversations for your team."
        actions={<SelectField label="Show posts for" className="w-56" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="All locations" options={locations.map((l) => ({ value: l.id, label: l.name }))} />}
      />
      <MockNotice>posts are visible to everyone in your organization. New posts appear when the page reloads; there are no push notifications.</MockNotice>
      <RequestBoundary request={request}>
        <Composer onPost={handlePost} />
        {visible.length === 0 ? (
          <Card><EmptyState icon={Megaphone} title="No posts yet" message="Be the first to share an update." /></Card>
        ) : (
          <div className="space-y-4">{visible.map((p) => <PostCard key={p.id} post={p} />)}</div>
        )}
      </RequestBoundary>
    </div>
  )
}
