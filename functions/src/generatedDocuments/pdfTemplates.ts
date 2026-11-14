import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89

const NAVY = rgb(
  20 / 255,
  33 / 255,
  61 / 255,
)

const PURPLE = rgb(
  99 / 255,
  52 / 255,
  150 / 255,
)

const GREEN = rgb(
  23 / 255,
  99 / 255,
  66 / 255,
)

const MUTED = rgb(
  102 / 255,
  112 / 255,
  133 / 255,
)

const BORDER = rgb(
  217 / 255,
  221 / 255,
  232 / 255,
)

const LIGHT_BACKGROUND = rgb(
  248 / 255,
  249 / 255,
  251 / 255,
)

const LIGHT_PURPLE = rgb(
  244 / 255,
  238 / 255,
  250 / 255,
)

const LIGHT_GREEN = rgb(
  234 / 255,
  248 / 255,
  240 / 255,
)

export interface PurchaseDocumentData {
  documentNumber: string

  purchaseId: string
  auctionId: string
  assetId: string
  paymentId: string
  invoiceId?: string
  invoiceNumber?: string
  deliveryId: string

  buyerDisplayName: string
  buyerEmail: string
  buyerDocument?: string

  assetName: string
  assetCode?: string
  serialNumber?: string

  amount: number
  currency: 'PEN'

  paymentReportedAt?: string
  paymentValidatedAt?: string
  invoiceIssuedAt?: string

  deliveryLocation?: string
  scheduledAt?: string
  recipientConfirmedAt?: string
  completedAt?: string

  recipientName?: string
  recipientDocument?: string
  recipientSignedByUserId?: string
  recipientSignedByDisplayName?: string
  recipientSignatureUrl?: string

  tiValidatedByUserId?: string
  tiValidatedByDisplayName?: string
  tiValidatedAt?: string
  tiSignatureUrl?: string

  verificationCode: string
  generatedAt: string
  version: number
}

function formatCurrency(
  value: number,
) {
  return new Intl.NumberFormat(
    'es-PE',
    {
      style: 'currency',
      currency: 'PEN',
      minimumFractionDigits: 2,
    },
  ).format(value)
}

function formatDate(
  value?: string,
) {
  if (!value) {
    return 'Sin informacion'
  }

  const date = new Date(value)

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return value
  }

  return date.toLocaleString(
    'es-PE',
    {
      timeZone: 'America/Lima',
      dateStyle: 'medium',
      timeStyle: 'short',
    },
  )
}

function cleanText(
  value?: string,
) {
  return (
    value
      ?.replace(/\r?\n/g, ' ')
      .trim() ||
    'Sin informacion'
  )
}

function wrapText(
  value: string,
  font: PDFFont,
  fontSize: number,
  maximumWidth: number,
) {
  const words =
    cleanText(value).split(/\s+/)

  const lines: string[] = []
  let currentLine = ''

  words.forEach((word) => {
    const candidate =
      currentLine
        ? `${currentLine} ${word}`
        : word

    const candidateWidth =
      font.widthOfTextAtSize(
        candidate,
        fontSize,
      )

    if (
      candidateWidth <=
      maximumWidth
    ) {
      currentLine = candidate
      return
    }

    if (currentLine) {
      lines.push(currentLine)
    }

    currentLine = word
  })

  if (currentLine) {
    lines.push(currentLine)
  }

  return lines.length > 0
    ? lines
    : ['Sin informacion']
}

function drawWrappedText(
  page: PDFPage,
  value: string,
  options: {
    x: number
    y: number
    width: number
    font: PDFFont
    size: number
    lineHeight?: number
    color?: ReturnType<
      typeof rgb
    >
  },
) {
  const lines = wrapText(
    value,
    options.font,
    options.size,
    options.width,
  )

  const lineHeight =
    options.lineHeight ??
    options.size + 3

  lines.forEach(
    (line, index) => {
      page.drawText(line, {
        x: options.x,

        y:
          options.y -
          index * lineHeight,

        size: options.size,

        font: options.font,

        color:
          options.color ??
          NAVY,
      })
    },
  )

  return (
    options.y -
    lines.length * lineHeight
  )
}

