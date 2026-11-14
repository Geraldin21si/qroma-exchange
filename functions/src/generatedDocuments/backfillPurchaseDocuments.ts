import {
  getApps,
  initializeApp,
} from 'firebase-admin/app'
import {
  getFirestore,
} from 'firebase-admin/firestore'
import {
  logger,
} from 'firebase-functions'
import {
  onRequest,
} from 'firebase-functions/v2/https'
import {
  generatePurchaseDocuments,
} from './generatePurchaseDocuments'

if (getApps().length === 0) {
  initializeApp()
}

const db = getFirestore()

const DELIVERIES_COLLECTION =
  'deliveries'

const GENERATED_DOCUMENTS_COLLECTION =
  'generatedDocuments'

interface BackfillResult {
  deliveryId: string
  purchaseId?: string

  status:
    | 'GENERATED'
    | 'ALREADY_AVAILABLE'
    | 'SKIPPED'
    | 'FAILED'

  message: string
}

async function hasAvailableDocuments(
  purchaseId: string,
) {
  const receiptId =
    `QX-RECEIPT-${purchaseId}`

  const deliveryActId =
    `QX-ACT-${purchaseId}`

  const [
    receiptSnapshot,
    deliveryActSnapshot,
  ] = await Promise.all([
    db
      .collection(
        GENERATED_DOCUMENTS_COLLECTION,
      )
      .doc(receiptId)
      .get(),

    db
      .collection(
        GENERATED_DOCUMENTS_COLLECTION,
      )
      .doc(deliveryActId)
      .get(),
  ])

  const receiptAvailable =
    receiptSnapshot.exists &&
    receiptSnapshot.data()?.status ===
      'AVAILABLE'

  const deliveryActAvailable =
    deliveryActSnapshot.exists &&
    deliveryActSnapshot.data()
      ?.status === 'AVAILABLE'

  return (
    receiptAvailable &&
    deliveryActAvailable
  )
}

/*
 * Función privada y temporal.
 *
 * Se ejecutará manualmente desde Google Cloud Shell
 * y después podrá eliminarse para evitar mantener
 * una función administrativa innecesaria.
 */
export const backfillPurchaseDocuments =
  onRequest(
    {
      region:
        'southamerica-west1',

      memory:
        '512MiB',

      timeoutSeconds:
        540,

      /*
       * No se expone públicamente.
       * Solo una identidad con permisos IAM
       * podrá invocarla.
       */
      invoker: 'private',
    },

    async (
      request,
      response,
    ) => {
      if (
        request.method !== 'POST'
      ) {
        response.status(405).json({
          success: false,

          message:
            'Utiliza una solicitud POST.',
        })

        return
      }

      const startedAt =
        new Date().toISOString()

      logger.info(
        'Inicio de generación retroactiva.',
        {
          startedAt,
        },
      )

      try {
        const deliverySnapshot =
          await db
            .collection(
              DELIVERIES_COLLECTION,
            )
            .where(
              'status',
              '==',
              'COMPLETED',
            )
            .get()

        const results:
          BackfillResult[] = []

        /*
         * Procesamos secuencialmente para evitar
         * consumir demasiada memoria o abrir muchas
         * operaciones simultáneas contra Storage.
         */
        for (
          const deliveryDocument
          of deliverySnapshot.docs
        ) {
          const deliveryId =
            deliveryDocument.id

          const delivery =
            deliveryDocument.data()

          const purchaseId =
            typeof delivery.purchaseId ===
              'string'
              ? delivery.purchaseId.trim()
              : ''

          if (!purchaseId) {
            results.push({
              deliveryId,

              status: 'SKIPPED',

              message:
                'La entrega no contiene purchaseId.',
            })

            continue
          }

          try {
            const alreadyAvailable =
              await hasAvailableDocuments(
                purchaseId,
              )

            if (alreadyAvailable) {
              results.push({
                deliveryId,

                purchaseId,

                status:
                  'ALREADY_AVAILABLE',

                message:
                  'El comprobante y el acta ya están disponibles.',
              })

              continue
            }

            await generatePurchaseDocuments(
              deliveryId,
            )

            const documentsAvailable =
              await hasAvailableDocuments(
                purchaseId,
              )

            if (!documentsAvailable) {
              results.push({
                deliveryId,

                purchaseId,

                status: 'SKIPPED',

                message:
                  'La operación no cumple todas las condiciones para generar documentos.',
              })

              continue
            }

            results.push({
              deliveryId,

              purchaseId,

              status: 'GENERATED',

              message:
                'Comprobante interno y acta generados correctamente.',
            })
          } catch (operationError) {
            const errorMessage =
              operationError instanceof
              Error
                ? operationError.message
                : 'Error desconocido.'

            logger.error(
              `No se pudieron generar los documentos de ${deliveryId}.`,
              operationError,
            )

            results.push({
              deliveryId,

              purchaseId,

              status: 'FAILED',

              message:
                errorMessage,
            })
          }
        }

        const generated =
          results.filter(
            (result) =>
              result.status ===
              'GENERATED',
          ).length

        const alreadyAvailable =
          results.filter(
            (result) =>
              result.status ===
              'ALREADY_AVAILABLE',
          ).length

        const skipped =
          results.filter(
            (result) =>
              result.status ===
              'SKIPPED',
          ).length

        const failed =
          results.filter(
            (result) =>
              result.status ===
              'FAILED',
          ).length

        const completedAt =
          new Date().toISOString()

        logger.info(
          'Generación retroactiva terminada.',
          {
            startedAt,
            completedAt,
            total:
              results.length,
            generated,
            alreadyAvailable,
            skipped,
            failed,
          },
        )

        response.status(200).json({
          success:
            failed === 0,

          startedAt,
          completedAt,

          summary: {
            total:
              results.length,

            generated,

            alreadyAvailable,

            skipped,

            failed,
          },

          results,
        })
      } catch (requestError) {
        logger.error(
          'Falló la generación retroactiva:',
          requestError,
        )

        response.status(500).json({
          success: false,

          message:
            requestError instanceof
            Error
              ? requestError.message
              : 'No se pudo ejecutar la generación retroactiva.',
        })
      }
    },
  )
