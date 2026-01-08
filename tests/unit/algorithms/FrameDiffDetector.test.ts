/**
 * Unit tests for FrameDiffDetector
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { FrameDiffDetector } from '../../../src/algorithms/frame-differencing'
import { Frame } from '../../../src/types'

describe('FrameDiffDetector', () => {
  let detector: FrameDiffDetector

  beforeEach(() => {
    detector = new FrameDiffDetector()
  })

  describe('Metadata', () => {
    it('should have correct metadata', () => {
      expect(detector.name).toBe('frame_diff_2')
      expect(detector.version).toBe('2.0.0')
      expect(detector.description).toContain('consecutive frames')
      expect(detector.useCases).toContain('trigger-system')
      expect(detector.useCases).toContain('battery-powered')
    })

    it('should have valid performance metrics', () => {
      const perf = detector.performance
      expect(perf.framesProcessed).toBe(0)
      expect(perf.avgProcessingTime).toBe(0)
      expect(perf.minProcessingTime).toBe(Infinity)
      expect(perf.maxProcessingTime).toBe(0)
    })
  })

  describe('Configuration', () => {
    it('should return default configuration', () => {
      const config = detector.getDefaultConfig()
      expect(config.sensitivity).toBe(0.15)
      expect(config.minMotionArea).toBe(100)
      expect(config.cooldownPeriod).toBe(3000)
      expect(config.enableCooldown).toBe(true)
    })

    it('should update configuration', () => {
      detector.configure({
        sensitivity: 0.25,
        minMotionArea: 200,
      })

      const config = detector.getConfig()
      expect(config.sensitivity).toBe(0.25)
      expect(config.minMotionArea).toBe(200)
    })

    it('should clamp sensitivity to 0-1 range', () => {
      detector.configure({ sensitivity: 1.5 })
      expect(detector.getConfig().sensitivity).toBe(1)

      detector.configure({ sensitivity: -0.5 })
      expect(detector.getConfig().sensitivity).toBe(0)
    })

    it('should not allow negative minMotionArea', () => {
      detector.configure({ minMotionArea: -100 })
      expect(detector.getConfig().minMotionArea).toBe(0)
    })
  })

  describe('Motion Detection', () => {
    it('should not detect motion on first frame', () => {
      const frame = createTestFrame(100, 100, 0)
      const result = detector.process(frame)

      expect(result.motionDetected).toBe(false)
      expect(result.triggerActive).toBe(false)
      expect(result.confidence).toBe(0)
      expect(result.motionPixels).toBe(0)
    })

    it('should not detect motion when frames are identical', () => {
      const frame1 = createTestFrame(100, 100, 0)
      const frame2 = createTestFrame(100, 100, 0)

      detector.process(frame1)
      const result = detector.process(frame2)

      expect(result.motionDetected).toBe(false)
      expect(result.motionPixels).toBe(0)
    })

    it('should detect motion when frames differ significantly', () => {
      const frame1 = createTestFrame(100, 100, 0) // All black
      const frame2 = createTestFrame(100, 100, 255) // All white

      detector.process(frame1)
      const result = detector.process(frame2)

      expect(result.motionDetected).toBe(true)
      expect(result.triggerActive).toBe(true)
      expect(result.motionPixels).toBeGreaterThan(0)
      expect(result.confidence).toBeGreaterThan(0)
    })

    it('should detect motion in partial frame changes', () => {
      const width = 100
      const height = 100
      const frame1 = createTestFrame(width, height, 0)
      const frame2 = createTestFrame(width, height, 0)

      // Change 200 pixels in frame2 (exceeds default minMotionArea of 100)
      for (let i = 0; i < 200; i++) {
        frame2.data[i] = 255
      }

      detector.process(frame1)
      const result = detector.process(frame2)

      expect(result.motionDetected).toBe(true)
      expect(result.motionPixels).toBeGreaterThanOrEqual(200)
    })

    it('should not detect motion below minMotionArea threshold', () => {
      detector.configure({ minMotionArea: 500 })

      const width = 100
      const height = 100
      const frame1 = createTestFrame(width, height, 0)
      const frame2 = createTestFrame(width, height, 0)

      // Change only 100 pixels (below threshold of 500)
      for (let i = 0; i < 100; i++) {
        frame2.data[i] = 255
      }

      detector.process(frame1)
      const result = detector.process(frame2)

      expect(result.motionDetected).toBe(false)
      expect(result.motionPixels).toBeLessThan(500)
    })

    it('should respect sensitivity setting', () => {
      detector.configure({ sensitivity: 0.5, minMotionArea: 10 })

      const width = 100
      const height = 100
      const frame1 = createTestFrame(width, height, 100)
      const frame2 = createTestFrame(width, height, 100)

      // Make small changes (less than 50% = 127/255)
      for (let i = 0; i < 50; i++) {
        frame2.data[i] = 120 // Only 20 difference, below 50% threshold
      }

      detector.process(frame1)
      const result = detector.process(frame2)

      expect(result.motionDetected).toBe(false)
    })

    it('should calculate motion percentage correctly', () => {
      const width = 100
      const height = 100
      const totalPixels = width * height
      const frame1 = createTestFrame(width, height, 0)
      const frame2 = createTestFrame(width, height, 255)

      detector.process(frame1)
      const result = detector.process(frame2)

      expect(result.motionPercentage).toBeCloseTo(100, 0)
      expect(result.motionPixels).toBe(totalPixels)
    })
  })

  describe('Cooldown Logic', () => {
    it('should activate trigger when motion detected', () => {
      const frame1 = createTestFrame(100, 100, 0)
      const frame2 = createTestFrame(100, 100, 255)

      detector.process(frame1)
      const result = detector.process(frame2)

      expect(result.motionDetected).toBe(true)
      expect(result.triggerActive).toBe(true)
      expect(result.cooldownActive).toBe(false)
    })

    it('should keep trigger active during cooldown', () => {
      detector.configure({ cooldownPeriod: 5000 })

      const frame1 = createTestFrame(100, 100, 0, 1000)
      const frame2 = createTestFrame(100, 100, 255, 2000) // Motion at 2s
      const frame3 = createTestFrame(100, 100, 0, 3000) // No motion at 3s

      detector.process(frame1)
      detector.process(frame2) // Trigger motion
      const result = detector.process(frame3) // Within cooldown period

      expect(result.motionDetected).toBe(false)
      expect(result.triggerActive).toBe(true) // Still active due to cooldown
      expect(result.cooldownActive).toBe(true)
      expect(result.timeUntilCooldown).toBeGreaterThan(0)
    })

    it('should reset cooldown when new motion detected', () => {
      detector.configure({ cooldownPeriod: 3000 })

      const frame1 = createTestFrame(100, 100, 0, 1000)
      const frame2 = createTestFrame(100, 100, 255, 2000) // Motion
      const frame3 = createTestFrame(100, 100, 0, 4000) // No motion, in cooldown
      const frame4 = createTestFrame(100, 100, 255, 5000) // New motion

      detector.process(frame1)
      detector.process(frame2)
      detector.process(frame3)
      const result = detector.process(frame4)

      expect(result.motionDetected).toBe(true)
      expect(result.triggerActive).toBe(true)
      expect(result.cooldownActive).toBe(false) // Cooldown reset
    })

    it('should deactivate trigger after cooldown expires', () => {
      detector.configure({ cooldownPeriod: 2000 })

      const frame1 = createTestFrame(100, 100, 0, 1000)
      const frame2 = createTestFrame(100, 100, 255, 2000) // Motion at 2s
      const frame3 = createTestFrame(100, 100, 0, 5000) // No motion at 5s (3s after motion)

      detector.process(frame1)
      detector.process(frame2)
      const result = detector.process(frame3)

      expect(result.motionDetected).toBe(false)
      expect(result.triggerActive).toBe(false) // Cooldown expired
      expect(result.cooldownActive).toBe(false)
    })

    it('should allow disabling cooldown', () => {
      detector.configure({ enableCooldown: false })

      const frame1 = createTestFrame(100, 100, 0, 1000)
      const frame2 = createTestFrame(100, 100, 255, 2000) // Motion
      const frame3 = createTestFrame(100, 100, 0, 3000) // No motion immediately after

      detector.process(frame1)
      detector.process(frame2)
      const result = detector.process(frame3)

      expect(result.motionDetected).toBe(false)
      expect(result.triggerActive).toBe(false) // No cooldown, trigger follows motion
      expect(result.cooldownActive).toBe(false)
    })
  })

  describe('Performance Tracking', () => {
    it('should track processing time', () => {
      const frame1 = createTestFrame(100, 100, 0)
      const frame2 = createTestFrame(100, 100, 255)

      detector.process(frame1)
      const result = detector.process(frame2)

      expect(result.processingTime).toBeGreaterThan(0)
      expect(result.algorithmName).toBe('frame_diff_2')
    })

    it('should update performance metrics', () => {
      const frame = createTestFrame(100, 100, 0)

      detector.process(frame)
      detector.process(frame)
      detector.process(frame)

      const perf = detector.performance
      expect(perf.framesProcessed).toBe(3)
      expect(perf.avgProcessingTime).toBeGreaterThan(0)
      expect(perf.minProcessingTime).toBeLessThanOrEqual(perf.maxProcessingTime)
    })
  })

  describe('Reset', () => {
    it('should reset detector state', () => {
      const frame1 = createTestFrame(100, 100, 0)
      const frame2 = createTestFrame(100, 100, 255)

      detector.process(frame1)
      detector.process(frame2)

      detector.reset()

      // After reset, should behave like first frame again
      const result = detector.process(frame1)
      expect(result.motionDetected).toBe(false)
    })
  })

  describe('Documentation', () => {
    it('should return complete documentation', () => {
      const doc = detector.getDocumentation()

      expect(doc.overview).toBeTruthy()
      expect(doc.useWhen).toBeInstanceOf(Array)
      expect(doc.dontUseWhen).toBeInstanceOf(Array)
      expect(doc.parameters).toHaveProperty('sensitivity')
      expect(doc.parameters).toHaveProperty('minMotionArea')
      expect(doc.benchmarks).toHaveProperty('processingTime')
      expect(doc.examples).toBeInstanceOf(Array)
    })

    it('should return suitable scenarios', () => {
      const scenarios = detector.getSuitableScenarios()

      expect(scenarios).toBeInstanceOf(Array)
      expect(scenarios.length).toBeGreaterThan(0)
      expect(scenarios[0]).toHaveProperty('name')
      expect(scenarios[0]).toHaveProperty('config')
      expect(scenarios[0]).toHaveProperty('expectedPerformance')
    })
  })
})

// ========== Helper Functions ==========
/**
 * Create a test frame with specified dimensions and pixel value
 */
function createTestFrame(
  width: number,
  height: number,
  pixelValue: number,
  timestamp = Date.now()
): Frame {
  const data = new Uint8Array(width * height)
  data.fill(pixelValue)

  return {
    data,
    width,
    height,
    timestamp,
    format: 'grayscale',
  }
}
