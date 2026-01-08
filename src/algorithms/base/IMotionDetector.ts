/**
 * Interface that all motion detection algorithms must implement
 * Establishes pluggable architecture
 */

import {
  Frame,
  DetectionResult,
  AlgorithmConfig,
  AlgorithmParams,
  PerformanceMetrics,
} from '../../types'
import { AlgorithmDoc, Scenario } from '../../types/algorithms'

export interface IMotionDetector {
  // ========== Metadata (readonly) ==========
  /**
   * Unique algorithm identifier (e.g., 'frame_diff_2')
   */
  readonly name: string

  /**
   * Algorithm version
   */
  readonly version: string

  /**
   * Human-readable description
   */
  readonly description: string

  /**
   * Use cases this algorithm is suitable for
   */
  readonly useCases: string[]

  /**
   * Current performance metrics
   */
  readonly performance: PerformanceMetrics

  // ========== Configuration ==========
  /**
   * Update algorithm configuration
   * @param params Configuration parameters
   */
  configure(params: AlgorithmParams): void

  /**
   * Get current configuration
   */
  getConfig(): AlgorithmConfig

  /**
   * Get default configuration
   */
  getDefaultConfig(): AlgorithmConfig

  // ========== Detection ==========
  /**
   * Process a frame and detect motion
   * @param frame Grayscale frame data
   * @returns Detection result with cooldown-aware trigger status
   */
  process(frame: Frame): DetectionResult

  /**
   * Reset algorithm state (clear previous frames, cooldown, etc.)
   */
  reset(): void

  // ========== Documentation (self-documenting) ==========
  /**
   * Get embedded algorithm documentation
   * Includes overview, parameters, benchmarks, examples
   */
  getDocumentation(): AlgorithmDoc

  /**
   * Get example scenarios/configurations
   * @returns Array of scenarios with configs and expected performance
   */
  getSuitableScenarios(): Scenario[]
}
