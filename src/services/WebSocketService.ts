/**
 * WebSocket Service - Manages individual WebSocket connections
 * Each connection gets its own MotionService instance
 */

import { WebSocket } from 'ws'
import { v4 as uuidv4 } from 'uuid'
import { MotionService } from './MotionService'
import { WebSocketMessage, MessageType, ErrorMessage } from '../types/messages'
import { logger } from '../utils/logger'
import {
  isValidMessage,
  isValidFrameMessage,
  isValidConfigMessage,
  isValidSwitchAlgorithmMessage,
  sanitizeConfig,
} from '../utils/validator'
import { getDefaultAlgorithm, getDefaultAlgorithmConfig } from '../utils/config'

export class WebSocketService {
  private ws: WebSocket
  private motionService: MotionService
  private connectionId: string
  private isAlive: boolean = true
  private messageCount: number = 0

  constructor(ws: WebSocket) {
    this.ws = ws
    this.connectionId = uuidv4()

    // Initialize MotionService with defaults
    this.motionService = new MotionService({
      defaultAlgorithm: getDefaultAlgorithm(),
      defaultConfig: getDefaultAlgorithmConfig(),
    })

    this.setupHandlers()
    logger.info(`New connection established: ${this.connectionId}`)
  }

  /**
   * Setup WebSocket event handlers
   */
  private setupHandlers(): void {
    this.ws.on('message', (data: Buffer) => this.handleMessage(data))
    this.ws.on('close', () => this.handleClose())
    this.ws.on('error', (error: Error) => this.handleError(error))
    this.ws.on('pong', () => this.handlePong())
  }

  /**
   * Handle incoming WebSocket message
   */
  private async handleMessage(data: Buffer): Promise<void> {
    this.messageCount++

    try {
      // Try to parse as JSON first
      let message: WebSocketMessage
      try {
        const jsonData = JSON.parse(data.toString())
        if (!isValidMessage(jsonData)) {
          throw new Error('Invalid message structure')
        }
        message = jsonData
      } catch {
        // If not JSON, treat as binary frame data
        await this.handleBinaryFrame(data)
        return
      }

      // Handle different message types
      switch (message.type) {
        case MessageType.FRAME:
          await this.handleFrameMessage(message.data)
          break

        case MessageType.CONFIG:
          this.handleConfigMessage(message.data)
          break

        case MessageType.SWITCH_ALGORITHM:
          this.handleSwitchAlgorithm(message.data)
          break

        case MessageType.LIST_ALGORITHMS:
          this.handleListAlgorithms()
          break

        case MessageType.PING:
          this.handlePing()
          break

        default:
          this.sendError('UNKNOWN_MESSAGE_TYPE', `Unknown message type: ${message.type}`)
      }
    } catch (error) {
      logger.error(`Error handling message: ${error}`)
      this.sendError(
        'MESSAGE_PROCESSING_ERROR',
        error instanceof Error ? error.message : 'Unknown error'
      )
    }
  }

  /**
   * Handle binary frame data (raw JPEG/PNG)
   */
  private async handleBinaryFrame(data: Buffer): Promise<void> {
    try {
      const result = await this.motionService.processFrame(data)
      this.sendMotionResult(result)
    } catch (error) {
      logger.error(`Error processing binary frame: ${error}`)
      this.sendError(
        'FRAME_PROCESSING_ERROR',
        error instanceof Error ? error.message : 'Failed to process frame'
      )
    }
  }

  /**
   * Handle FRAME message (base64-encoded or structured)
   */
  private async handleFrameMessage(data: any): Promise<void> {
    if (!isValidFrameMessage(data)) {
      this.sendError('INVALID_FRAME_MESSAGE', 'Frame message missing required fields')
      return
    }

    try {
      const result = await this.motionService.processBase64Frame(data.frame)
      this.sendMotionResult(result)
    } catch (error) {
      logger.error(`Error processing frame message: ${error}`)
      this.sendError(
        'FRAME_PROCESSING_ERROR',
        error instanceof Error ? error.message : 'Failed to process frame'
      )
    }
  }

