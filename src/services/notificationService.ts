import {
  collection,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import {
  db,
  ensureFirebaseSession,
} from '../config/firebase'
import type {
  AppNotification,
  NotificationEventType,
} from '../types/notification'

const NOTIFICATIONS_COLLECTION =
  'notifications'

export type CollaboratorNotificationFilter =
  | 'ALL'
  | 'UNREAD'
  | 'READ'

export interface CollaboratorNotificationSummary {
  total: number
  unread: number
  read: number
}

function normalizeEmail(
  value?: string,
) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
}

function getTimestamp(
  value?: string,
) {
  if (!value) {
    return 0
  }

  const timestamp =
    new Date(value).getTime()

  return Number.isNaN(timestamp)
    ? 0
    : timestamp
}

function notificationBelongsToUser(
  notification: AppNotification,
  userId: string,
) {
  const normalizedUserId =
    normalizeEmail(userId)

  const recipientUserId =
    normalizeEmail(
      notification.recipientUserId,
    )

  const recipientEmail =
    normalizeEmail(
      notification.recipientEmail,
    )

  return (
    recipientUserId ===
      normalizedUserId ||
    recipientEmail ===
      normalizedUserId
  )
}

export async function getCollaboratorNotifications(
  userId: string,
): Promise<AppNotification[]> {
  await ensureFirebaseSession()

  const normalizedUserId =
    normalizeEmail(userId)

  if (!normalizedUserId) {
    throw new Error(
      'No se pueden consultar notificaciones sin un usuario válido.',
    )
  }

  /*
   * Se consulta por tipo de destinatario y se
   * valida el correo o identificador en memoria.
   * Así soportamos registros antiguos que solo
   * tengan recipientEmail.
   */
  const notificationsQuery =
    query(
      collection(
        db,
        NOTIFICATIONS_COLLECTION,
      ),
      where(
        'recipientType',
        '==',
        'COLLABORATOR',
      ),
    )

  const snapshot =
    await getDocs(
      notificationsQuery,
    )

  return snapshot.docs
    .map((documentSnapshot) => {
      return {
        id:
          documentSnapshot.id,

        ...documentSnapshot.data(),
      } as AppNotification
    })
    .filter((notification) =>
      notificationBelongsToUser(
        notification,
        normalizedUserId,
      ),
    )
    .sort(
      (
        firstNotification,
        secondNotification,
      ) =>
        getTimestamp(
          secondNotification.createdAt,
        ) -
        getTimestamp(
          firstNotification.createdAt,
        ),
    )
}

export function filterCollaboratorNotifications(
  notifications:
    AppNotification[],
  filter:
    CollaboratorNotificationFilter,
) {
  if (filter === 'UNREAD') {
    return notifications.filter(
      (notification) =>
        !notification.isRead,
    )
  }

  if (filter === 'READ') {
    return notifications.filter(
      (notification) =>
        notification.isRead,
    )
  }

  return notifications
}

export function getNotificationSummary(
  notifications:
    AppNotification[],
): CollaboratorNotificationSummary {
  const unread =
    notifications.filter(
      (notification) =>
        !notification.isRead,
    ).length

  return {
    total:
      notifications.length,

    unread,

    read:
      notifications.length -
      unread,
  }
}

export async function markNotificationAsRead(
  notificationId: string,
  userId: string,
) {
  await ensureFirebaseSession()

  const notifications =
    await getCollaboratorNotifications(
      userId,
    )

  const notification =
    notifications.find(
      (currentNotification) =>
        currentNotification.id ===
        notificationId,
    )

  if (!notification) {
    throw new Error(
      'La notificación no existe o no pertenece al usuario actual.',
    )
  }

  if (notification.isRead) {
    return notification
  }

  const readAt =
    new Date().toISOString()

  await updateDoc(
    doc(
      db,
      NOTIFICATIONS_COLLECTION,
      notificationId,
    ),
    {
      isRead: true,
      readAt,
    },
  )

  return {
    ...notification,
    isRead: true,
    readAt,
  } as AppNotification
}

export async function markAllNotificationsAsRead(
  userId: string,
) {
  await ensureFirebaseSession()

  const notifications =
    await getCollaboratorNotifications(
      userId,
    )

  const unreadNotifications =
    notifications.filter(
      (notification) =>
        !notification.isRead,
    )

  if (
    unreadNotifications.length === 0
  ) {
    return 0
  }

  const batch =
    writeBatch(db)

  const readAt =
    new Date().toISOString()

  unreadNotifications.forEach(
    (notification) => {
      batch.update(
        doc(
          db,
          NOTIFICATIONS_COLLECTION,
          notification.id,
        ),
        {
          isRead: true,
          readAt,
        },
      )
    },
  )

  await batch.commit()

  return unreadNotifications.length
}

export function getNotificationEventLabel(
  eventType:
    NotificationEventType,
) {
  switch (eventType) {
    case 'AUCTION_AVAILABLE':
      return 'Nueva subasta disponible'

    case 'PURCHASE_CREATED':
      return 'Compra creada'

    case 'BID_OUTBID':
      return 'Oferta superada'

    case 'AUCTION_WON':
      return 'Subasta adjudicada'

    case 'AUCTION_LOST':
      return 'Subasta finalizada'

    case 'PAYMENT_REPORTED':
      return 'Pago informado'

    case 'PAYMENT_VALIDATED':
      return 'Pago validado'

    case 'PAYMENT_OBSERVED':
      return 'Pago observado'

    case 'INVOICE_REQUESTED':
      return 'Factura solicitada'

    case 'INVOICE_AVAILABLE':
      return 'Factura disponible'

    case 'DELIVERY_SCHEDULED':
      return 'Entrega programada'

    case 'DELIVERY_COMPLETED':
      return 'Entrega completada'

    case 'PURCHASE_COMPLETED':
      return 'Compra completada'
  }
}

export function getNotificationDestination(
  notification:
    AppNotification,
) {
  switch (
    notification.relatedEntityType
  ) {
    case 'AUCTION':
      return notification.auctionId
        ? `/colaborador/subastas`
        : '/colaborador/subastas'

    case 'PAYMENT':
    case 'PURCHASE':
    case 'DELIVERY':
      return '/colaborador/compras'

    case 'INVOICE':
      return '/colaborador/documentos'

    default:
      return '/colaborador'
  }
}