function drawHeader(
  page: PDFPage,
  title: string,
  documentNumber: string,
  regularFont: PDFFont,
  boldFont: PDFFont,
) {
  page.drawRectangle({
    x: 0,
    y: 744,
    width: PAGE_WIDTH,
    height: 98,
    color: NAVY,
  })

  page.drawRectangle({
    x: 38,
    y: 772,
    width: 42,
    height: 42,
    color: PURPLE,
  })

  page.drawText('QX', {
    x: 48,
    y: 786,
    size: 15,
    font: boldFont,
    color: rgb(1, 1, 1),
  })

  page.drawText(
    'Qroma Exchange',
    {
      x: 94,
      y: 797,
      size: 18,
      font: boldFont,
      color: rgb(1, 1, 1),
    },
  )

  page.drawText(
    'Portal interno de subastas, compras y entrega de activos',
    {
      x: 94,
      y: 779,
      size: 7.5,
      font: regularFont,
      color: rgb(
        210 / 255,
        216 / 255,
        231 / 255,
      ),
    },
  )

  page.drawRectangle({
    x: 348,
    y: 766,
    width: 207,
    height: 54,
    color: LIGHT_PURPLE,
  })

  drawWrappedText(
    page,
    title,
    {
      x: 360,
      y: 804,
      width: 183,
      font: boldFont,
      size: 8.5,
      lineHeight: 10,
      color: NAVY,
    },
  )

  page.drawText(
    documentNumber,
    {
      x: 360,
      y: 779,
      size: 8,
      font: boldFont,
      color: PURPLE,
    },
  )
}

function drawFooter(
  page: PDFPage,
  verificationCode: string,
  regularFont: PDFFont,
) {
  page.drawLine({
    start: {
      x: 40,
      y: 38,
    },

    end: {
      x: 555,
      y: 38,
    },

    thickness: 0.7,
    color: BORDER,
  })

  page.drawText(
    'Generado automaticamente por Qroma Exchange',
    {
      x: 40,
      y: 23,
      size: 6.5,
      font: regularFont,
      color: MUTED,
    },
  )

  page.drawText(
    `Verificacion: ${verificationCode}`,
    {
      x: 380,
      y: 23,
      size: 6.5,
      font: regularFont,
      color: MUTED,
    },
  )
}

function drawField(
  page: PDFPage,
  label: string,
  value: string,
  options: {
    x: number
    y: number
    width: number
    height?: number
    regularFont: PDFFont
    boldFont: PDFFont
  },
) {
  const height =
    options.height ?? 48

  page.drawRectangle({
    x: options.x,
    y: options.y - height,
    width: options.width,
    height,
    color: LIGHT_BACKGROUND,
    borderColor: BORDER,
    borderWidth: 0.7,
  })

  page.drawText(label, {
    x: options.x + 9,
    y: options.y - 15,
    size: 6.8,
    font: options.regularFont,
    color: MUTED,
  })

  drawWrappedText(
    page,
    value,
    {
      x: options.x + 9,
      y: options.y - 30,
      width:
        options.width - 18,
      font: options.boldFont,
      size: 8.1,
      lineHeight: 10,
      color: NAVY,
    },
  )
}

function drawStatusBanner(
  page: PDFPage,
  leftText: string,
  rightText: string,
  boldFont: PDFFont,
) {
  page.drawRectangle({
    x: 40,
    y: 700,
    width: 515,
    height: 30,
    color: LIGHT_GREEN,
    borderColor: GREEN,
    borderWidth: 0.7,
  })

  page.drawText(leftText, {
    x: 75,
    y: 711,
    size: 8,
    font: boldFont,
    color: GREEN,
  })

  page.drawText(rightText, {
    x: 335,
    y: 711,
    size: 8,
    font: boldFont,
    color: GREEN,
  })
}

function drawTimelineRow(
  page: PDFPage,
  label: string,
  value: string,
  y: number,
  index: number,
  regularFont: PDFFont,
  boldFont: PDFFont,
) {
  page.drawRectangle({
    x: 40,
    y: y - 31,
    width: 515,
    height: 31,

    color:
      index % 2 === 0
        ? LIGHT_BACKGROUND
        : rgb(1, 1, 1),

    borderColor: BORDER,
    borderWidth: 0.4,
  })

  page.drawText(label, {
    x: 51,
    y: y - 20,
    size: 7.4,
    font: boldFont,
    color: NAVY,
  })

  drawWrappedText(
    page,
    value,
    {
      x: 275,
      y: y - 20,
      width: 266,
      font: regularFont,
      size: 7.4,
      lineHeight: 9,
      color: MUTED,
    },
  )
}

