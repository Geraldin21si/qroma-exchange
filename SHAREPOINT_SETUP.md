# Sincronización de Qroma Exchange con SharePoint

La app sigue funcionando sobre Firebase. Cada vez que se crea o modifica un
registro, Cloud Functions lo copia automáticamente al sitio de SharePoint,
junto con sus archivos (facturas, boletas, comprobantes, actas, constancias,
firmas e imágenes).

## Qué se crea en SharePoint

### Biblioteca "Documentos" → carpeta `Qroma Exchange`

| Carpeta                        | Contenido                                        |
| ------------------------------ | ------------------------------------------------ |
| `Facturas/<año>`               | Facturas cargadas por Contabilidad / Serv. Sociales |
| `Boletas/<año>`                | Boletas cargadas                                  |
| `Comprobantes de compra/<año>` | Comprobantes QX generados por el sistema          |
| `Actas de entrega/<año>`       | Actas de entrega firmadas                         |
| `Constancias de pago/<año>`    | Evidencias de pago reportadas                     |
| `Firmas de entrega/<año>`      | Firmas del colaborador y de TI                    |
| `Imagenes de subastas/<año>`   | Fotografías de los activos subastados             |
| `Inventario/Archivos importados/<año>` | Excel de inventario importados            |

Si una factura se sube antes de saber si es factura o boleta, se mueve sola a
la carpeta correcta cuando se registra el tipo.

### Listas (una por tipo de registro)

`QX Inventario TI`, `QX Importaciones de inventario`, `QX Subastas`,
`QX Ofertas`, `QX Compras`, `QX Pagos`, `QX Facturas y boletas`,
`QX Entregas`, `QX Documentos generados`, `QX Auditoria`.

Todas tienen las mismas columnas: Id registro, Estado, Tipo y número de
documento, Colaborador, Correo, Activo, Código de activo, Monto, Moneda,
Id compra, Id subasta, fechas, **Archivos en SharePoint** (enlaces) y
**Datos completos (JSON)** con el registro íntegro.

- Las listas y columnas se crean solas la primera vez.
- Si un registro se elimina en la app, en SharePoint **no se borra**: queda
  con Estado `ELIMINADO_EN_APP` como histórico.
- Los enlaces privados de descarga de Firebase (con token) no se copian.
- En `invoices` y `generatedDocuments` se guarda de vuelta el enlace de
  SharePoint en los campos `sharePointFileName`, `sharePointDocumentId` y
  `sharePointWebUrl`.

## Configuración (una sola vez)

### 1. Permiso de la app de Entra ID sobre el sitio

Se reutiliza la misma app registrada que ya envía correos
(`MICROSOFT_CLIENT_ID`). Un administrador de Microsoft 365 debe:

1. En **Entra ID → Registros de aplicaciones → (la app) → Permisos de API**,
   agregar **Microsoft Graph → Permisos de aplicación → `Sites.Selected`** y
   pulsar **Conceder consentimiento de administrador**.
2. Dar a esa app el rol **manage** solo sobre el sitio de Qroma Exchange
   (así no tiene acceso al resto de SharePoint). Con PnP PowerShell:

   ```powershell
   Connect-PnPOnline -Url "https://<tenant>.sharepoint.com/sites/<sitio>" -Interactive
   Grant-PnPAzureADAppSitePermission `
     -AppId "<MICROSOFT_CLIENT_ID>" `
     -DisplayName "Qroma Exchange" `
     -Permissions Manage `
     -Site "https://<tenant>.sharepoint.com/sites/<sitio>"
   ```

   > `Manage` es necesario para crear las listas. Si TI prefiere `Write`,
   > primero habría que crear las 10 listas a mano con las columnas indicadas.

### 2. Indicar el sitio a Firebase

Crea `functions/.env` (no se sube a GitHub) a partir de `functions/.env.example`:

```
SHAREPOINT_SITE_URL=https://<tenant>.sharepoint.com/sites/<sitio>
SHAREPOINT_ROOT_FOLDER=Qroma Exchange
```

Los secretos `MICROSOFT_TENANT_ID`, `MICROSOFT_CLIENT_ID` y
`MICROSOFT_CLIENT_SECRET` ya existen (son los de correo).

### 3. Desplegar

```bash
firebase deploy --only functions
```

### 4. Copiar lo que ya existe (carga inicial)

La sincronización automática solo actúa sobre cambios nuevos. Para copiar
todo lo registrado antes:

```bash
URL=https://southamerica-west1-qroma-exchange-dev-pe.cloudfunctions.net/backfillSharePoint
curl -X POST -H "Authorization: Bearer $(gcloud auth print-identity-token)" "$URL"
```

Opciones: `?collection=invoices` (solo una colección) y `?onlyFailed=true`
(solo los que fallaron). Se puede repetir sin crear duplicados. Si tarda
demasiado, ejecútala por colección.

## Seguimiento y errores

- Firestore `sharePointSync/<coleccion>__<id>`: estado de cada registro
  (`SYNCED`, `FAILED` con `lastError`, `DELETED_IN_APP`).
- Firestore `sharePointFiles/<hash>`: cada archivo copiado y su ruta en SharePoint.
- Si SharePoint no responde, el evento se reintenta automáticamente hasta 24 h.
  Después, `?onlyFailed=true` recupera lo pendiente.
- Logs: `firebase functions:log`.
