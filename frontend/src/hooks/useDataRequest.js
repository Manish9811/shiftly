import { useData } from '../context/DataContext'

/**
 * Loading / error state of the company data loaded from the API.
 * Pass the result to <RequestBoundary request={...}> to show a skeleton or a retry button.
 */
export default function useDataRequest() {
  const { status, error, reload } = useData()
  return { status, error, retry: reload, isLoading: status === 'loading', isError: status === 'error' }
}
