/**
 * Core type definitions for motion detection system
 */

/**
 * Frame data from video stream (grayscale)
 */
export interface Frame {
  data: Uint8Array // Grayscale pixel data
  width: number
  height: number
  timestamp: number
  format: 'grayscale' | 'rgb'
}

/**
 * Bounding box for motion region
 */
export interface BoundingBox {
  x: number
  y: number
  width: number
  height: number
  score: number // Confidence score for this region (0-1)
}

/**
 * Result from motion detection algorithm
 */
export interface DetectionResult {
  motionDetected: boolean // Raw motion detection result
  triggerActive: boolean // Cooldown-aware trigger status
  cooldownActive: boolean // Currently in cooldown period?
  timeUntilCooldown: number // Seconds remaining in cooldown
  confidence: number // Overall confidence (0-1)
  motionPixels: number // Count of pixels with motion
  motionPercentage: number // Percentage of frame with motion (0-100)
  regions?: BoundingBox[] // Optional bounding boxes
  timestamp: number
  algorithmName: string
  processingTime: number // Milliseconds to process
}

/**
 * Generic algorithm configuration
 */
export interface AlgorithmConfig {
  [key: string]: any // Flexible params for different algorithms
}

/**
 * Algorithm parameter metadata
 */
export interface AlgorithmParams extends AlgorithmConfig {
  cooldownPeriod?: number // Milliseconds
  enableCooldown?: boolean
}

/**
 * Performance metrics for an algorithm
 */
export interface PerformanceMetrics {
  avgProcessingTime: number // Average milliseconds
  minProcessingTime: number
  maxProcessingTime: number
  framesProcessed: number
  memoryUsage: number // MB
}

/**
 * Algorithm information for listing
 */
export interface AlgorithmInfo {
  name: string
  displayName: string
  category: string
  useCases: string[]
  performance: PerformanceMetrics
}

/**
 * Server configuration
 */
export interface ServerConfig {
  port: number
  host: string
  maxConnections: number
  frameTimeout: number
}

/**
 * Region of Interest for frame processing
 */
export interface ROI {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Frame optimization options
 */
export interface OptimizationOptions {
  downscale?: number // Scale factor (0.5 = half size, 0.25 = quarter)
  roi?: ROI // Region of interest
  skipFrames?: number // Process every Nth frame
}
