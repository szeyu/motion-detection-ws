/**
 * Configuration loader from environment variables
 */

import { config as loadEnv } from 'dotenv'
import { ServerConfig } from '../types'

// Load .env file
loadEnv()

/**
 * Get server configuration from environment variables
 */
export function getServerConfig(): ServerConfig {
  return {
    port: parseInt(process.env.PORT || '8080', 10),
    host: process.env.HOST || '0.0.0.0',
    maxConnections: parseInt(process.env.MAX_CONNECTIONS || '100', 10),
    frameTimeout: parseInt(process.env.FRAME_TIMEOUT || '5000', 10),
  }
}

/**
 * Get default algorithm configuration from environment
 */
export function getDefaultAlgorithmConfig() {
  return {
    sensitivity: parseFloat(process.env.MOTION_SENSITIVITY || '0.15'),
    minMotionArea: parseInt(process.env.MIN_MOTION_AREA || '100', 10),
    cooldownPeriod: parseInt(process.env.COOLDOWN_PERIOD || '3000', 10),
    enableCooldown: process.env.ENABLE_COOLDOWN !== 'false',
  }
}

/**
 * Get log level from environment
 */
export function getLogLevel(): string {
  return process.env.LOG_LEVEL || 'info'
}

/**
 * Get default algorithm name from environment
 */
export function getDefaultAlgorithm(): string {
  return process.env.DEFAULT_ALGORITHM || 'frame_diff_2'
}

/**
 * Check if running in production mode
 */
export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production'
}
