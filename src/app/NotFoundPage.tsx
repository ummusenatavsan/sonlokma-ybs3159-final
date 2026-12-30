import { Link } from 'react-router-dom'
import { EmptyState, PageHeader } from '../components/ui/Feedback'

export function NotFoundPage() {
  return <>
    <PageHeader title="Sayfa bulunamadı" />
    <EmptyState title="Bu adres kullanılamıyor">
      <Link to="/" className="button">Genel Bakış’a dön</Link>
    </EmptyState>
  </>
}
