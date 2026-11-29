import { authFetch } from './auth'

/** Stays with the originating consultation in this signed-in workspace. */
export interface RepairPhoto {
  file: File | null
  name: string
  draftId: string
  ticketId: string
  status: 'pending' | 'uploading' | 'sent' | 'failed' | 'removed'
  error: string
}

export function preparePhoto(file: File): RepairPhoto {
  return {file, name:file.name, draftId:'', ticketId:'', status:'pending', error:''}
}

export function removePhoto(photo: RepairPhoto) {
  if (photo.status === 'uploading') return
  photo.file = null
  photo.status = 'removed'
  photo.error = ''
}

export async function attachPhoto(photo: RepairPhoto, ticketId: string) {
  if (!photo.file || !ticketId || photo.status === 'uploading' || (photo.ticketId && photo.ticketId !== ticketId)) return
  photo.ticketId = ticketId
  photo.status = 'uploading'
  photo.error = ''
  try {
    const path = '/api/logistics/tickets/' + encodeURIComponent(ticketId) + '/attachments?name=' + encodeURIComponent(photo.file.name)
    const response = await authFetch(path, {method:'POST',body:photo.file,signal:AbortSignal.timeout(30000)})
    if (!response.ok) {
      const error = await response.json().catch(()=>null)
      throw Error(error?.detail?.message || '请检查连接后重试。')
    }
    const ticket = await response.json()
    photo.status = 'sent'
    photo.file = null
    return ticket
  } catch(e) {
    photo.status = 'failed'
    photo.error = e instanceof Error ? e.message : '请检查连接后重试。'
  }
}
