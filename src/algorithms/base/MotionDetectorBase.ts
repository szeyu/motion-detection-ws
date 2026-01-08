/**
 * Abstract base class for motion detection algorithms
 * Provides cooldown logic, performance tracking, and shared utilities
 */

import {
  Frame,
  DetectionResult,
  AlgorithmConfig,
  AlgorithmParams,
  PerformanceMetrics,
} from '../../types'
import { IMotionDetector } from './IMotionDetector'

export abstract class MotionDetectorBase implements IMotionDetector {
  // ========== Abstract properties (must be implemented by subclasses) ==========
  abstract readonly name: string
  abstract readonly version: string
  abstract readonly description: string
  abstract readonly useCases: string[]

  // ========== Cooldown state ==========
  protected lastMotionTime: number = 0
  protected cooldownPeriod: number = 3000 // 3 seconds default (milliseconds)
  protected enableCooldown: boolean = true
  protected isActive: boolean = false
  protected cooldownStartTime: number = 0

  // ========== Configuration ==========
  protected config: AlgorithmConfig = {}

  // ========== Performance tracking ==========
  protected performanceMetrics: PerformanceMetrics = {
    avgProcessingTime: 0,
    minProcessingTime: Infinity,
    maxProcessingTime: 0,
    framesProcessed: 0,
    memoryUsage: 0,
  }

  // ========== Metadata ==========
  get performance(): PerformanceMetrics {
    return { ...this.performanceMetrics }
  }

  // ========== Configuration methods ==========
  configure(params: AlgorithmParams): void {
    this.config = { ...this.config, ...params }

    // Handle cooldown configuration
    if (params.cooldownPeriod !== undefined) {
      this.cooldownPeriod = params.cooldownPeriod
    }

    if (params.enableCooldown !== undefined) {
      this.enableCooldown = params.enableCooldown
    }

    // Call subclass-specific configuration
    this.onConfigure(params)
  }

  getConfig(): AlgorithmConfig {
    return {
      ...this.config,
      cooldownPeriod: this.cooldownPeriod,
      enableCooldown: this.enableCooldown,
    }
  }

  // ========== Detection methods ==========
  process(frame: Frame): DetectionResult {
    const startTime = performance.now()

    // Call subclass detection logic
    const result = this.detectMotion(frame)

    // Apply cooldown logic to determine trigger status
    const cooldownResult = this.applyCooldown(result.motionDetected, result.timestamp)

    // Track performance
    const processingTime = performance.now() - startTime
    this.updatePerformance(processingTime)

    // Merge results
    return {
      ...result,
      ...cooldownResult,
      processingTime,
      algorithmName: this.name,
    }
  }

  reset(): void {
    this.lastMotionTime = 0
    this.isActive = false
    this.cooldownStartTime = 0

    // Call subclass-specific reset
    this.onReset()
  }

  // ========== Cooldown logic ==========
  protected applyCooldown(
    motionDetected: boolean,
    timestamp: number
  ): {
    triggerActive: boolean
    cooldownActive: boolean
    timeUntilCooldown: number
  } {
    if (!this.enableCooldown) {
      // Cooldown disabled - trigger follows motion directly
      return {
        triggerActive: motionDetected,
        cooldownActive: false,
        timeUntilCooldown: 0,
      }
    }

    const now = timestamp

    if (motionDetected) {
      // Motion detected - activate trigger and reset cooldown
      this.lastMotionTime = now
      this.isActive = true
      this.cooldownStartTime = 0

      return {
        triggerActive: true,
        cooldownActive: false,
        timeUntilCooldown: 0,
      }
    }

    // No motion detected
    if (!this.isActive) {
      // Not active - stay inactive
      return {
        triggerActive: false,
        cooldownActive: false,
        timeUntilCooldown: 0,
      }
    }

    // Was active - check cooldown
    if (this.cooldownStartTime === 0) {
      // Start cooldown period
      this.cooldownStartTime = now
    }

    const timeSinceCooldownStart = now - this.cooldownStartTime
    const timeRemaining = Math.max(0, this.cooldownPeriod - timeSinceCooldownStart)

    if (timeSinceCooldownStart >= this.cooldownPeriod) {
      // Cooldown expired - deactivate trigger
      this.isActive = false
      this.cooldownStartTime = 0

      return {
        triggerActive: false,
        cooldownActive: false,
        timeUntilCooldown: 0,
      }
    }

    // Still in cooldown - keep trigger active
    return {
      triggerActive: true,
      cooldownActive: true,
      timeUntilCooldown: Math.ceil(timeRemaining / 1000), // Convert to seconds
    }
  }

  // ========== Performance tracking ==========
  protected updatePerformance(processingTime: number): void {
    this.performanceMetrics.framesProcessed++
    this.performanceMetrics.minProcessingTime = Math.min(
      this.performanceMetrics.minProcessingTime,
      processingTime
    )
    this.performanceMetrics.maxProcessingTime = Math.max(
      this.performanceMetrics.maxProcessingTime,
      processingTime
    )

    // Update rolling average
    const n = this.performanceMetrics.framesProcessed
    this.performanceMetrics.avgProcessingTime =
      (this.performanceMetrics.avgProcessingTime * (n - 1) + processingTime) / n

    // Update memory usage (sample every 100 frames)
    if (n % 100 === 0) {
      const memUsage = process.memoryUsage()
      this.performanceMetrics.memoryUsage = memUsage.heapUsed / 1024 / 1024 // Convert to MB
    }
  }

  // ========== Abstract methods (must be implemented by subclasses) ==========
  /**
   * Implement the core motion detection logic
   * Should NOT handle cooldown - that's done by the base class
   */
  protected abstract detectMotion(frame: Frame): Omit<
    DetectionResult,
    'triggerActive' | 'cooldownActive' | 'timeUntilCooldown' | 'processingTime' | 'algorithmName'
  >

  /**
   * Get default configuration for this algorithm
   */
  abstract getDefaultConfig(): AlgorithmConfig

  /**
   * Get embedded documentation
   */
  abstract getDocumentation(): ReturnType<IMotionDetector['getDocumentation']>

  /**
   * Get suitable scenarios
   */
  abstract getSuitableScenarios(): ReturnType<IMotionDetector['getSuitableScenarios']>

  // ========== Lifecycle hooks (optional overrides) ==========
  /**
   * Called after configuration update
   * Override to handle algorithm-specific config
   */
  protected onConfigure(_params: AlgorithmParams): void {
    // No-op by default
  }

  /**
   * Called during reset
   * Override to reset algorithm-specific state
   */
  protected onReset(): void {
    // No-op by default
  }

  // ========== Shared utilities ==========
  /**
   * Calculate motion percentage from pixel count
   */
  protected calculateMotionPercentage(motionPixels: number, totalPixels: number): number {
    return (motionPixels / totalPixels) * 100
  }

  /**
   * Normalize confidence score to 0-1 range
   */
  protected normalizeConfidence(rawScore: number, min: number, max: number): number {
    return Math.max(0, Math.min(1, (rawScore - min) / (max - min)))
  }
}
