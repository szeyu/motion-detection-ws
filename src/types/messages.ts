/**
 * WebSocket message type definitions
 */

import { DetectionResult, AlgorithmConfig, AlgorithmInfo } from './index'

/**
 * WebSocket message types
 */
export enum MessageType {
  // Client → Server
  FRAME = 'frame',
  CONFIG = 'config',
  SWITCH_ALGORITHM = 'switch_algorithm',
  LIST_ALGORITHMS = 'list_algorithms',
  PING = 'ping',

  // Server → Client
  MOTION_DETECTED = 'motion_detected',
  ALGORITHMS_LIST = 'algorithms_list',
  ALGORITHM_SWITCHED = 'algorithm_switched',
  ERROR = 'error',
  PONG = 'pong',
}

/**
 * Base WebSocket message structure
 */
export interface WebSocketMessage<T = any> {
  type: MessageType
  timestamp: number
  data: T
}

/**
 * Client → Server: Frame data message
 */
export interface FrameMessage {
  frame: string // Base64 encoded image data
  width: number
  height: number
  format: 'jpeg' | 'png'
}

/**
 * Client → Server: Configuration update
 */
export interface ConfigMessage {
  sensitivity?: number
  minMotionArea?: number
  frameRate?: number
  [key: string]: any
}

/**
 * Client → Server: Switch algorithm
 */
export interface SwitchAlgorithmMessage {
  algorithm: string
  config?: AlgorithmConfig
}

/**
 * Server → Client: Motion detection result
 */
export type MotionDetectedMessage = DetectionResult

/**
 * Server → Client: Algorithm list
 */
export interface AlgorithmsListMessage {
  algorithms: AlgorithmInfo[]
}

/**
 * Server → Client: Algorithm switched confirmation
 */
export interface AlgorithmSwitchedMessage {
  algorithm: string
  success: boolean
  message?: string
}

/**
 * Server → Client: Error message
 */
export interface ErrorMessage {
  code: string
  message: string
  details?: any
}

/**
 * Type guards for message validation
 */
export function isFrameMessage(data: any): data is FrameMessage {
  return (
    data &&
    typeof data.frame === 'string' &&
    typeof data.width === 'number' &&
    typeof data.height === 'number' &&
    (data.format === 'jpeg' || data.format === 'png')
  )
}

export function isSwitchAlgorithmMessage(data: any): data is SwitchAlgorithmMessage {
  return data && typeof data.algorithm === 'string'
}
