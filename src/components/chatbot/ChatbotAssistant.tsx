import {
  Bot,
  Gavel,
  MessageCircleMore,
  MessageSquareText,
  SendHorizonal,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { useNavigate } from 'react-router-dom'
import {
  getActiveAuctions,
} from '../../services/auctionService'
import { useAuth } from '../../store/AuthContext'
import type { Auction } from '../../types/auction'

interface ChatMessage {
  id: string
  sender: 'user' | 'assistant'
  text: string
}

function getRoleAssistantProfile(role: string) {
  switch (role) {
    case 'IT':
      return {
        title: 'Qroma Assist TI',
        subtitle: 'Inventario y operaciones técnicas',
        suggestions: [
          'Revisar inventario',
          'Publicar subasta',
          'Gestionar entregas',
        ],
      }
    case 'ACCOUNTING':
      return {
        title: 'Qroma Assist Contabilidad',
        subtitle: 'Resultados, pagos y comprobantes',
        suggestions: [
          'Resultados de subastas',
          'Pagos validados',
          'Comprobantes pendientes',
        ],
      }
    case 'SOCIAL_SERVICES':
      return {
        title: 'Qroma Assist Social',
        subtitle: 'Facturas y atención social',
        suggestions: [
          'Facturas solicitadas',
          'Facturas emitidas',
          'Notificaciones',
        ],
      }
    case 'COLLABORATOR':
    default:
      return {
        title: 'Qroma Assist',
        subtitle: 'Guía de ofertas y consultas',
        suggestions: [
          'Quiero ofertar',
          '¿Cómo reviso mis pagos?',
          'Actualizar mi perfil',
        ],
      }
  }
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
  }).format(value)
}

