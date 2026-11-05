import {
  collection,
  doc,
  getDocs,
  updateDoc,
} from 'firebase/firestore'
import {
  db,
  ensureFirebaseSession,
} from '../config/firebase'
import type { Purchase } from '../types/purchase'

const PURCHASES_COLLECTION = 'purchases'
const PAYMENT_DEADLINE_HOURS = 48

function calculatePaymentDueAt(
  referenceDate: string,
) {
  const referenceTime =
    new Date(referenceDate).getTime()

  return new Date(
    referenceTime +
      PAYMENT_DEADLINE_HOURS *
        60 *
        60 *
        1000,
  ).toISOString()
}

export async function repairInvalidPaymentDeadlines():
  Promise<number> {
  await ensureFirebaseSession()

  const snapshot = await getDocs(
    collection(db, PURCHASES_COLLECTION),
  )

  let repairedCount = 0

  const repairTasks = snapshot.docs.map(
    async (documentSnapshot) => {
      const purchase =
        documentSnapshot.data() as Purchase

      const createdAtTime =
        new Date(purchase.createdAt).getTime()

      const paymentDueAtTime =
        new Date(
          purchase.paymentDueAt,
        ).getTime()

      const hasInvalidDates =
        Number.isNaN(createdAtTime) ||
        Number.isNaN(paymentDueAtTime)

      const deadlineIsInvalid =
        hasInvalidDates ||
        paymentDueAtTime <= createdAtTime

      if (!deadlineIsInvalid) {
        return
      }

      const repairedPaymentDueAt =
        calculatePaymentDueAt(
          purchase.createdAt,
        )

      await updateDoc(
        doc(
          db,
          PURCHASES_COLLECTION,
          purchase.id,
        ),
        {
          paymentDueAt:
            repairedPaymentDueAt,
          updatedAt:
            new Date().toISOString(),
          deadlineRepairedAt:
            new Date().toISOString(),
          deadlineRepairReason:
            'La fecha límite anterior era inválida o anterior a la creación de la compra.',
        },
      )

      repairedCount += 1
    },
  )

  await Promise.all(repairTasks)

  return repairedCount
}
