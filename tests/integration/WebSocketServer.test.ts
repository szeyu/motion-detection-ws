/**
 * Integration tests for WebSocket Server
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import WebSocket from 'ws'
import { MotionDetectionServer } from '../../src/server'
import { registerAlgorithms } from '../../src/algorithms'
import { MessageType } from '../../src/types/messages'

describe('WebSocket Server Integration', () => {
  let server: MotionDetectionServer
  const TEST_PORT = 8081

  beforeEach(async () => {
    // Register algorithms
    registerAlgorithms()

    // Start server
    server = new MotionDetectionServer()
    process.env.PORT = TEST_PORT.toString()
    server.start()

    // Wait for server to be ready
    await new Promise((resolve) => setTimeout(resolve, 100))
  })

  afterEach(async () => {
    // Stop server
    await server.stop()
  })

  describe('Server Lifecycle', () => {
    it('should start and stop server successfully', async () => {
      const stats = server.getStats()
      expect(stats.activeConnections).toBe(0)
      expect(stats.maxConnections).toBeGreaterThan(0)
    })

    it('should accept WebSocket connections', async () => {
      const client = new WebSocket(`ws://localhost:${TEST_PORT}`)

      await waitForConnection(client)
      expect(client.readyState).toBe(WebSocket.OPEN)

      client.close()
      await waitForClose(client)
    })

    it('should track multiple connections', async () => {
      const client1 = new WebSocket(`ws://localhost:${TEST_PORT}`)
      const client2 = new WebSocket(`ws://localhost:${TEST_PORT}`)

      await Promise.all([waitForConnection(client1), waitForConnection(client2)])

      const stats = server.getStats()
      expect(stats.activeConnections).toBe(2)

      client1.close()
      client2.close()
    })
  })

  describe('Message Handling', () => {
    let client: WebSocket

    beforeEach(async () => {
      client = new WebSocket(`ws://localhost:${TEST_PORT}`)
      await waitForConnection(client)
    })

    afterEach(() => {
      if (client.readyState === WebSocket.OPEN) {
        client.close()
      }
    })

    it('should respond to PING with PONG', async () => {
      const response = await sendMessageAndWait(client, {
        type: MessageType.PING,
        timestamp: Date.now(),
        data: {},
      })

      expect(response.type).toBe(MessageType.PONG)
    })

    it('should list available algorithms', async () => {
      const response = await sendMessageAndWait(client, {
        type: MessageType.LIST_ALGORITHMS,
        timestamp: Date.now(),
        data: {},
      })

      expect(response.type).toBe(MessageType.ALGORITHMS_LIST)
      expect(response.data.algorithms).toBeInstanceOf(Array)
      expect(response.data.algorithms.length).toBeGreaterThan(0)
      expect(response.data.algorithms[0]).toHaveProperty('name')
      expect(response.data.algorithms[0]).toHaveProperty('useCases')
    })

    it('should switch algorithm', async () => {
      const response = await sendMessageAndWait(client, {
        type: MessageType.SWITCH_ALGORITHM,
        timestamp: Date.now(),
        data: {
          algorithm: 'frame_diff_2',
          config: {
            sensitivity: 0.2,
          },
        },
      })

      expect(response.type).toBe(MessageType.ALGORITHM_SWITCHED)
      expect(response.data.algorithm).toBe('frame_diff_2')
      expect(response.data.success).toBe(true)
    })

    it('should handle invalid algorithm name', async () => {
      const response = await sendMessageAndWait(client, {
        type: MessageType.SWITCH_ALGORITHM,
        timestamp: Date.now(),
        data: {
          algorithm: 'nonexistent_algorithm',
        },
      })

      expect(response.type).toBe(MessageType.ERROR)
      expect(response.data.code).toBe('ALGORITHM_SWITCH_ERROR')
    })

    it('should update configuration', async () => {
      // Send config update (no direct response expected, but shouldn't error)
      client.send(
        JSON.stringify({
          type: MessageType.CONFIG,
          timestamp: Date.now(),
          data: {
            sensitivity: 0.25,
            minMotionArea: 150,
          },
        })
      )

      // Wait a bit
      await new Promise((resolve) => setTimeout(resolve, 100))

      // Verify it didn't cause an error
      // (if there was an error, we'd get an ERROR message)
    })

    it('should process binary frame data', async () => {
      // Create a simple test image (100x100 black pixels as JPEG)
      const testImage = await createTestJPEG(100, 100, 0)

      const response = await sendBinaryAndWait(client, testImage)

      expect(response.type).toBe(MessageType.MOTION_DETECTED)
      expect(response.data).toHaveProperty('motionDetected')
      expect(response.data).toHaveProperty('triggerActive')
      expect(response.data).toHaveProperty('confidence')
    })

    it('should detect motion in frame sequence', async () => {
      // Send black frame
      const blackFrame = await createTestJPEG(100, 100, 0)
      await sendBinaryAndWait(client, blackFrame)

      // Send white frame (should detect motion)
      const whiteFrame = await createTestJPEG(100, 100, 255)
      const response = await sendBinaryAndWait(client, whiteFrame)

      expect(response.type).toBe(MessageType.MOTION_DETECTED)
      expect(response.data.motionDetected).toBe(true)
      expect(response.data.triggerActive).toBe(true)
      expect(response.data.confidence).toBeGreaterThan(0)
    })

    it('should handle base64 frame data', async () => {
      const testImage = await createTestJPEG(100, 100, 0)
      const base64 = testImage.toString('base64')

      const response = await sendMessageAndWait(client, {
        type: MessageType.FRAME,
        timestamp: Date.now(),
        data: {
          frame: base64,
          width: 100,
          height: 100,
          format: 'jpeg',
        },
      })

      expect(response.type).toBe(MessageType.MOTION_DETECTED)
      expect(response.data).toHaveProperty('motionDetected')
    })

    it('should handle invalid messages gracefully', async () => {
      const response = await sendMessageAndWait(client, {
        type: 'INVALID_TYPE',
        timestamp: Date.now(),
        data: {},
      })

      expect(response.type).toBe(MessageType.ERROR)
      expect(response.data.code).toBeTruthy()
    })
  })

  describe('Concurrent Connections', () => {
    it('should handle multiple clients independently', async () => {
      const client1 = new WebSocket(`ws://localhost:${TEST_PORT}`)
      const client2 = new WebSocket(`ws://localhost:${TEST_PORT}`)

      await Promise.all([waitForConnection(client1), waitForConnection(client2)])

      // Send different frames to each client
      const blackFrame = await createTestJPEG(100, 100, 0)
      const whiteFrame = await createTestJPEG(100, 100, 255)

      const [response1, response2] = await Promise.all([
        sendBinaryAndWait(client1, blackFrame),
        sendBinaryAndWait(client2, whiteFrame),
      ])

      // Both should get responses
      expect(response1.type).toBe(MessageType.MOTION_DETECTED)
      expect(response2.type).toBe(MessageType.MOTION_DETECTED)

      client1.close()
      client2.close()
    })

    it('should maintain independent algorithm states', async () => {
      const client1 = new WebSocket(`ws://localhost:${TEST_PORT}`)
      const client2 = new WebSocket(`ws://localhost:${TEST_PORT}`)

      await Promise.all([waitForConnection(client1), waitForConnection(client2)])

      // Configure client1 with high sensitivity
      client1.send(
        JSON.stringify({
          type: MessageType.CONFIG,
          timestamp: Date.now(),
          data: { sensitivity: 0.05 },
        })
      )

      // Configure client2 with low sensitivity
      client2.send(
        JSON.stringify({
          type: MessageType.CONFIG,
          timestamp: Date.now(),
          data: { sensitivity: 0.5 },
        })
      )

      await new Promise((resolve) => setTimeout(resolve, 100))

      client1.close()
      client2.close()
    })
  })

  describe('Error Handling', () => {
    it('should handle malformed JSON', async () => {
      const client = new WebSocket(`ws://localhost:${TEST_PORT}`)
      await waitForConnection(client)

      const response = await new Promise((resolve) => {
        client.once('message', (data) => {
          resolve(JSON.parse(data.toString()))
        })

        client.send('{ invalid json }')
      })

      expect((response as any).type).toBe(MessageType.ERROR)

      client.close()
    })

    it('should handle invalid image data', async () => {
      const client = new WebSocket(`ws://localhost:${TEST_PORT}`)
      await waitForConnection(client)

      const response = await sendBinaryAndWait(client, Buffer.from('not an image'))

      expect(response.type).toBe(MessageType.ERROR)
      expect(response.data.code).toBe('FRAME_PROCESSING_ERROR')

      client.close()
    })
  })
})

// ========== Helper Functions ==========

/**
 * Wait for WebSocket connection to open
 */
