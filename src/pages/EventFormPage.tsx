import { useNavigate, useParams } from 'react-router'
import EventForm from '../components/EventForm'
import PageHeader from '../components/PageHeader'
import './MonthsPage.css'

/** /meses/:id/eventos/novo e /meses/:id/eventos/:eventId. */
function EventFormPage() {
  const { id, eventId } = useParams()
  const monthId = Number(id)
  const navigate = useNavigate()

  return (
    <main className="sched">
      <PageHeader title={eventId ? 'Editar evento' : 'Novo evento'} backTo={`/meses/${monthId}`} />
      <EventForm
        monthId={monthId}
        eventId={eventId ? Number(eventId) : null}
        onSaved={() => navigate(`/meses/${monthId}`, { replace: true })}
      />
    </main>
  )
}

export default EventFormPage
