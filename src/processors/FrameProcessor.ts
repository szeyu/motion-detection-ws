/**
 * Frame Processor - Handles image decoding and preprocessing
 * Uses sharp for high-performance image operations
 */

import sharp from 'sharp'
import { Frame, OptimizationOptions } from '../types'

export class FrameProcessor {
  /**
   * Process image buffer into grayscale Frame
   * @param buffer Image buffer (JPEG, PNG, etc.)
   * @param options Optional optimization settings
   * @returns Grayscale Frame ready for motion detection
   */
  async processFrame(buffer: Buffer, options?: OptimizationOptions): Promise<Frame> {
    const timestamp = Date.now()

    try {
      let pipeline = sharp(buffer)

      // Apply downscaling if specified
      if (options?.downscale && options.downscale < 1) {
        const metadata = await pipeline.metadata()
        const width = metadata.width || 640
        const height = metadata.height || 480

        const newWidth = Math.floor(width * options.downscale)
        const newHeight = Math.floor(height * options.downscale)

        pipeline = pipeline.resize(newWidth, newHeight, {
          fit: 'fill',
          kernel: 'nearest', // Fast, good for motion detection
        })
      }

      // Apply Region of Interest (ROI) if specified
      if (options?.roi) {
        const { x, y, width, height } = options.roi
        pipeline = pipeline.extract({
          left: x,
          top: y,
          width,
          height,
        })
      }

      // Convert to grayscale and get raw pixel data
      const { data, info } = await pipeline
        .grayscale()
        .raw()
        .toBuffer({ resolveWithObject: true })

      return {
        data: new Uint8Array(data),
        width: info.width,
        height: info.height,
        timestamp,
        format: 'grayscale',
      }
    } catch (error) {
      throw new Error(`Failed to process frame: ${error instanceof Error ? error.message : error}`)
    }
  }

  /**
   * Process base64-encoded image
   * @param base64Data Base64 image string (with or without data URI prefix)
   * @param options Optional optimization settings
   * @returns Grayscale Frame
   */
  async processBase64Frame(base64Data: string, options?: OptimizationOptions): Promise<Frame> {
    // Remove data URI prefix if present (e.g., "data:image/jpeg;base64,")
    const base64Clean = base64Data.replace(/^data:image\/[a-z]+;base64,/, '')

    // Convert base64 to buffer
    const buffer = Buffer.from(base64Clean, 'base64')

    return this.processFrame(buffer, options)
  }

  /**
   * Validate image buffer
   * @param buffer Image buffer
   * @returns True if valid image, false otherwise
   */
  async validateImage(buffer: Buffer): Promise<boolean> {
    try {
      const metadata = await sharp(buffer).metadata()
      return !!(metadata.width && metadata.height && metadata.format)
    } catch {
      return false
    }
  }

  /**
   * Get image metadata without full processing
   * @param buffer Image buffer
   * @returns Image metadata
   */
  async getMetadata(buffer: Buffer): Promise<{
    width: number
    height: number
    format: string
    size: number
  }> {
    try {
      const metadata = await sharp(buffer).metadata()
      return {
        width: metadata.width || 0,
        height: metadata.height || 0,
        format: metadata.format || 'unknown',
        size: buffer.length,
      }
    } catch (error) {
      throw new Error(
        `Failed to get image metadata: ${error instanceof Error ? error.message : error}`
      )
    }
  }

  /**
   * Batch process multiple frames (useful for testing)
   * @param buffers Array of image buffers
   * @param options Optional optimization settings
   * @returns Array of Frames
   */
  async processBatch(buffers: Buffer[], options?: OptimizationOptions): Promise<Frame[]> {
    return Promise.all(buffers.map((buffer) => this.processFrame(buffer, options)))
  }

  /**
   * Calculate recommended downscale factor based on resolution
   * Targets 320x240 for optimal performance
   * @param width Original width
   * @param height Original height
   * @returns Recommended downscale factor (0.25 to 1.0)
   */
  calculateRecommendedDownscale(width: number, height: number): number {
    const targetPixels = 320 * 240 // 76,800 pixels
    const currentPixels = width * height

    if (currentPixels <= targetPixels) {
      return 1.0 // No downscaling needed
    }

    // Calculate scale factor to reach target
    const scaleFactor = Math.sqrt(targetPixels / currentPixels)

    // Clamp between 0.25 and 1.0
    return Math.max(0.25, Math.min(1.0, scaleFactor))
  }
}