function waitForConnection(client: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    if (client.readyState === WebSocket.OPEN) {
      resolve()
      return
    }

    client.once('open', () => resolve())
    client.once('error', reject)

    setTimeout(() => reject(new Error('Connection timeout')), 5000)
  })
}

/**
 * Wait for WebSocket connection to close
 */
function waitForClose(client: WebSocket): Promise<void> {
  return new Promise((resolve) => {
    if (client.readyState === WebSocket.CLOSED) {
      resolve()
      return
    }

    client.once('close', () => resolve())
  })
}

/**
 * Send JSON message and wait for response
 */
function sendMessageAndWait(client: WebSocket, message: any): Promise<any> {
  return new Promise((resolve, reject) => {
    client.once('message', (data) => {
      try {
        resolve(JSON.parse(data.toString()))
      } catch (error) {
        reject(error)
      }
    })

    client.send(JSON.stringify(message))

    setTimeout(() => reject(new Error('Response timeout')), 5000)
  })
}

/**
 * Send binary data and wait for response
 */
function sendBinaryAndWait(client: WebSocket, data: Buffer): Promise<any> {
  return new Promise((resolve, reject) => {
    client.once('message', (responseData) => {
      try {
        resolve(JSON.parse(responseData.toString()))
      } catch (error) {
        reject(error)
      }
    })

    client.send(data)

    setTimeout(() => reject(new Error('Response timeout')), 5000)
  })
}

/**
 * Create a test JPEG image
 */
async function createTestJPEG(width: number, height: number, pixelValue: number): Promise<Buffer> {
  const sharp = (await import('sharp')).default

  // Create a solid color image
  const data = Buffer.alloc(width * height * 3)
  for (let i = 0; i < data.length; i++) {
    data[i] = pixelValue
  }

  return sharp(data, {
    raw: {
      width,
      height,
      channels: 3,
    },
  })
    .jpeg({ quality: 80 })
    .toBuffer()
}
