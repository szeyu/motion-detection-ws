/**
 * WebSocket Server - Main server implementation
 * Manages multiple WebSocket connections with heartbeat
 */

import { WebSocketServer, WebSocket } from 'ws'
import { Server } from 'http'
import { WebSocketService } from './services'
import { logger } from './utils/logger'
import { getServerConfig } from './utils/config'

export class MotionDetectionServer {
  private wss: WebSocketServer | null = null
  private connections: Map<string, WebSocketService> = new Map()
  private heartbeatInterval: NodeJS.Timeout | null = null
  private config = getServerConfig()

  /**
   * Start the WebSocket server
   * @param server Optional HTTP server to attach to
   * @returns WebSocket server instance
   */
  start(server?: Server): WebSocketServer {
    const options = server ? { server } : { port: this.config.port, host: this.config.host }

    this.wss = new WebSocketServer(options)

    this.wss.on('connection', (ws: WebSocket) => this.handleConnection(ws))
    this.wss.on('error', (error: Error) => this.handleServerError(error))

    // Start heartbeat
    this.startHeartbeat()

    const address = this.wss.address()
    if (typeof address === 'object' && address !== null) {
      logger.info(
        `Motion Detection WebSocket Server started on ${address.address}:${address.port}`
      )
    } else {
      logger.info('Motion Detection WebSocket Server started')
    }

    return this.wss
  }

  /**
   * Handle new WebSocket connection
   */
  private handleConnection(ws: WebSocket): void {
    // Check connection limit
    if (this.connections.size >= this.config.maxConnections) {
      logger.warn('Max connections reached, rejecting new connection')
      ws.close(1008, 'Server at max capacity')
      return
    }

    // Create WebSocketService for this connection
    const service = new WebSocketService(ws)
    const connectionId = service.getConnectionId()
    this.connections.set(connectionId, service)

    logger.info(
      `New connection: ${connectionId} (Total: ${this.connections.size}/${this.config.maxConnections})`
    )

    // Handle connection close
    ws.on('close', () => {
      this.connections.delete(connectionId)
      logger.info(`Connection closed: ${connectionId} (Total: ${this.connections.size})`)
    })
  }

  /**
   * Handle server error
   */
  private handleServerError(error: Error): void {
    logger.error(`WebSocket Server error: ${error.message}`)
  }

  /**
   * Start heartbeat to detect dead connections
   */
  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      this.connections.forEach((service, connectionId) => {
        if (!service.checkAlive()) {
          logger.warn(`Connection ${connectionId} is dead, terminating`)
          service.terminate()
          this.connections.delete(connectionId)
          return
        }

        service.ping()
      })
    }, 30000) // Ping every 30 seconds
  }

  /**
   * Stop heartbeat
   */
  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval)
      this.heartbeatInterval = null
    }
  }

  /**
   * Stop the server
   */
  async stop(): Promise<void> {
    logger.info('Stopping Motion Detection WebSocket Server...')

    // Stop heartbeat
    this.stopHeartbeat()

    // Close all connections
    this.connections.forEach((service) => {
      service.terminate()
    })
    this.connections.clear()

    // Close server
    if (this.wss) {
      return new Promise((resolve, reject) => {
        this.wss!.close((err) => {
          if (err) {
            logger.error(`Error closing server: ${err.message}`)
            reject(err)
          } else {
            logger.info('Server stopped successfully')
            resolve()
          }
        })
      })
    }
  }

  /**
   * Get server statistics
   */
  getStats() {
    const connectionStats = Array.from(this.connections.values()).map((service) =>
      service.getStats()
    )

    return {
      activeConnections: this.connections.size,
      maxConnections: this.config.maxConnections,
      connections: connectionStats,
    }
  }

  /**
   * Get WebSocket server instance
   */
  getServer(): WebSocketServer | null {
    return this.wss
  }
}
