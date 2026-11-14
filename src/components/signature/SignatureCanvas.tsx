import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react'

export interface SignatureCanvasHandle {
  clear: () => void

  isEmpty: () => boolean

  exportBlob: () =>
    Promise<Blob>
}

interface SignatureCanvasProps {
  disabled?: boolean

  onChange?: (
    isEmpty: boolean,
  ) => void
}

interface CanvasPoint {
  x: number
  y: number
}

const CANVAS_WIDTH = 900
const CANVAS_HEIGHT = 300

function getCanvasPoint(
  canvas:
    HTMLCanvasElement,
  event:
    React.PointerEvent<HTMLCanvasElement>,
): CanvasPoint {
  const rectangle =
    canvas.getBoundingClientRect()

  return {
    x:
      (
        event.clientX -
        rectangle.left
      ) *
      (
        canvas.width /
        rectangle.width
      ),

    y:
      (
        event.clientY -
        rectangle.top
      ) *
      (
        canvas.height /
        rectangle.height
      ),
  }
}

function prepareCanvas(
  canvas:
    HTMLCanvasElement,
) {
  const context =
    canvas.getContext('2d')

  if (!context) {
    throw new Error(
      'No se pudo inicializar el área de firma.',
    )
  }

  context.fillStyle = '#ffffff'

  context.fillRect(
    0,
    0,
    canvas.width,
    canvas.height,
  )

  context.lineWidth = 4

  context.lineCap = 'round'

  context.lineJoin = 'round'

  context.strokeStyle = '#17213c'

  return context
}

export const SignatureCanvas =
  forwardRef<
    SignatureCanvasHandle,
    SignatureCanvasProps
  >(function SignatureCanvas(
    {
      disabled = false,
      onChange,
    },
    forwardedReference,
  ) {
    const canvasReference =
      useRef<HTMLCanvasElement | null>(
        null,
      )

    const isDrawingReference =
      useRef(false)

    const isEmptyReference =
      useRef(true)

    useEffect(() => {
      const canvas =
        canvasReference.current

      if (!canvas) {
        return
      }

      prepareCanvas(canvas)
    }, [])

    const clear = () => {
      const canvas =
        canvasReference.current

      if (!canvas) {
        return
      }

      prepareCanvas(canvas)

      isDrawingReference.current =
        false

      isEmptyReference.current =
        true

      onChange?.(true)
    }

    const exportBlob =
      async () => {
        const canvas =
          canvasReference.current

        if (!canvas) {
          throw new Error(
            'El área de firma no está disponible.',
          )
        }

        if (
          isEmptyReference.current
        ) {
          throw new Error(
            'Dibuja tu firma antes de continuar.',
          )
        }

        return new Promise<Blob>(
          (resolve, reject) => {
            canvas.toBlob(
              (blob) => {
                if (!blob) {
                  reject(
                    new Error(
                      'No se pudo generar la imagen de la firma.',
                    ),
                  )

                  return
                }

                resolve(blob)
              },

              'image/png',

              1,
            )
          },
        )
      }

    useImperativeHandle(
      forwardedReference,
      () => ({
        clear,

        isEmpty: () =>
          isEmptyReference.current,

        exportBlob,
      }),
    )

    const handlePointerDown = (
      event:
        React.PointerEvent<HTMLCanvasElement>,
    ) => {
      if (disabled) {
        return
      }

      const canvas =
        canvasReference.current

      if (!canvas) {
        return
      }

      event.preventDefault()

      canvas.setPointerCapture(
        event.pointerId,
      )

      const context =
        canvas.getContext('2d')

      if (!context) {
        return
      }

      const point =
        getCanvasPoint(
          canvas,
          event,
        )

      context.beginPath()

      context.moveTo(
        point.x,
        point.y,
      )

      isDrawingReference.current =
        true
    }

    const handlePointerMove = (
      event:
        React.PointerEvent<HTMLCanvasElement>,
    ) => {
      if (
        disabled ||
        !isDrawingReference.current
      ) {
        return
      }

      const canvas =
        canvasReference.current

      if (!canvas) {
        return
      }

      event.preventDefault()

      const context =
        canvas.getContext('2d')

      if (!context) {
        return
      }

      const point =
        getCanvasPoint(
          canvas,
          event,
        )

      context.lineTo(
        point.x,
        point.y,
      )

      context.stroke()

      isEmptyReference.current =
        false

      onChange?.(false)
    }

    const finishDrawing = (
      event:
        React.PointerEvent<HTMLCanvasElement>,
    ) => {
      if (
        !isDrawingReference.current
      ) {
        return
      }

      const canvas =
        canvasReference.current

      if (
        canvas?.hasPointerCapture(
          event.pointerId,
        )
      ) {
        canvas.releasePointerCapture(
          event.pointerId,
        )
      }

      isDrawingReference.current =
        false
    }

    return (
      <canvas
        ref={canvasReference}
        className={
          disabled
            ? 'signature-canvas disabled'
            : 'signature-canvas'
        }
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        aria-label="Área para dibujar la firma"
        onPointerDown={
          handlePointerDown
        }
        onPointerMove={
          handlePointerMove
        }
        onPointerUp={
          finishDrawing
        }
        onPointerCancel={
          finishDrawing
        }
        onPointerLeave={
          finishDrawing
        }
      />
    )
  })
