/**
 * Message validation utilities
 */

import { AlgorithmConfig } from '../types'
import {
  WebSocketMessage,
  MessageType,
  FrameMessage,
  ConfigMessage,
  SwitchAlgorithmMessage,
} from '../types/messages'

/**
 * Validate WebSocket message structure
 */
export function isValidMessage(data: any): data is WebSocketMessage {
  return (
    data &&
    typeof data === 'object' &&
    typeof data.type === 'string' &&
    typeof data.timestamp === 'number' &&
    data.data !== undefined
  )
}

/**
 * Validate frame message data
 */
export function isValidFrameMessage(data: any): data is FrameMessage {
  return (
    data &&
    typeof data.frame === 'string' &&
    typeof data.width === 'number' &&
    typeof data.height === 'number' &&
    (data.format === 'jpeg' || data.format === 'png')
  )
}

/**
 * Validate config message data
 */
export function isValidConfigMessage(data: any): data is ConfigMessage {
  if (!data || typeof data !== 'object') {
    return false
  }

  // Check optional fields have correct types if present
  if (data.sensitivity !== undefined && typeof data.sensitivity !== 'number') {
    return false
  }
  if (data.minMotionArea !== undefined && typeof data.minMotionArea !== 'number') {
    return false
  }
  if (data.frameRate !== undefined && typeof data.frameRate !== 'number') {
    return false
  }

  return true
}

/**
 * Validate switch algorithm message data
 */
export function isValidSwitchAlgorithmMessage(data: any): data is SwitchAlgorithmMessage {
  return data && typeof data.algorithm === 'string'
}

/**
 * Validate algorithm configuration
 */
export function validateAlgorithmConfig(config: any): config is AlgorithmConfig {
  if (!config || typeof config !== 'object') {
    return false
  }

  // Validate common parameters if present
  if (config.sensitivity !== undefined) {
    const sensitivity = config.sensitivity
    if (typeof sensitivity !== 'number' || sensitivity < 0 || sensitivity > 1) {
      return false
    }
  }

  if (config.minMotionArea !== undefined) {
    const area = config.minMotionArea
    if (typeof area !== 'number' || area < 0) {
      return false
    }
  }

  if (config.cooldownPeriod !== undefined) {
    const cooldown = config.cooldownPeriod
    if (typeof cooldown !== 'number' || cooldown < 0) {
      return false
    }
  }

  if (config.enableCooldown !== undefined) {
    if (typeof config.enableCooldown !== 'boolean') {
      return false
    }
  }

  return true
}

/**
 * Validate message type
 */
export function isValidMessageType(type: string): type is MessageType {
  return Object.values(MessageType).includes(type as MessageType)
}

/**
 * Sanitize configuration values
 */
export function sanitizeConfig(config: any): AlgorithmConfig {
  const sanitized: AlgorithmConfig = {}

  if (typeof config.sensitivity === 'number') {
    sanitized.sensitivity = Math.max(0, Math.min(1, config.sensitivity))
  }

  if (typeof config.minMotionArea === 'number') {
    sanitized.minMotionArea = Math.max(0, Math.floor(config.minMotionArea))
  }

  if (typeof config.cooldownPeriod === 'number') {
    sanitized.cooldownPeriod = Math.max(0, Math.floor(config.cooldownPeriod))
  }

  if (typeof config.enableCooldown === 'boolean') {
    sanitized.enableCooldown = config.enableCooldown
  }

  // Copy other properties as-is
  for (const key in config) {
    if (!(key in sanitized) && config[key] !== undefined) {
      sanitized[key] = config[key]
    }
  }

  return sanitized
}