  /**
   * Handle CONFIG message
   */
  private handleConfigMessage(data: any): void {
    if (!isValidConfigMessage(data)) {
      this.sendError('INVALID_CONFIG', 'Invalid configuration format')
      return
    }

    try {
      const sanitized = sanitizeConfig(data)
      this.motionService.configure(sanitized)
      logger.debug(`Configuration updated for ${this.connectionId}`)
    } catch (error) {
      logger.error(`Error updating config: ${error}`)
      this.sendError(
        'CONFIG_UPDATE_ERROR',
        error instanceof Error ? error.message : 'Failed to update configuration'
      )
    }
  }

  /**
   * Handle SWITCH_ALGORITHM message
   */
  private handleSwitchAlgorithm(data: any): void {
    if (!isValidSwitchAlgorithmMessage(data)) {
      this.sendError('INVALID_SWITCH_MESSAGE', 'Algorithm name required')
      return
    }

    try {
      const config = data.config ? sanitizeConfig(data.config) : undefined
      this.motionService.switchAlgorithm(data.algorithm, config)

      this.send({
        type: MessageType.ALGORITHM_SWITCHED,
        timestamp: Date.now(),
        data: {
          algorithm: data.algorithm,
          success: true,
          message: `Switched to algorithm: ${data.algorithm}`,
        },
      })

      logger.info(`${this.connectionId} switched to algorithm: ${data.algorithm}`)
    } catch (error) {
      logger.error(`Error switching algorithm: ${error}`)
      this.sendError(
        'ALGORITHM_SWITCH_ERROR',
        error instanceof Error ? error.message : 'Failed to switch algorithm'
      )
    }
  }

  /**
   * Handle LIST_ALGORITHMS message
   */
  private handleListAlgorithms(): void {
    try {
      const algorithms = this.motionService.getAvailableAlgorithms()

      this.send({
        type: MessageType.ALGORITHMS_LIST,
        timestamp: Date.now(),
        data: {
          algorithms,
        },
      })
    } catch (error) {
      logger.error(`Error listing algorithms: ${error}`)
      this.sendError(
        'LIST_ALGORITHMS_ERROR',
        error instanceof Error ? error.message : 'Failed to list algorithms'
      )
    }
  }

  /**
   * Handle PING message
   */
  private handlePing(): void {
    this.send({
      type: MessageType.PONG,
      timestamp: Date.now(),
      data: {},
    })
  }

  /**
   * Handle pong from ping
   */
  private handlePong(): void {
    this.isAlive = true
  }

  /**
   * Handle connection close
   */
  private handleClose(): void {
    logger.info(`Connection closed: ${this.connectionId}`)
    this.motionService.reset()
  }

  /**
   * Handle WebSocket error
   */
  private handleError(error: Error): void {
    logger.error(`WebSocket error for ${this.connectionId}: ${error.message}`)
  }

  // ========== Sending methods ==========
  /**
   * Send motion detection result
   */
  private sendMotionResult(result: any): void {
    this.send({
      type: MessageType.MOTION_DETECTED,
      timestamp: Date.now(),
      data: result,
    })
  }

  /**
   * Send error message
   */
  private sendError(code: string, message: string): void {
    const errorData: ErrorMessage = {
      code,
      message,
    }

    this.send({
      type: MessageType.ERROR,
      timestamp: Date.now(),
      data: errorData,
    })
  }

  /**
   * Send generic message
   */
  private send(message: WebSocketMessage): void {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message))
    }
  }

  // ========== Public methods ==========
  /**
   * Send ping to check connection
   */
  ping(): void {
    this.isAlive = false
    this.ws.ping()
  }

  /**
   * Check if connection is alive
   */
  checkAlive(): boolean {
    return this.isAlive
  }

  /**
   * Get connection ID
   */
  getConnectionId(): string {
    return this.connectionId
  }

  /**
   * Get connection statistics
   */
  getStats() {
    return {
      connectionId: this.connectionId,
      messageCount: this.messageCount,
      motionServiceStats: this.motionService.getStats(),
    }
  }

  /**
   * Terminate connection
   */
  terminate(): void {
    this.ws.terminate()
  }
}
