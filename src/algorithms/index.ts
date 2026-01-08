/**
 * Algorithm module - Register and export all motion detection algorithms
 */

// Export base infrastructure
export * from './base'

// Import algorithms
import { FrameDiffDetector, TemporalDiffDetector } from './frame-differencing'
import {
  AdaptiveBackgroundDetector,
  RunningGaussianDetector,
  MOG2Detector,
} from './background-subtraction'

// Import registry
import { algorithmRegistry } from './base'

/**
 * Register all available algorithms
 * Call this once at application startup
 */
export function registerAlgorithms(): void {
  // Frame Differencing algorithms
  algorithmRegistry.register('frame_diff_2', FrameDiffDetector)
  algorithmRegistry.register('temporal_diff', TemporalDiffDetector)

  // Background Subtraction algorithms
  algorithmRegistry.register('adaptive_background', AdaptiveBackgroundDetector)
  algorithmRegistry.register('running_gaussian', RunningGaussianDetector)
  algorithmRegistry.register('mog2', MOG2Detector)

  // Future algorithms will be registered here:
  // algorithmRegistry.register('block_based', BlockBasedDetector)
  // algorithmRegistry.register('pir_hybrid', PIRHybridDetector)
  // algorithmRegistry.register('optical_flow', OpticalFlowDetector)
}

// Export specific algorithms for direct use
export { FrameDiffDetector, TemporalDiffDetector } from './frame-differencing'
export {
  AdaptiveBackgroundDetector,
  RunningGaussianDetector,
  MOG2Detector,
} from './background-subtraction'