function getAssistantReply(
  input: string,
  userName: string,
  auctions: Auction[],
  role: string,
) {
  const normalized = input.toLowerCase().trim()

  if (!normalized) {
    return 'Escribe una pregunta o pide ayuda para continuar.'
  }

  if (role === 'IT') {
    if (/(inventario|activo|stock|disponible)/.test(normalized)) {
      return `Como usuario de TI, puedes revisar el inventario y validar cuáles activos están disponibles para evaluación. Si necesitas, te puedo guiar a publicar una nueva subasta o revisar entregas pendientes.`
    }

    if (/(subasta|publicar|ofertar|pujar)/.test(normalized)) {
      const primaryAuction = auctions[0]

      if (!primaryAuction) {
        return `Hola ${userName}, por ahora no hay subastas activas. Cuando publiques una, podrás definir precio base, incrementos y el estado del activo.`
      }

      return `Para TI, la recomendación es revisar el activo ${primaryAuction.assetName}, confirmar su disponibilidad y publicar con un precio base claro. El valor mínimo sugerido es ${formatCurrency(primaryAuction.nextMinimumAmount)} y luego puedes ajustar según la valoración técnica.`
    }

    if (/(entrega|programar|logistica)/.test(normalized)) {
      return `Puedes revisar entregas en el módulo de entregas y confirmar fechas, responsables y cierre del proceso. Yo te apoyo a identificar qué activos ya están listos para envío.`
    }

    if (/(hola|ayuda|duda|gracias)/.test(normalized)) {
      return `¡Claro! Soy tu asistente de TI en Qroma Exchange. Puedo ayudarte con inventario, publicación de subastas, validación de activos y seguimiento de entregas.`
    }

    return `Como usuario de TI, puedo ayudarte con inventario, publicación de subastas, gestión de entregas y revisión de activos. Prueba algo como “publicar subasta” o “revisar inventario”.`
  }

  if (role === 'ACCOUNTING') {
    if (/(subasta|resultado|adjudic|ingreso|valor)/.test(normalized)) {
      return `Como área de contabilidad, puedes revisar los resultados de subastas, montos adjudicados y comprobantes asociados. También puedes validar que los pagos y resultados financieros estén alineados con lo reportado por TI.`
    }

    if (/(pago|pagos|valid|comprobante|factura)/.test(normalized)) {
      return `Revisa primero los pagos validados y luego los comprobantes pendientes. Si necesitas, te puedo orientar a revisar el estado financiero de cada operación y confirmar qué requiere seguimiento.`
    }

    if (/(hola|ayuda|duda|gracias)/.test(normalized)) {
      return `¡Claro! Soy tu asistente de contabilidad. Puedo ayudarte a revisar resultados de subastas, pagos validados, comprobantes pendientes y seguimiento financiero.`
    }

    return `Como contabilidad, puedo orientar el flujo de resultados de subastas, pagos y comprobantes. Prueba algo como “pagos validados” o “resultados de subastas”.`
  }

  if (role === 'SOCIAL_SERVICES') {
    if (/(factura|boleta|solicitud|emitida|pendiente)/.test(normalized)) {
      return `Como Servicios Sociales, puedes revisar solicitudes de facturas, facturas emitidas y pendientes de atención. También puedes consultar notificaciones para priorizar cada caso.`
    }

    if (/(notificacion|alerta|mensaje)/.test(normalized)) {
      return `Las notificaciones te ayudan a identificar facturas pendientes, cambios de estado y documentos que requieren atención. Te recomiendo revisarlas antes de cerrar cada solicitud.`
    }

    if (/(hola|ayuda|duda|gracias)/.test(normalized)) {
      return `¡Claro! Soy tu asistente de Servicios Sociales. Puedo ayudarte con facturas solicitadas, facturas emitidas y seguimiento de notificaciones.`
    }

    return `Como Servicios Sociales, puedo ayudarte con facturas, seguimiento documental y notificaciones del área. Prueba algo como “facturas solicitadas” o “consultar notificaciones”.`
  }

  if (/(ofertar|oferta|subasta|pujar|bid)/.test(normalized)) {
    const primaryAuction = auctions[0]

    if (!primaryAuction) {
      return `Hola ${userName}, por ahora no hay subastas activas en Qroma Exchange. Cuando se publique una, te puedo ayudar a elegir la mejor oferta y a preparar tu propuesta.`
    }

    const suggestedBid =
      primaryAuction.nextMinimumAmount * 1.05

    return `He revisado el catálogo y la subasta más cercana es ${primaryAuction.assetName}. La oferta mínima actual es ${formatCurrency(primaryAuction.nextMinimumAmount)} y mi recomendación prudente para entrar con fuerza es ${formatCurrency(suggestedBid)}. Puedes registrar tu oferta desde la pantalla de subastas y confirmar el importe en el modal de compra.`
  }

  if (/(perfil|editar datos|datos personales|mis datos)/.test(normalized)) {
    return `Puedes actualizar tu perfil desde el botón de edición del usuario. Allí puedes cambiar tu teléfono, departamento, cargo y biografía para que el equipo te identifique mejor.`
  }

  if (/(pago|factura|boleta|documento|entrega|notificacion|consulta)/.test(normalized)) {
    return `Para revisar pagos, facturas, entregas y notificaciones puedes entrar a tu portal. Si necesitas ayuda más específica, te puedo orientar por rutas: subastas, compras, documentos y notificaciones.`
  }

  if (/(hola|ayuda|duda|gracias)/.test(normalized)) {
    return `¡Claro! Puedo ayudarte a revisar subastas, preparar una oferta, revisar tus compras o responder dudas del flujo de Qroma Exchange. Puedes pedirme: “quiero ofertar”, “¿cómo reviso mis pagos?” o “quiero actualizar mi perfil”.`
  }

  if (/(compras|mis compras|historial)/.test(normalized)) {
    return `En tu dashboard puedes revisar compras y documentos asociados. Si quieres, puedo guiarte a revisar tus compras pendientes, entregas programadas y facturas disponibles.`
  }

  return `Puedo ayudarte con el flujo de tu área en Qroma Exchange. Prueba algo como “ayúdame a ofertar”, “revisar inventario” o “facturas solicitadas”.`
}

