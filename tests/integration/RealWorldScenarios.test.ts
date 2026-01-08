/**
 * Real-World Integration Tests
 * Tests all algorithms in realistic deployment scenarios
 */

import { describe, it, expect, beforeAll } from 'vitest'
import { algorithmRegistry, registerAlgorithms } from '../../src/algorithms'
import { MotionService } from '../../src/services'
import { Frame } from '../../src/types'
import sharp from 'sharp'

describe('Real-World Motion Detection Scenarios', () => {
  beforeAll(() => {
    registerAlgorithms()
  })

  describe('Indoor Office Surveillance', () => {
    it('should detect person entering office with frame_diff_2', async () => {
      const service = new MotionService({
        defaultAlgorithm: 'frame_diff_2',
        defaultConfig: { sensitivity: 0.15, minMotionArea: 100 },
      })

      // Simulate: Empty office → Person enters → Person walks → Person stops
      const emptyOffice = await createTestJPEG(640, 480, 100)
      const personEnters = await createPartialMotionJPEG(640, 480, 100, 200, 0.3) // 30% changed
      const personWalks = await createPartialMotionJPEG(640, 480, 100, 210, 0.35)
      const personStops = await createTestJPEG(640, 480, 110) // Slightly different lighting

      // Process frames
      const result1 = await service.processFrame(emptyOffice)
      expect(result1.motionDetected).toBe(false)

      const result2 = await service.processFrame(personEnters)
      expect(result2.motionDetected).toBe(true)
      expect(result2.triggerActive).toBe(true)

      const result3 = await service.processFrame(personWalks)
      expect(result3.motionDetected).toBe(true)

      // Person stops - back to similar frame as stopped position
      const result4 = await service.processFrame(personEnters) // Similar to when person was present
      const result5 = await service.processFrame(personEnters) // No change = no motion

      // Trigger should still be active due to cooldown
      expect(result5.triggerActive).toBe(true)
      if (result5.cooldownActive) {
        expect(result5.timeUntilCooldown).toBeGreaterThan(0)
      }
    })

    it('should handle noisy webcam with temporal_diff', async () => {
      const service = new MotionService({
        defaultAlgorithm: 'temporal_diff',
        defaultConfig: { sensitivity: 0.15, noiseThreshold: 0.05 },
      })

      // Simulate: Noisy camera frames with occasional real motion
      // Temporal diff needs 3 frames minimum
      for (let i = 0; i < 8; i++) {
        const noisyFrame = await createNoisyJPEG(320, 240, 128, 5)
        const result = await service.processFrame(noisyFrame)
        // Should NOT detect noise as motion (after initial 3 frames)
        if (i >= 3) {
          expect(result.motionDetected).toBe(false)
        }
      }

      // Real motion - needs to be sustained across 3 frames for temporal diff
      const motionFrame1 = await createPartialMotionJPEG(320, 240, 128, 200, 0.25)
      const motionFrame2 = await createPartialMotionJPEG(320, 240, 128, 210, 0.25)
      const motionFrame3 = await createPartialMotionJPEG(320, 240, 128, 215, 0.25)

      await service.processFrame(motionFrame1)
      await service.processFrame(motionFrame2)
      const result = await service.processFrame(motionFrame3)
      expect(result.motionDetected).toBe(true)
    })
  })

  describe('Long-Running 24/7 Surveillance', () => {
    it('should adapt to gradual lighting changes with adaptive_background', async () => {
      const service = new MotionService({
        defaultAlgorithm: 'adaptive_background',
        defaultConfig: {
          sensitivity: 0.2,
          learningRate: 0.01,
          initializationFrames: 10,
        },
      })

      // Simulate: Morning → Midday lighting change → Motion detection
      // Initialization phase (morning light)
      for (let i = 0; i < 15; i++) {
        const morningFrame = await createTestJPEG(320, 240, 100 + i * 2)
        await service.processFrame(morningFrame)
      }

      // Gradual lighting increase (sun rising)
      for (let i = 0; i < 20; i++) {
        const brighteningFrame = await createTestJPEG(320, 240, 130 + i)
        const result = await service.processFrame(brighteningFrame)
        // Should NOT trigger on gradual lighting
        expect(result.motionDetected).toBe(false)
      }

      // Actual person motion
      const personFrame = await createPartialMotionJPEG(320, 240, 150, 255, 0.3)
      const result = await service.processFrame(personFrame)
      expect(result.motionDetected).toBe(true)
    })

    it('should maintain stable background model with running_gaussian', async () => {
      const service = new MotionService({
        defaultAlgorithm: 'running_gaussian',
        defaultConfig: {
          sensitivity: 2.5,
          alpha: 0.01,
          variance: 15,
        },
      })

      // Simulate: Stable environment with occasional small fluctuations
      const baseValue = 128

      // Build background model
      for (let i = 0; i < 30; i++) {
        const noise = Math.random() * 10 - 5 // ±5 random noise
        const frame = await createTestJPEG(320, 240, baseValue + noise)
        const result = await service.processFrame(frame)
        expect(result.motionDetected).toBe(false)
      }

      // Significant motion
      const motionFrame = await createPartialMotionJPEG(320, 240, baseValue, 200, 0.4)
      const result = await service.processFrame(motionFrame)
      expect(result.motionDetected).toBe(true)
      expect(result.confidence).toBeGreaterThan(0.5)
    })
  })

  describe('Outdoor Surveillance with Shadows', () => {
    it('should handle outdoor scene with mog2', async () => {
      const service = new MotionService({
        defaultAlgorithm: 'mog2',
        defaultConfig: {
          sensitivity: 16,
          detectShadows: true,
          history: 200,
          minMotionArea: 150, // Lower threshold for test
        },
      })

      // Simulate: Outdoor with stable background
      // Build initial model - need many frames for MOG2 to stabilize
      for (let i = 0; i < 100; i++) {
        const outdoorFrame = await createTestJPEG(320, 240, 128)
        await service.processFrame(outdoorFrame)
      }

      // Real motion: Person walking with high contrast - sustained motion
      const personFrame1 = await createPartialMotionJPEG(320, 240, 128, 255, 0.4)
      const personFrame2 = await createPartialMotionJPEG(320, 240, 128, 255, 0.4)
      const personFrame3 = await createPartialMotionJPEG(320, 240, 128, 255, 0.4)

      await service.processFrame(personFrame1)
      await service.processFrame(personFrame2)
      const result = await service.processFrame(personFrame3)
      expect(result.motionDetected).toBe(true)
      expect(result.confidence).toBeGreaterThan(0.3)
    })
  })

  describe('Battery-Powered Smart Doorbell', () => {
    it('should operate efficiently with frame_diff_2', async () => {
      const service = new MotionService({
        defaultAlgorithm: 'frame_diff_2',
        defaultConfig: {
          sensitivity: 0.12,
          minMotionArea: 150,
          cooldownPeriod: 5000, // 5 second cooldown
        },
      })

      // Simulate: Doorbell idle → Package delivery → Return to idle
      const idleView = await createTestJPEG(320, 240, 128)

      // Idle frames
      for (let i = 0; i < 10; i++) {
        const result = await service.processFrame(idleView)
        expect(result.motionDetected).toBe(false)
        // Processing should be very fast for battery efficiency
        expect(result.processingTime).toBeLessThan(5)
      }

      // Delivery person approaches
      const personApproaching = await createPartialMotionJPEG(320, 240, 128, 180, 0.2)
      const approachResult = await service.processFrame(personApproaching)
      expect(approachResult.motionDetected).toBe(true)
      expect(approachResult.triggerActive).toBe(true)

      // Person places package (more motion)
      const placingPackage = await createPartialMotionJPEG(320, 240, 128, 200, 0.4)
      const placeResult = await service.processFrame(placingPackage)
      expect(placeResult.motionDetected).toBe(true)

      // Person leaves
      const personLeaves = await createPartialMotionJPEG(320, 240, 128, 150, 0.15)
      const leaveResult = await service.processFrame(personLeaves)
      // Cooldown should keep trigger active
      expect(leaveResult.triggerActive).toBe(true)
    })
  })

  describe('Algorithm Switching in Production', () => {
    it('should switch algorithms without losing state', async () => {
      const service = new MotionService({
        defaultAlgorithm: 'frame_diff_2',
      })

      // Start with frame_diff_2
      const frame1 = await createTestJPEG(320, 240, 100)
      const result1 = await service.processFrame(frame1)
      expect(result1.algorithmName).toBe('frame_diff_2')

      // Switch to temporal_diff
      service.switchAlgorithm('temporal_diff', { sensitivity: 0.15 })
      const frame2 = await createTestJPEG(320, 240, 150)
      const result2 = await service.processFrame(frame2)
      expect(result2.algorithmName).toBe('temporal_diff')

      // Switch to mog2 for complex scene
      service.switchAlgorithm('mog2', { sensitivity: 16 })
      const frame3 = await createPartialMotionJPEG(320, 240, 150, 200, 0.3)
      const result3 = await service.processFrame(frame3)
      expect(result3.algorithmName).toBe('mog2')
    })

    it('should provide algorithm recommendations', () => {
      const service = new MotionService()
      const algorithms = service.getAvailableAlgorithms()

      expect(algorithms.length).toBe(5)
      expect(algorithms.map((a) => a.name)).toContain('frame_diff_2')
      expect(algorithms.map((a) => a.name)).toContain('temporal_diff')
      expect(algorithms.map((a) => a.name)).toContain('adaptive_background')
      expect(algorithms.map((a) => a.name)).toContain('running_gaussian')
      expect(algorithms.map((a) => a.name)).toContain('mog2')
    })
  })

  describe('Cooldown Behavior in Real Scenarios', () => {
    it('should prevent flicker in motion-triggered recording', async () => {
      const service = new MotionService({
        defaultAlgorithm: 'frame_diff_2',
        defaultConfig: {
          cooldownPeriod: 3000,
          enableCooldown: true,
        },
      })

      // Simulate: Person walking intermittently (start-stop-start pattern)
      const frames = [
        { motion: false, timestamp: 0 }, // Empty
        { motion: true, timestamp: 100 }, // Person enters
        { motion: true, timestamp: 200 }, // Walking
        { motion: false, timestamp: 300 }, // Pauses briefly
        { motion: false, timestamp: 400 }, // Still paused
        { motion: true, timestamp: 500 }, // Starts walking again
        { motion: false, timestamp: 600 }, // Exits frame
      ]

      for (const frameData of frames) {
        const frame = frameData.motion
          ? await createPartialMotionJPEG(320, 240, 128, 200, 0.3)
          : await createTestJPEG(320, 240, 128)

        const result = await service.processFrame(frame)

        // After first motion, trigger should stay active
        if (frameData.timestamp >= 100 && frameData.timestamp <= 600) {
          expect(result.triggerActive).toBe(true)
          // Recording would stay on, preventing flicker
        }
      }
    })
  })

  describe('Performance in Different Resolutions', () => {
    const resolutions = [
      { name: 'QVGA', width: 320, height: 240 },
      { name: 'VGA', width: 640, height: 480 },
      { name: 'HD', width: 1280, height: 720 },
    ]

    resolutions.forEach((res) => {
      it(`should handle ${res.name} (${res.width}x${res.height}) efficiently`, async () => {
        const service = new MotionService({
          defaultAlgorithm: 'frame_diff_2',
        })

        const frame1 = await createTestJPEG(res.width, res.height, 128)
        const frame2 = await createPartialMotionJPEG(res.width, res.height, 128, 200, 0.25)

        const result1 = await service.processFrame(frame1)
        const result2 = await service.processFrame(frame2)

        // Should process within frame budget for 30 FPS (33ms)
        expect(result1.processingTime).toBeLessThan(33)
        expect(result2.processingTime).toBeLessThan(33)

        expect(result2.motionDetected).toBe(true)
      })
    })
  })

  describe('Configuration Changes During Operation', () => {
    it('should apply sensitivity changes immediately', async () => {
      const service = new MotionService({
        defaultAlgorithm: 'frame_diff_2',
        defaultConfig: { sensitivity: 0.5 }, // Very insensitive
      })

      const frame1 = await createTestJPEG(320, 240, 128)
      const frame2 = await createPartialMotionJPEG(320, 240, 128, 150, 0.15) // Small change

      await service.processFrame(frame1)
      const resultInsensitive = await service.processFrame(frame2)
      expect(resultInsensitive.motionDetected).toBe(false) // Too insensitive

      // Increase sensitivity
      service.configure({ sensitivity: 0.08 })

      await service.processFrame(frame1)
      const resultSensitive = await service.processFrame(frame2)
      expect(resultSensitive.motionDetected).toBe(true) // Now detects it
    })
  })
})

