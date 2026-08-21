import type { Socket } from 'socket.io-client'
const logger = NcDebug.initLogger()
import { io } from 'socket.io-client'

/**
 * Socket.io based telemetry transport.
 * Used by CE plugin directly and by EE plugin for free/unlicensed users.
 *
 * Events are sent to SocketGateway → Tele → telemetry.nocodb.com
 */
export class SocketTele {
  private socket: Socket | null = null

  async init(token: string, ncSiteUrl: string) {
    try {
      if (this.socket) this.socket.disconnect()

      const url = new URL(ncSiteUrl || '', window.location.href.split(/[?#]/)[0])
      let socketPath = url.pathname
      socketPath += socketPath.endsWith('/') ? 'socket.io' : '/socket.io'

      this.socket = io(url.href, {
        extraHeaders: { 'xc-auth': token },
        path: socketPath,
      })

      this.socket.on('connect_error', () => {
        this.socket?.disconnect()
      })
    } catch {}
  }

  disconnect() {
	logger.debug('>>> Entering disconnect()');
    this.socket?.disconnect()
    this.socket = null
	logger.debug(`disconnect(): this.socket → ${this.socket}`);
  }

  emit(event: string, data: Record<string, any>) {
	logger.debug(`>>> Entering emit(event=${event},data=${data})`);
    if (this.socket) {
      this.socket.emit('event', {
        event,
        ...(data || {}),
      })
    }
	logger.debug(`<<< Exiting emit(event=${event},data=${data})`);
  }

  emitPage(path: string, pid: string | undefined) {
	logger.debug(`>>> Entering emitPage(path=${path},pid=${pid})`);
    if (this.socket) {
      this.socket.emit('page', { path, pid })
    }
	logger.debug(`<<< Exiting emitPage(path=${path},pid=${pid})`);
  }

  get connected() {
	logger.debug('>>> Entering connected()');
	logger.debug('<<< Exiting connected()');
    return !!this.socket
  }
}