export async function createPurchaseReceiptPdf(
  data: PurchaseDocumentData,
): Promise<Uint8Array> {
  const pdfDocument =
    await PDFDocument.create()

  pdfDocument.setTitle(
    `Comprobante ${data.documentNumber}`,
  )

  pdfDocument.setAuthor(
    'Qroma Exchange',
  )

  pdfDocument.setSubject(
    'Comprobante interno de compra y entrega',
  )

  pdfDocument.setCreator(
    'Qroma Exchange',
  )

  pdfDocument.setProducer(
    'Qroma Exchange',
  )

  const regularFont =
    await pdfDocument.embedFont(
      StandardFonts.Helvetica,
    )

  const boldFont =
    await pdfDocument.embedFont(
      StandardFonts.HelveticaBold,
    )

  const page =
    pdfDocument.addPage([
      PAGE_WIDTH,
      PAGE_HEIGHT,
    ])

  drawHeader(
    page,
    'COMPROBANTE INTERNO DE COMPRA Y ENTREGA',
    data.documentNumber,
    regularFont,
    boldFont,
  )

  drawStatusBanner(
    page,
    'PAGO VALIDADO',
    'ENTREGA COMPLETADA',
    boldFont,
  )

  drawField(
    page,
    'Colaborador',
    data.buyerDisplayName,
    {
      x: 40,
      y: 685,
      width: 251,
      regularFont,
      boldFont,
    },
  )

  drawField(
    page,
    'Correo corporativo',
    data.buyerEmail,
    {
      x: 304,
      y: 685,
      width: 251,
      regularFont,
      boldFont,
    },
  )

  drawField(
    page,
    'Compra',
    data.purchaseId,
    {
      x: 40,
      y: 627,
      width: 251,
      regularFont,
      boldFont,
    },
  )

  drawField(
    page,
    'Subasta',
    data.auctionId,
    {
      x: 304,
      y: 627,
      width: 251,
      regularFont,
      boldFont,
    },
  )

  page.drawText(
    'DETALLE DEL ACTIVO',
    {
      x: 40,
      y: 555,
      size: 8.5,
      font: boldFont,
      color: NAVY,
    },
  )

  page.drawRectangle({
    x: 40,
    y: 468,
    width: 515,
    height: 72,
    color: LIGHT_BACKGROUND,
    borderColor: BORDER,
    borderWidth: 0.7,
  })

  drawWrappedText(
    page,
    data.assetName,
    {
      x: 53,
      y: 519,
      width: 320,
      font: boldFont,
      size: 10,
      lineHeight: 12,
      color: NAVY,
    },
  )

  page.drawText(
    `Codigo: ${
      data.assetCode ??
      data.assetId
    }`,
    {
      x: 53,
      y: 483,
      size: 7.3,
      font: regularFont,
      color: MUTED,
    },
  )

  if (data.serialNumber) {
    page.drawText(
      `Serie / IMEI: ${data.serialNumber}`,
      {
        x: 53,
        y: 473,
        size: 6.8,
        font: regularFont,
        color: MUTED,
      },
    )
  }

  page.drawText(
    formatCurrency(data.amount),
    {
      x: 414,
      y: 505,
      size: 14.5,
      font: boldFont,
      color: GREEN,
    },
  )

  page.drawText(
    'IMPORTE TOTAL PAGADO',
    {
      x: 405,
      y: 486,
      size: 6.2,
      font: regularFont,
      color: MUTED,
    },
  )

  page.drawText(
    'TRAZABILIDAD DE LA OPERACION',
    {
      x: 40,
      y: 445,
      size: 8.5,
      font: boldFont,
      color: NAVY,
    },
  )

  const timelineRows = [
    [
      'Pago informado',
      formatDate(
        data.paymentReportedAt,
      ),
    ],
    [
      'Pago validado por TI',
      formatDate(
        data.paymentValidatedAt,
      ),
    ],
    [
      'Documento oficial',
      data.invoiceNumber ??
        'Sin referencia tributaria',
    ],
    [
      'Recepcion confirmada',
      formatDate(
        data.recipientConfirmedAt,
      ),
    ],
    [
      'Entrega completada',
      formatDate(
        data.completedAt,
      ),
    ],
  ]

  let currentY = 430

  timelineRows.forEach(
    ([label, value], index) => {
      drawTimelineRow(
        page,
        label,
        value,
        currentY,
        index,
        regularFont,
        boldFont,
      )

      currentY -= 31
    },
  )

  page.drawText(
    'VALIDACION DE IDENTIDAD',
    {
      x: 40,
      y: 252,
      size: 8.5,
      font: boldFont,
      color: NAVY,
    },
  )

  drawField(
    page,
    'Conformidad del colaborador',
    `${
      data.recipientSignedByDisplayName ??
      data.recipientName ??
      data.buyerDisplayName
    } | ${
      data.recipientSignedByUserId ??
      data.buyerEmail
    }`,
    {
      x: 40,
      y: 238,
      width: 251,
      height: 58,
      regularFont,
      boldFont,
    },
  )

  drawField(
    page,
    'Validacion de TI',
    `${
      data.tiValidatedByDisplayName ??
      data.tiValidatedByUserId ??
      'Usuario TI'
    } | ${formatDate(
      data.tiValidatedAt,
    )}`,
    {
      x: 304,
      y: 238,
      width: 251,
      height: 58,
      regularFont,
      boldFont,
    },
  )

  page.drawRectangle({
    x: 40,
    y: 93,
    width: 515,
    height: 73,
    color: LIGHT_PURPLE,
    borderColor: PURPLE,
    borderWidth: 0.7,
  })

  page.drawText(
    `Generado: ${formatDate(
      data.generatedAt,
    )}`,
    {
      x: 53,
      y: 145,
      size: 7,
      font: regularFont,
      color: NAVY,
    },
  )

  page.drawText(
    `Version del documento: ${data.version}`,
    {
      x: 53,
      y: 128,
      size: 7,
      font: regularFont,
      color: NAVY,
    },
  )

  page.drawText(
    `Codigo de verificacion: ${data.verificationCode}`,
    {
      x: 298,
      y: 145,
      size: 7,
      font: boldFont,
      color: PURPLE,
    },
  )

  page.drawText(
    'Firmado electronicamente por Qroma Exchange',
    {
      x: 298,
      y: 128,
      size: 7,
      font: regularFont,
      color: GREEN,
    },
  )

  page.drawText(
    'Documento interno. No reemplaza una factura o boleta tributaria.',
    {
      x: 53,
      y: 108,
      size: 6.5,
      font: regularFont,
      color: MUTED,
    },
  )

  drawFooter(
    page,
    data.verificationCode,
    regularFont,
  )

  return pdfDocument.save()
}