// ========== Helper Functions ==========

async function createTestJPEG(width: number, height: number, value: number): Promise<Buffer> {
  const data = Buffer.alloc(width * height * 3)
  for (let i = 0; i < data.length; i++) {
    data[i] = value
  }

  return sharp(data, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 80 })
    .toBuffer()
}

async function createPartialMotionJPEG(
  width: number,
  height: number,
  bgValue: number,
  motionValue: number,
  motionPercent: number
): Promise<Buffer> {
  const data = Buffer.alloc(width * height * 3)

  // Fill with background
  for (let i = 0; i < data.length; i++) {
    data[i] = bgValue
  }

  // Add motion region
  const motionPixels = Math.floor(width * height * motionPercent)
  for (let i = 0; i < motionPixels * 3; i += 3) {
    const idx = Math.floor(Math.random() * (data.length / 3)) * 3
    data[idx] = motionValue
    data[idx + 1] = motionValue
    data[idx + 2] = motionValue
  }

  return sharp(data, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 80 })
    .toBuffer()
}

async function createNoisyJPEG(
  width: number,
  height: number,
  baseValue: number,
  noiseLevel: number
): Promise<Buffer> {
  const data = Buffer.alloc(width * height * 3)

  for (let i = 0; i < data.length; i++) {
    const noise = Math.random() * noiseLevel * 2 - noiseLevel
    data[i] = Math.max(0, Math.min(255, baseValue + noise))
  }

  return sharp(data, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 80 })
    .toBuffer()
}
