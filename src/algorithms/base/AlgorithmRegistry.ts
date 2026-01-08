/**
 * Central registry for motion detection algorithms
 * Singleton pattern for easy access throughout the application
 */

import { IMotionDetector } from './IMotionDetector'
import { AlgorithmInfo } from '../../types'

type AlgorithmConstructor = new () => IMotionDetector

export class AlgorithmRegistry {
  private static instance: AlgorithmRegistry
  private algorithms: Map<string, AlgorithmConstructor> = new Map()

  private constructor() {
    // Private constructor for singleton
  }

  /**
   * Get singleton instance
   */
  static getInstance(): AlgorithmRegistry {
    if (!AlgorithmRegistry.instance) {
      AlgorithmRegistry.instance = new AlgorithmRegistry()
    }
    return AlgorithmRegistry.instance
  }

  /**
   * Register a new algorithm
   * @param name Unique algorithm identifier
   * @param algorithmClass Algorithm class constructor
   */
  register(name: string, algorithmClass: AlgorithmConstructor): void {
    if (this.algorithms.has(name)) {
      throw new Error(`Algorithm "${name}" is already registered`)
    }

    // Validate that the class implements IMotionDetector
    const instance = new algorithmClass()
    if (!this.isValidAlgorithm(instance)) {
      throw new Error(`Algorithm "${name}" does not properly implement IMotionDetector interface`)
    }

    this.algorithms.set(name, algorithmClass)
  }

  /**
   * Create a new instance of an algorithm
   * @param name Algorithm name
   * @returns New algorithm instance
   */
  create(name: string): IMotionDetector {
    const AlgorithmClass = this.algorithms.get(name)

    if (!AlgorithmClass) {
      throw new Error(
        `Algorithm "${name}" not found. Available algorithms: ${this.getAvailableNames().join(', ')}`
      )
    }

    return new AlgorithmClass()
  }

  /**
   * Get list of all registered algorithms with metadata
   */
  listAll(): AlgorithmInfo[] {
    const algorithmInfos: AlgorithmInfo[] = []

    for (const [, AlgorithmClass] of this.algorithms.entries()) {
      const instance = new AlgorithmClass()

      algorithmInfos.push({
        name: instance.name,
        displayName: this.formatDisplayName(instance.name),
        category: this.categorizeAlgorithm(instance.name),
        useCases: instance.useCases,
        performance: instance.performance,
      })
    }

    return algorithmInfos
  }

  /**
   * Check if an algorithm exists
   */
  has(name: string): boolean {
    return this.algorithms.has(name)
  }

  /**
   * Get all registered algorithm names
   */
  getAvailableNames(): string[] {
    return Array.from(this.algorithms.keys())
  }

  /**
   * Get algorithm metadata without creating instance
   */
  getMetadata(name: string): AlgorithmInfo | null {
    const AlgorithmClass = this.algorithms.get(name)
    if (!AlgorithmClass) {
      return null
    }

    const instance = new AlgorithmClass()
    return {
      name: instance.name,
      displayName: this.formatDisplayName(instance.name),
      category: this.categorizeAlgorithm(instance.name),
      useCases: instance.useCases,
      performance: instance.performance,
    }
  }

  /**
   * Unregister an algorithm (useful for testing)
   */
  unregister(name: string): boolean {
    return this.algorithms.delete(name)
  }

  /**
   * Clear all registered algorithms (useful for testing)
   */
  clear(): void {
    this.algorithms.clear()
  }

  // ========== Private helpers ==========
  /**
   * Validate that an object implements IMotionDetector interface
   */
  private isValidAlgorithm(obj: any): obj is IMotionDetector {
    return (
      typeof obj.name === 'string' &&
      typeof obj.version === 'string' &&
      typeof obj.description === 'string' &&
      Array.isArray(obj.useCases) &&
      typeof obj.performance === 'object' &&
      typeof obj.configure === 'function' &&
      typeof obj.getConfig === 'function' &&
      typeof obj.getDefaultConfig === 'function' &&
      typeof obj.process === 'function' &&
      typeof obj.reset === 'function' &&
      typeof obj.getDocumentation === 'function' &&
      typeof obj.getSuitableScenarios === 'function'
    )
  }

  /**
   * Convert algorithm name to display name
   * Example: 'frame_diff_2' → 'Frame Diff 2'
   */
  private formatDisplayName(name: string): string {
    return name
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  }

  /**
   * Categorize algorithm based on naming convention
   */
  private categorizeAlgorithm(name: string): string {
    if (name.includes('frame_diff') || name.includes('temporal_diff')) {
      return 'Frame Differencing'
    }
    if (
      name.includes('adaptive') ||
      name.includes('gaussian') ||
      name.includes('mog') ||
      name.includes('background')
    ) {
      return 'Background Subtraction'
    }
    if (name.includes('optical_flow') || name.includes('flow')) {
      return 'Optical Flow'
    }
    if (name.includes('block')) {
      return 'Block-Based'
    }
    if (name.includes('pir') || name.includes('hybrid')) {
      return 'Hybrid'
    }
    return 'Other'
  }
}

/**
 * Export singleton instance for convenience
 */
export const algorithmRegistry = AlgorithmRegistry.getInstance()
