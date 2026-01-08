/**
 * Motion Service - Core orchestration layer
 * Manages algorithm lifecycle and frame processing pipeline
 */

import { IMotionDetector, algorithmRegistry } from '../algorithms/base'
import { FrameProcessor } from '../processors'
import { DetectionResult, AlgorithmConfig, OptimizationOptions } from '../types'

export interface MotionServiceConfig {
  defaultAlgorithm?: string
  defaultConfig?: AlgorithmConfig
  optimizations?: OptimizationOptions
}

export class MotionService {
  private currentAlgorithm: IMotionDetector
  private frameProcessor: FrameProcessor
  private optimizations?: OptimizationOptions
  private frameCount: number = 0
  private skipFrameCounter: number = 0

  constructor(config?: MotionServiceConfig) {
    this.frameProcessor = new FrameProcessor()

    // Initialize with default algorithm
    const algorithmName = config?.defaultAlgorithm || 'frame_diff_2'
    this.currentAlgorithm = algorithmRegistry.create(algorithmName)

    // Apply default configuration if provided
    if (config?.defaultConfig) {
      this.currentAlgorithm.configure(config.defaultConfig)
    }

    // Store optimization settings
    this.optimizations = config?.optimizations
  }

  /**
   * Process a frame and detect motion
   * @param buffer Image buffer (JPEG, PNG, etc.)
   * @returns Detection result
   */
  async processFrame(buffer: Buffer): Promise<DetectionResult> {
    this.frameCount++

    // Apply frame skipping if configured
    if (this.optimizations?.skipFrames) {
      this.skipFrameCounter++
      if (this.skipFrameCounter < this.optimizations.skipFrames) {
        // Skip this frame - return last result or no motion
        return this.createSkippedFrameResult()
      }
      this.skipFrameCounter = 0
    }

    // Decode image to grayscale Frame
    const frame = await this.frameProcessor.processFrame(buffer, this.optimizations)

    // Run motion detection
    const result = this.currentAlgorithm.process(frame)

    return result
  }

  /**
   * Process base64-encoded frame
   * @param base64Data Base64 image string
   * @returns Detection result
   */
  async processBase64Frame(base64Data: string): Promise<DetectionResult> {
    const frame = await this.frameProcessor.processBase64Frame(base64Data, this.optimizations)
    return this.currentAlgorithm.process(frame)
  }

  /**
   * Switch to a different algorithm
   * @param algorithmName Name of algorithm to switch to
   * @param config Optional configuration for new algorithm
   */
  switchAlgorithm(algorithmName: string, config?: AlgorithmConfig): void {
    // Create new algorithm instance
    const newAlgorithm = algorithmRegistry.create(algorithmName)

    // Apply configuration
    if (config) {
      newAlgorithm.configure(config)
    }

    // Switch to new algorithm
    this.currentAlgorithm = newAlgorithm

    // Reset frame counter
    this.frameCount = 0
    this.skipFrameCounter = 0
  }

  /**
   * Configure current algorithm
   * @param config Configuration parameters
   */
  configure(config: AlgorithmConfig): void {
    this.currentAlgorithm.configure(config)
  }

  /**
   * Update optimization settings
   * @param options New optimization options
   */
  setOptimizations(options: OptimizationOptions): void {
    this.optimizations = options
  }

  /**
   * Get current algorithm information
   */
  getAlgorithmInfo() {
    return {
      name: this.currentAlgorithm.name,
      version: this.currentAlgorithm.version,
      description: this.currentAlgorithm.description,
      useCases: this.currentAlgorithm.useCases,
      performance: this.currentAlgorithm.performance,
      config: this.currentAlgorithm.getConfig(),
    }
  }

  /**
   * Get current algorithm documentation
   */
  getDocumentation() {
    return this.currentAlgorithm.getDocumentation()
  }

  /**
   * Get suitable scenarios for current algorithm
   */
  getSuitableScenarios() {
    return this.currentAlgorithm.getSuitableScenarios()
  }

  /**
   * Get all available algorithms
   */
  getAvailableAlgorithms() {
    return algorithmRegistry.listAll()
  }

  /**
   * Reset algorithm state
   */
  reset(): void {
    this.currentAlgorithm.reset()
    this.frameCount = 0
    this.skipFrameCounter = 0
  }

  /**
   * Get statistics
   */
  getStats() {
    return {
      framesProcessed: this.frameCount,
      currentAlgorithm: this.currentAlgorithm.name,
      performance: this.currentAlgorithm.performance,
      optimizations: this.optimizations,
    }
  }

  /**
   * Validate image buffer before processing
   * @param buffer Image buffer
   * @returns True if valid
   */
  async validateImage(buffer: Buffer): Promise<boolean> {
    return this.frameProcessor.validateImage(buffer)
  }

  /**
   * Get image metadata
   * @param buffer Image buffer
   */
  async getImageMetadata(buffer: Buffer) {
    return this.frameProcessor.getMetadata(buffer)
  }

  // ========== Private helpers ==========
  /**
   * Create a "skipped frame" result (reuses last state)
   */
  private createSkippedFrameResult(): DetectionResult {
    return {
      motionDetected: false,
      triggerActive: false,
      cooldownActive: false,
      timeUntilCooldown: 0,
      confidence: 0,
      motionPixels: 0,
      motionPercentage: 0,
      timestamp: Date.now(),
      algorithmName: this.currentAlgorithm.name,
      processingTime: 0,
    }
  }
}
