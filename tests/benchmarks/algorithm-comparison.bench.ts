/**
 * Algorithm Comparison Benchmark Suite
 * Compares performance of all motion detection algorithms
 */

import { describe, bench, beforeAll } from 'vitest'
import { algorithmRegistry, registerAlgorithms } from '../../src/algorithms'
import { Frame } from '../../src/types'
import sharp from 'sharp'

// Test scenarios
interface BenchmarkScenario {
  name: string
  description: string
  frames: Frame[]
}

let scenarios: BenchmarkScenario[] = []

beforeAll(async () => {
  // Register all algorithms
  registerAlgorithms()

  // Create test scenarios
  scenarios = [
    {
      name: 'No Motion',
      description: 'Identical frames (baseline)',
      frames: await createIdenticalFrames(100, 320, 240),
    },
    {
      name: 'Small Motion',
      description: '5% of frame changed',
      frames: await createSmallMotionFrames(100, 320, 240, 0.05),
    },
    {
      name: 'Medium Motion',
      description: '25% of frame changed',
      frames: await createSmallMotionFrames(100, 320, 240, 0.25),
    },
    {
      name: 'Large Motion',
      description: '75% of frame changed',
      frames: await createSmallMotionFrames(100, 320, 240, 0.75),
    },
    {
      name: 'Noisy Frames',
      description: 'Random noise added to each frame',
      frames: await createNoisyFrames(100, 320, 240),
    },
  ]
})

describe('Algorithm Benchmark Comparison', () => {
  const algorithms = ['frame_diff_2', 'temporal_diff', 'adaptive_background']

  algorithms.forEach((algorithmName) => {
    describe(algorithmName, () => {
      scenarios.forEach((scenario) => {
        bench(
          `${scenario.name} (${scenario.description})`,
          () => {
            const detector = algorithmRegistry.create(algorithmName)
            detector.configure({
              sensitivity: 0.15,
              minMotionArea: 100,
            })

            // Process all frames in scenario
            for (const frame of scenario.frames) {
              detector.process(frame)
            }
          },
          {
            iterations: 10,
            time: 1000,
          }
        )
      })
    })
  })
})

describe('Single Frame Processing', () => {
  const algorithms = ['frame_diff_2', 'temporal_diff', 'adaptive_background']
  let testFrame: Frame

  beforeAll(async () => {
    testFrame = await createSingleFrame(640, 480, 128)
  })

  algorithms.forEach((algorithmName) => {
    bench(
      `${algorithmName} - 640x480`,
      () => {
        const detector = algorithmRegistry.create(algorithmName)
        detector.process(testFrame)
      },
      {
        iterations: 1000,
      }
    )
  })
})

describe('High Resolution Processing', () => {
  const algorithms = ['frame_diff_2', 'temporal_diff', 'adaptive_background']
  let hdFrame: Frame

  beforeAll(async () => {
    hdFrame = await createSingleFrame(1280, 720, 128)
  })

  algorithms.forEach((algorithmName) => {
    bench(
      `${algorithmName} - 1280x720 (HD)`,
      () => {
        const detector = algorithmRegistry.create(algorithmName)
        detector.process(hdFrame)
      },
      {
        iterations: 100,
      }
    )
  })
})

describe('Memory Usage', () => {
  const algorithms = ['frame_diff_2', 'temporal_diff', 'adaptive_background']

  algorithms.forEach((algorithmName) => {
    bench(
      `${algorithmName} - Memory footprint`,
      () => {
        const detector = algorithmRegistry.create(algorithmName)

        // Process 100 frames
        for (let i = 0; i < 100; i++) {
          const frame = createSimpleFrame(320, 240, i % 255)
          detector.process(frame)
        }

        // Force garbage collection hint
        if (global.gc) {
          global.gc()
        }
      },
      {
        iterations: 10,
      }
    )
  })
})

// ========== Helper Functions ==========

/**
 * Create identical frames (no motion)
 */
async function createIdenticalFrames(
  count: number,
  width: number,
  height: number
): Promise<Frame[]> {
  const frames: Frame[] = []
  const baseFrame = await createSingleFrame(width, height, 128)

  for (let i = 0; i < count; i++) {
    frames.push({
      ...baseFrame,
      data: new Uint8Array(baseFrame.data),
      timestamp: Date.now() + i * 33,
    })
  }

  return frames
}

/**
 * Create frames with small motion regions
 */
async function createSmallMotionFrames(
  count: number,
  width: number,
  height: number,
  motionPercent: number
): Promise<Frame[]> {
  const frames: Frame[] = []
  const motionPixels = Math.floor(width * height * motionPercent)

  for (let i = 0; i < count; i++) {
    const data = new Uint8Array(width * height)
    data.fill(128)

    // Add motion to a portion of the frame
    const hasMotion = i % 3 === 0 // Motion every 3rd frame
    if (hasMotion) {
      for (let j = 0; j < motionPixels; j++) {
        const idx = Math.floor(Math.random() * data.length)
        data[idx] = 255
      }
    }

    frames.push({
      data,
      width,
      height,
      timestamp: Date.now() + i * 33,
      format: 'grayscale',
    })
  }

  return frames
}

/**
 * Create noisy frames (simulates sensor noise)
 */
async function createNoisyFrames(
  count: number,
  width: number,
  height: number
): Promise<Frame[]> {
  const frames: Frame[] = []

  for (let i = 0; i < count; i++) {
    const data = new Uint8Array(width * height)

    // Base value with random noise
    for (let j = 0; j < data.length; j++) {
      const noise = Math.floor(Math.random() * 20) - 10 // ±10 noise
      data[j] = Math.max(0, Math.min(255, 128 + noise))
    }

    frames.push({
      data,
      width,
      height,
      timestamp: Date.now() + i * 33,
      format: 'grayscale',
    })
  }

  return frames
}

/**
 * Create a single test frame
 */
async function createSingleFrame(width: number, height: number, value: number): Promise<Frame> {
  const data = new Uint8Array(width * height)
  data.fill(value)

  return {
    data,
    width,
    height,
    timestamp: Date.now(),
    format: 'grayscale',
  }
}

/**
 * Create a simple frame (synchronous)
 */
function createSimpleFrame(width: number, height: number, value: number): Frame {
  const data = new Uint8Array(width * height)
  data.fill(value)

  return {
    data,
    width,
    height,
    timestamp: Date.now(),
    format: 'grayscale',
  }
}
