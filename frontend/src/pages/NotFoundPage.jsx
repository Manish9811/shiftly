import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { EmptyState, Button } from '../components/ui'

export default function NotFoundPage() {
  return (
    <>
      <h1 className="sr-only">Page not found</h1>
      <EmptyState
        icon={Compass}
        title="Page not found"
        message="The page you’re looking for doesn’t exist or was removed."
        action={<Link to="/dashboard"><Button>Back to dashboard</Button></Link>}
      />
    </>
  )
}