export async function createDeliveryActPdf(
  data: PurchaseDocumentData,
): Promise<Uint8Array> {
  const pdfDocument =
    await PDFDocument.create()

  pdfDocument.setTitle(
    `Acta ${data.documentNumber}`,
  )

  pdfDocument.setAuthor(
    'Qroma Exchange',
  )

  pdfDocument.setSubject(
    'Acta interna de entrega',
  )

  pdfDocument.setCreator(
    'Qroma Exchange',
  )

  const regularFont =
    await pdfDocument.embedFont(
      StandardFonts.Helvetica,
    )

  const boldFont =
    await pdfDocument.embedFont(
      StandardFonts.HelveticaBold,
    )

  const page =
    pdfDocument.addPage([
      PAGE_WIDTH,
      PAGE_HEIGHT,
    ])

  drawHeader(
    page,
    'ACTA INTERNA DE ENTREGA',
    data.documentNumber,
    regularFont,
    boldFont,
  )

  page.drawRectangle({
    x: 40,
    y: 700,
    width: 515,
    height: 30,
    color: LIGHT_GREEN,
    borderColor: GREEN,
    borderWidth: 0.7,
  })

  page.drawText(
    'ENTREGA COMPLETADA Y VALIDADA',
    {
      x: 188,
      y: 711,
      size: 8.5,
      font: boldFont,
      color: GREEN,
    },
  )

  drawField(
    page,
    'Activo entregado',
    data.assetName,
    {
      x: 40,
      y: 685,
      width: 342,
      height: 58,
      regularFont,
      boldFont,
    },
  )

  drawField(
    page,
    'Codigo',
    data.assetCode ??
      data.assetId,
    {
      x: 395,
      y: 685,
      width: 160,
      height: 58,
      regularFont,
      boldFont,
    },
  )

  drawField(
    page,
    'Lugar de entrega',
    data.deliveryLocation ??
      'Sin informacion',
    {
      x: 40,
      y: 613,
      width: 251,
      regularFont,
      boldFont,
    },
  )

  drawField(
    page,
    'Fecha de entrega',
    formatDate(
      data.completedAt ??
      data.scheduledAt,
    ),
    {
      x: 304,
      y: 613,
      width: 251,
      regularFont,
      boldFont,
    },
  )

  drawField(
    page,
    'Receptor',
    data.recipientName ??
      data.buyerDisplayName,
    {
      x: 40,
      y: 555,
      width: 251,
      regularFont,
      boldFont,
    },
  )

  drawField(
    page,
    'Documento del receptor',
    data.recipientDocument ??
      data.buyerDocument ??
      'Sin informacion',
    {
      x: 304,
      y: 555,
      width: 251,
      regularFont,
      boldFont,
    },
  )

  page.drawText(
    'DECLARACION DE CONFORMIDAD',
    {
      x: 40,
      y: 485,
      size: 8.5,
      font: boldFont,
      color: NAVY,
    },
  )

  page.drawRectangle({
    x: 40,
    y: 400,
    width: 515,
    height: 70,
    color: LIGHT_BACKGROUND,
    borderColor: BORDER,
    borderWidth: 0.7,
  })

  drawWrappedText(
    page,
    'El colaborador confirma la recepcion del activo descrito, asi como la revision de su estado y accesorios. El area de TI confirma la entrega fisica y el cierre de la operacion en Qroma Exchange.',
    {
      x: 53,
      y: 451,
      width: 489,
      font: regularFont,
      size: 8,
      lineHeight: 12,
      color: NAVY,
    },
  )

  page.drawText(
    'CONFIRMACION DEL COLABORADOR',
    {
      x: 40,
      y: 374,
      size: 8.5,
      font: boldFont,
      color: NAVY,
    },
  )

  drawField(
    page,
    'Cuenta autenticada',
    data.recipientSignedByUserId ??
      data.buyerEmail,
    {
      x: 40,
      y: 360,
      width: 251,
      height: 58,
      regularFont,
      boldFont,
    },
  )

  drawField(
    page,
    'Fecha de confirmacion',
    formatDate(
      data.recipientConfirmedAt,
    ),
    {
      x: 304,
      y: 360,
      width: 251,
      height: 58,
      regularFont,
      boldFont,
    },
  )

  page.drawText(
    'VALIDACION FINAL DE TI',
    {
      x: 40,
      y: 275,
      size: 8.5,
      font: boldFont,
      color: NAVY,
    },
  )

  drawField(
    page,
    'Usuario responsable',
    data.tiValidatedByDisplayName ??
      data.tiValidatedByUserId ??
      'Sin informacion',
    {
      x: 40,
      y: 261,
      width: 251,
      height: 58,
      regularFont,
      boldFont,
    },
  )

  drawField(
    page,
    'Fecha de validacion',
    formatDate(
      data.tiValidatedAt,
    ),
    {
      x: 304,
      y: 261,
      width: 251,
      height: 58,
      regularFont,
      boldFont,
    },
  )

  page.drawRectangle({
    x: 40,
    y: 98,
    width: 515,
    height: 78,
    color: LIGHT_PURPLE,
    borderColor: PURPLE,
    borderWidth: 0.7,
  })

  page.drawText(
    `Compra: ${data.purchaseId}`,
    {
      x: 53,
      y: 155,
      size: 6.9,
      font: regularFont,
      color: NAVY,
    },
  )

  page.drawText(
    `Entrega: ${data.deliveryId}`,
    {
      x: 53,
      y: 138,
      size: 6.9,
      font: regularFont,
      color: NAVY,
    },
  )

  page.drawText(
    `Importe: ${formatCurrency(
      data.amount,
    )}`,
    {
      x: 53,
      y: 121,
      size: 7.2,
      font: boldFont,
      color: GREEN,
    },
  )

  page.drawText(
    `Verificacion: ${data.verificationCode}`,
    {
      x: 304,
      y: 155,
      size: 6.9,
      font: boldFont,
      color: PURPLE,
    },
  )

  page.drawText(
    `Generado: ${formatDate(
      data.generatedAt,
    )}`,
    {
      x: 304,
      y: 138,
      size: 6.9,
      font: regularFont,
      color: NAVY,
    },
  )

  page.drawText(
    `Version: ${data.version}`,
    {
      x: 304,
      y: 121,
      size: 6.9,
      font: regularFont,
      color: NAVY,
    },
  )

  drawFooter(
    page,
    data.verificationCode,
    regularFont,
  )

  return pdfDocument.save()
}