export function ChatbotAssistant() {
  const navigate = useNavigate()
  const { session } = useAuth()
  const [isOpen, setIsOpen] = useState(true)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [auctions, setAuctions] = useState<Auction[]>([])
  const endRef = useRef<HTMLDivElement | null>(null)
  const assistantProfile = getRoleAssistantProfile(session?.role ?? 'COLLABORATOR')

  useEffect(() => {
    if (!session) {
      return
    }

    const roleWelcomeByRole: Record<string, string> = {
      COLLABORATOR: `¡Hola ${session.displayName}! Soy tu asistente de Qroma Exchange. Puedo ayudarte a preparar una oferta, responder dudas y orientarte en tu flujo de colaborador.`,
      IT: `¡Hola ${session.displayName}! Soy tu asistente especializado en TI. Puedo ayudarte con inventario, publicación de subastas y seguimiento de entregas.`,
      ACCOUNTING: `¡Hola ${session.displayName}! Soy tu asistente de contabilidad. Te ayudo a revisar resultados de subastas, pagos y comprobantes.`,
      SOCIAL_SERVICES: `¡Hola ${session.displayName}! Soy tu asistente de Servicios Sociales. Te ayudo con facturas, solicitudes y notificaciones del área.`,
    }

    const welcomeMessage: ChatMessage = {
      id: 'welcome',
      sender: 'assistant',
      text: roleWelcomeByRole[session.role] ?? `¡Hola ${session.displayName}! Soy tu asistente de Qroma Exchange. Puedo ayudarte a preparar una oferta, responder dudas y orientarte en tu flujo.`,
    }

    setMessages([welcomeMessage])
  }, [session])

  useEffect(() => {
    void getActiveAuctions()
      .then((activeAuctions) => {
        setAuctions(activeAuctions.slice(0, 3))
      })
      .catch((error) => {
        console.error('No se pudieron consultar las subastas del asistente:', error)
      })
  }, [])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const suggestions = useMemo(
    () => assistantProfile.suggestions,
    [assistantProfile],
  )

  const handleSubmit = (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    submitPrompt(input)
  }

  const submitPrompt = (prompt: string) => {
    const trimmedInput = prompt.trim()

    if (!trimmedInput || !session) {
      return
    }

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmedInput,
    }

    const assistantReply = getAssistantReply(trimmedInput, session.displayName, auctions, session.role)

    const assistantMessage: ChatMessage = {
      id: `assistant-${Date.now() + 1}`,
      sender: 'assistant',
      text: assistantReply,
    }

    setMessages((currentMessages) => [
      ...currentMessages,
      userMessage,
      assistantMessage,
    ])
    setInput('')
  }

  const handleSuggestionClick = (suggestion: string) => {
    submitPrompt(suggestion)
  }

  if (!session) {
    return null
  }

  return (
    <div className="assistant-widget">
      {!isOpen ? (
        <button
          type="button"
          className="assistant-launcher"
          aria-label="Abrir asistente"
          onClick={() => setIsOpen(true)}
        >
          <MessageCircleMore size={22} />
        </button>
      ) : (
        <section className="assistant-panel" aria-live="polite">
          <header className="assistant-header">
            <div className="assistant-title-wrap">
              <div className="assistant-avatar">
                <Bot size={18} />
              </div>

              <div>
                <strong>{assistantProfile.title}</strong>
                <span>{assistantProfile.subtitle}</span>
              </div>
            </div>

            <button
              type="button"
              className="close-modal-button"
              aria-label="Cerrar chat"
              onClick={() => setIsOpen(false)}
            >
              <X size={17} />
            </button>
          </header>

          <div className="assistant-suggestions">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => handleSuggestionClick(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>

          <div className="assistant-messages">
            {messages.map((message) => (
              <div
                key={message.id}
                className={
                  message.sender === 'user'
                    ? 'assistant-message user'
                    : 'assistant-message assistant'
                }
              >
                <div className="assistant-bubble">
                  {message.text}
                </div>
              </div>
            ))}

            {auctions.length > 0 && (
              <div className="assistant-message assistant">
                <div className="assistant-bubble compact">
                  <div className="assistant-auction-list">
                    <div className="assistant-auction-header">
                      <Gavel size={15} />
                      <span>Subastas sugeridas</span>
                    </div>

                    {auctions.map((auction) => (
                      <button
                        key={auction.id}
                        type="button"
                        className="assistant-auction-button"
                        onClick={() => navigate('/colaborador/subastas')}
                      >
                        <strong>{auction.assetName}</strong>
                        <span>
                          Mínimo: {formatCurrency(auction.nextMinimumAmount)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          <form className="assistant-form" onSubmit={handleSubmit}>
            <label className="assistant-input-wrap">
              <MessageSquareText size={16} />

              <input
                type="text"
                value={input}
                placeholder="Escribe tu consulta…"
                onChange={(event) => setInput(event.target.value)}
              />
            </label>

            <button type="submit" aria-label="Enviar consulta">
              <SendHorizonal size={17} />
            </button>
          </form>

          <div className="assistant-footer">
            <Sparkles size={12} />
            <span>
              {session.roleLabel} • orientación activa
            </span>
            <UserRound size={12} />
          </div>
        </section>
      )}
    </div>
  )
}
