/**
 * Algorithm-specific type definitions
 */

import { AlgorithmConfig } from './index'

/**
 * Use case types for algorithm selection
 */
export type UseCase =
  | 'trigger-system' // Motion triggers external system (90% idle)
  | 'indoor-surveillance' // Indoor continuous monitoring
  | 'outdoor-surveillance' // Outdoor continuous monitoring
  | 'battery-powered' // Battery-powered device
  | 'object-tracking' // Track moving objects
  | 'zone-detection' // Detect motion in specific zones

/**
 * Parameter documentation
 */
export interface ParameterDoc {
  description: string
  range: [number, number]
  default: number
  unit?: string
  impact: string
}

/**
 * Code example
 */
export interface CodeExample {
  title: string
  description?: string
  code: string
}

/**
 * Benchmark data
 */
export interface BenchmarkData {
  processingTime: string
  cpuUsage: string
  memoryFootprint: string
  powerConsumption?: string
  falsePositiveRate?: string
  falseNegativeRate?: string
}

/**
 * Performance estimate
 */
export interface PerformanceEstimate {
  processingTime: string
  falsePositives: string
  falseNegatives?: string
}

/**
 * Algorithm documentation (embedded in algorithm)
 */
export interface AlgorithmDoc {
  overview: string
  useWhen: string[] // When to use this algorithm
  dontUseWhen: string[] // When NOT to use
  parameters: Record<string, ParameterDoc>
  benchmarks: BenchmarkData
  examples: CodeExample[]
}

/**
 * Example scenario/configuration
 */
export interface Scenario {
  name: string
  environment: 'indoor' | 'outdoor' | 'mixed'
  description: string
  config: AlgorithmConfig
  expectedPerformance: PerformanceEstimate
}

/**
 * Algorithm recommendation
 */
export interface AlgorithmRecommendation {
  algorithm: string
  config: AlgorithmConfig
  reason: string
  alternatives?: string[]
}

/**
 * Quick start guide
 */
export interface QuickStartGuide {
  algorithm: string
  description: string
  config: AlgorithmConfig
  steps: string[]
  exampleCode: string
}
