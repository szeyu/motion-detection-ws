/**
 * Motion Detection WebSocket Server - Entry Point
 */

import { MotionDetectionServer } from './server'
import { registerAlgorithms } from './algorithms'
import { logger } from './utils/logger'
import { getLogLevel } from './utils/config'

// Set log level from environment
logger.setLevel(getLogLevel())

// Register all available algorithms
logger.info('Registering algorithms...')
registerAlgorithms()
logger.info('Algorithms registered successfully')

// Create server instance
const server = new MotionDetectionServer()

// Start server
logger.info('Starting Motion Detection WebSocket Server...')
server.start()

// Graceful shutdown handlers
const shutdown = async (signal: string) => {
  logger.info(`Received ${signal}, shutting down gracefully...`)

  try {
    await server.stop()
    process.exit(0)
  } catch (error) {
    logger.error(`Error during shutdown: ${error}`)
    process.exit(1)
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))

// Handle uncaught errors
process.on('uncaughtException', (error: Error) => {
  logger.error(`Uncaught exception: ${error.message}`)
  logger.error(error.stack || '')
  process.exit(1)
})

process.on('unhandledRejection', (reason: any) => {
  logger.error(`Unhandled rejection: ${reason}`)
  process.exit(1)
})

// Log server stats periodically (every 5 minutes)
setInterval(() => {
  const stats = server.getStats()
  logger.info(`Server stats: ${stats.activeConnections}/${stats.maxConnections} connections`)
}, 5 * 60 * 1000)

export { MotionDetectionServer } from './server'
export * from './algorithms'
export * from './services'
export * from './processors'
export * from './types'
export * from './utils'
