import { createElement, lazy, type ComponentType } from 'react'
import { useDemoSession } from '../auth/DemoSession'
import { ScopedMarketingPage } from '../modules/marketing/ScopedMarketingPage'
import { LayoutDashboard, GraduationCap, Store, CalendarDays, Megaphone, Headphones, HandHeart, ChartNoAxesCombined } from 'lucide-react'
import { OverviewPage } from '../modules/overview/OverviewPage'
import { StudentsPage } from '../modules/students/StudentsPage'
import { BusinessesPage } from '../modules/businesses/BusinessesPage'
import { ReservationsPage } from '../modules/reservations/ReservationsPage'
import { MarketingPage } from '../modules/marketing/MarketingPage'
import { SupportPage } from '../modules/support/SupportPage'
import { SuspendedPackagesPage } from '../modules/suspended-packages/SuspendedPackagesPage'
const AnalyticsPage = lazy(() => import('../modules/analytics/AnalyticsPage').then(module => ({ default: module.AnalyticsPage })))
function withMarketingScope(Page:ComponentType){
  return function ModulePage(){
    const {session}=useDemoSession()
    return createElement(session?.sunum&&session.role==='MARKETING'?ScopedMarketingPage:Page)
  }
}

export const modules = [
  { path: '/', label: 'Genel Bakış', Icon: LayoutDashboard, Page: OverviewPage },
  { path: '/ogrenciler', label: 'Öğrenciler', Icon: GraduationCap, Page: withMarketingScope(StudentsPage) },
  { path: '/isletmeler', label: 'İşletmeler', Icon: Store, Page: withMarketingScope(BusinessesPage) },
  { path: '/rezervasyonlar', label: 'Rezervasyonlar', Icon: CalendarDays, Page: withMarketingScope(ReservationsPage) },
  { path: '/pazarlama', label: 'Pazarlama', Icon: Megaphone, Page: MarketingPage },
  { path: '/musteri-hizmetleri', label: 'Müşteri Hizmetleri', Icon: Headphones, Page: SupportPage },
  { path: '/askida-paket', label: 'Askıda Paket', Icon: HandHeart, Page: withMarketingScope(SuspendedPackagesPage) },
  { path: '/analitik', label: 'Analitik', Icon: ChartNoAxesCombined, Page: withMarketingScope(AnalyticsPage) },
]
