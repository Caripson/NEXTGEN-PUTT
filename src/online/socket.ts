import type { Command, Update } from './protocol'

/** Texture uploads and driver calls can block the game thread. Keep the
 * WebSocket and heartbeat on their own event loop, including while practising. */
type Open = { type: 'open'; url: string; hello: Extract<Command, { type: 'hello' }> }
let socket: WebSocket | undefined
let heartbeat: ReturnType<typeof setInterval>
let deadline: ReturnType<typeof setTimeout>
let missed = 0
function stop() {
  clearInterval(heartbeat)
  clearTimeout(deadline)
  socket?.close()
  self.postMessage('disconnected')
  self.close()
}
self.onmessage = ({ data }: MessageEvent<Command | Open | { type: 'dispose' }>) => {
  if (data.type === 'dispose') return stop()
  if (data.type !== 'open') {
    if (socket?.readyState !== WebSocket.OPEN) return stop()
    socket.send(JSON.stringify(data))
    return
  }
  const ws = (socket = new WebSocket(data.url))
  deadline = setTimeout(stop, 12000)
  ws.onopen = () => ws.send(JSON.stringify(data.hello))
  ws.onclose = stop
  ws.onmessage = (event) => {
    let update: Update
    try {
      update = JSON.parse(event.data)
    } catch {
      return stop()
    }
    missed = 0
    if (update.type === 'hello') {
      clearTimeout(deadline)
      heartbeat = setInterval(() => {
        if (ws.readyState !== WebSocket.OPEN || ++missed > 2) return stop()
        ws.send(JSON.stringify({ type: 'ping' }))
      }, 18000)
    }
    if (update.type !== 'pong') self.postMessage(update)
  }
}
