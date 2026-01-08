# Implementation Guide

## Table of Contents
1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Technology Stack](#technology-stack)
4. [Project Structure](#project-structure)
5. [Core Components](#core-components)
6. [Data Flow](#data-flow)
7. [WebSocket Protocol](#websocket-protocol)
8. [Motion Detection Algorithm](#motion-detection-algorithm)
9. [Setup and Configuration](#setup-and-configuration)
10. [API Reference](#api-reference)
11. [Performance Considerations](#performance-considerations)
12. [Security](#security)
13. [Testing Strategy](#testing-strategy)
14. [Deployment](#deployment)

## Overview

This project implements a real-time motion detection system using WebSocket technology with **multiple pluggable motion detection algorithms**. The server receives video frames from clients, processes them using the selected algorithm, and sends detection results back in real-time.

### Key Features
- 🎯 **Multiple Motion Detection Algorithms** - Choose the best algorithm for your use case
- 🔌 **Pluggable Architecture** - Easy to add new algorithms
- 📡 **Real-time WebSocket Communication** - Low-latency bidirectional streaming
- ⚙️ **Runtime Algorithm Switching** - Change algorithms without restarting
- 📊 **Built-in Documentation** - Guides users to select optimal algorithm
- 🔧 **TypeScript** - Type safety and excellent developer experience
- 🎛️ **Configurable Parameters** - Fine-tune each algorithm for your scenario
- 📈 **Performance Metrics** - Real-time stats for algorithm performance

### Available Algorithms

| Algorithm | Speed | Use Case | Power | Documentation |
|-----------|-------|----------|-------|---------------|
| **Frame Differencing** | <1ms | Trigger for external systems | Ultra-low | [ALGORITHM.md#frame-diff](./ALGORITHM.md) |
| **Temporal Differencing** | 1-2ms | Noise-filtered trigger | Ultra-low | [ALGORITHM.md#temporal-diff](./ALGORITHM.md) |
| **Adaptive Background** | 2-5ms | Indoor surveillance | Low | [ALGORITHM.md#adaptive-bg](./ALGORITHM.md) |
| **Running Gaussian** | 1-3ms | Long-running deployment | Low | [ALGORITHM.md#running-gaussian](./ALGORITHM.md) |
| **MOG2** | 5-12ms | Outdoor/complex scenes | Medium | [ALGORITHM.md#mog2](./ALGORITHM.md) |
| **Block-Based** | 5-10ms | Zone detection | Medium | [ALGORITHM.md#block-based](./ALGORITHM.md) |
| **PIR Hybrid** | <0.5ms | Battery-powered | Ultra-low | [ALGORITHM.md#pir-hybrid](./ALGORITHM.md) |
| **Optical Flow** | 3-8ms | Object tracking | Low-Medium | [ALGORITHM.md#optical-flow](./ALGORITHM.md) |

👉 **See [ALGORITHM.md](./ALGORITHM.md) for detailed algorithm selection guide**

## Architecture

### High-Level Architecture

```
┌─────────────┐         WebSocket           ┌──────────────────┐
│   Client    │◄───────────────────────────►│  WebSocket       │
│  (Browser/  │    Video Frames/Events      │    Server        │
│   Native)   │                             │                  │
└─────────────┘                             └────────┬─────────┘
                                                     │
                                            ┌────────▼─────────┐
                                            │ Motion Detection │
                                            │     Engine       │
                                            └────────┬─────────┘
                                                     │
                                            ┌────────▼─────────┐
                                            │  Frame Processor │
                                            │   & Analyzer     │
                                            └──────────────────┘
```

### Component Layers

1. **Transport Layer**: WebSocket server handling connections
2. **Application Layer**: Business logic and motion detection
3. **Processing Layer**: Frame analysis and algorithm execution
4. **Utility Layer**: Logging, validation, error handling

## Technology Stack

### Core Dependencies
- **Node.js** (v18+): Runtime environment
- **TypeScript** (v5+): Type-safe development
- **ws**: WebSocket library for Node.js
- **sharp**: High-performance image processing

### Development Dependencies
- **nodemon**: Development server with auto-reload
- **ts-node**: TypeScript execution
- **eslint**: Code linting
- **prettier**: Code formatting
- **jest**: Testing framework

### Optional Enhancements
- **express**: HTTP server for health checks/metrics
- **dotenv**: Environment configuration
- **winston**: Structured logging
- **prom-client**: Prometheus metrics

## Project Structure

```
motion-detection-ws/
├── src/
│   ├── index.ts                           # Application entry point
│   ├── server.ts                          # WebSocket server setup
│   │
│   ├── algorithms/                        # 🎯 Motion Detection Algorithms
│   │   ├── base/
│   │   │   ├── MotionDetectorBase.ts      # Abstract base class
│   │   │   ├── IMotionDetector.ts         # Interface definition
│   │   │   └── AlgorithmRegistry.ts       # Registry for all algorithms
│   │   │
│   │   ├── frame-differencing/
│   │   │   ├── FrameDiffDetector.ts       # 2-frame differencing
│   │   │   ├── TemporalDiffDetector.ts    # 3-frame differencing
│   │   │   └── README.md                  # Algorithm docs
│   │   │
│   │   ├── background-subtraction/
│   │   │   ├── AdaptiveBGDetector.ts      # Adaptive background
│   │   │   ├── RunningGaussianDetector.ts # Running Gaussian average
│   │   │   ├── MOG2Detector.ts            # Mixture of Gaussians 2
│   │   │   ├── GMGDetector.ts             # Godbehere-Matsukawa-Goldberg
│   │   │   └── README.md                  # Algorithm docs
│   │   │
│   │   ├── optical-flow/
│   │   │   ├── SparseFlowDetector.ts      # Lucas-Kanade sparse flow
│   │   │   ├── DenseFlowDetector.ts       # Farneback dense flow
│   │   │   └── README.md                  # Algorithm docs
│   │   │
│   │   ├── block-based/
│   │   │   ├── BlockMotionDetector.ts     # Block-based detection
│   │   │   └── README.md                  # Algorithm docs
│   │   │
│   │   ├── hybrid/
│   │   │   ├── PIRHybridDetector.ts       # PIR + vision hybrid
│   │   │   └── README.md                  # Algorithm docs
│   │   │
│   │   └── index.ts                       # Export all algorithms
│   │
│   ├── config/
│   │   ├── config.ts                      # Configuration management
│   │   └── algorithmConfigs.ts            # Default configs per algorithm
│   │
│   ├── controllers/
│   │   └── motionController.ts            # Motion detection controller
│   │
│   ├── services/
│   │   ├── websocketService.ts            # WebSocket connection management
│   │   ├── motionService.ts               # Algorithm orchestration
│   │   └── algorithmSelector.ts           # 📊 Algorithm selection helper
│   │
│   ├── processors/
│   │   ├── frameProcessor.ts              # Frame preprocessing
│   │   └── optimizations/
│   │       ├── downscaler.ts              # Resolution reduction
│   │       ├── roiProcessor.ts            # Region of interest
│   │       └── simdProcessor.ts           # SIMD optimizations
│   │
│   ├── utils/
│   │   ├── logger.ts                      # Logging utility
│   │   ├── validator.ts                   # Input validation
│   │   ├── bufferHelper.ts                # Buffer manipulation
│   │   └── performanceMonitor.ts          # Algorithm performance tracking
│   │
│   ├── types/
│   │   ├── index.ts                       # Type definitions
│   │   ├── messages.ts                    # WebSocket message types
│   │   ├── algorithms.ts                  # Algorithm types
│   │   └── detectionResult.ts             # Detection result types
│   │
│   └── middleware/
│       ├── authentication.ts              # Auth middleware (optional)
│       └── errorHandler.ts                # Error handling
│
├── tests/
│   ├── unit/
│   │   ├── algorithms/                    # Test each algorithm
│   │   │   ├── frameDiff.test.ts
│   │   │   ├── adaptiveBG.test.ts
│   │   │   └── mog2.test.ts
│   │   ├── motionService.test.ts
│   │   └── frameProcessor.test.ts
│   │
│   ├── integration/
│   │   ├── websocket.test.ts
│   │   └── algorithmSwitching.test.ts
│   │
│   └── benchmarks/                        # Performance benchmarks
│       ├── algorithmComparison.bench.ts
│       └── throughput.bench.ts
│
├── docs/                                  # 📚 User-facing documentation
│   ├── ALGORITHM.md                       # Algorithm selection guide
│   ├── IMPLEMENTATION.md                  # This file
│   ├── MOTION-TRIGGERED-SYSTEM.md         # Use case guide
│   └── api/                               # API documentation
│       ├── websocket-protocol.md
│       └── configuration.md
│
├── examples/                              # 📝 Example implementations
│   ├── classroom-trigger/                 # Classroom attendance trigger
│   │   ├── client.js
│   │   ├── config.json
│   │   └── README.md
│   │
│   ├── surveillance/                      # Continuous surveillance
│   │   ├── client.js
│   │   ├── config.json
│   │   └── README.md
│   │
│   └── battery-powered/                   # Battery-powered PIR hybrid
│       ├── client.js
│       ├── hardware-setup.md
│       └── config.json
│
├── dist/                                  # Compiled output
├── .env.example                           # Environment template
├── package.json
├── tsconfig.json
├── .eslintrc.json
├── .prettierrc
├── .gitignore
├── LICENSE
└── README.md
```

## Core Components

### 1. Algorithm Base Architecture (`src/algorithms/base/`)

**IMotionDetector Interface** - All algorithms implement this:
```typescript
interface IMotionDetector {
  // Metadata
  readonly name: string
  readonly version: string
  readonly description: string
  readonly useCases: string[]
  readonly performance: PerformanceMetrics

  // Configuration
  configure(params: AlgorithmParams): void
  getConfig(): AlgorithmConfig
  getDefaultConfig(): AlgorithmConfig

  // Detection
  process(frame: Frame): DetectionResult
  reset(): void

  // Documentation
  getDocumentation(): AlgorithmDoc
  getSuitableScenarios(): Scenario[]
}
```

**MotionDetectorBase** - Abstract base class:
```typescript
abstract class MotionDetectorBase implements IMotionDetector {
  protected config: AlgorithmConfig
  protected metrics: PerformanceMetrics

  abstract process(frame: Frame): DetectionResult

  // Common utilities available to all algorithms
  protected preprocessFrame(frame: Frame): ProcessedFrame
  protected calculateMotionScore(diff: number[]): number
  protected trackPerformance(operation: string, duration: number): void
}
```

**AlgorithmRegistry** - Manages all available algorithms:
```typescript
class AlgorithmRegistry {
  static register(algorithm: IMotionDetector): void
  static getAlgorithm(name: string): IMotionDetector
  static listAlgorithms(): AlgorithmInfo[]
  static getAlgorithmsByCategory(category: string): IMotionDetector[]
}
```

---

### 2. Motion Service (`src/services/motionService.ts`)

**Responsibilities:**
- Orchestrate algorithm execution
- Handle algorithm switching
- Manage per-connection algorithm instances
- Collect performance metrics

**Key Methods:**
```typescript
class MotionService {
  // Algorithm management
  setAlgorithm(algorithmName: string, config?: AlgorithmConfig): void
  getCurrentAlgorithm(): IMotionDetector
  listAvailableAlgorithms(): AlgorithmInfo[]

  // Detection
  detectMotion(frame: Frame): DetectionResult

  // Performance
  getPerformanceMetrics(): PerformanceReport
}
```

---

### 3. Algorithm Selector (`src/services/algorithmSelector.ts`)

**Responsibilities:**
- Help users choose the right algorithm using simple lookup tables
- Provide recommended configuration for each use case

**Simple Lookup Approach:**
```typescript
// Define use cases
export type UseCase =
  | 'trigger-system'           // Motion triggers external system (90% idle)
  | 'indoor-surveillance'      // Indoor continuous monitoring
  | 'outdoor-surveillance'     // Outdoor continuous monitoring
  | 'battery-powered'          // Battery-powered device
  | 'object-tracking'          // Track moving objects
  | 'zone-detection'           // Detect motion in specific zones

// Simple recommendation interface
export interface AlgorithmRecommendation {
  algorithm: string
  config: AlgorithmConfig
  reason: string
  alternatives?: string[]
}

class AlgorithmSelector {
  // Simple use case to algorithm mapping
  private static readonly USE_CASE_MAP: Record<UseCase, AlgorithmRecommendation> = {
    'trigger-system': {
      algorithm: 'frame_diff_2',
      config: { pixelThreshold: 10, minMotionPixels: 500 },
      reason: 'Ultra-fast (<1ms), perfect for triggering external systems',
      alternatives: ['temporal_diff_3']
    },
    'indoor-surveillance': {
      algorithm: 'adaptive_background',
      config: { learningRate: 0.01, threshold: 20 },
      reason: 'Good accuracy, handles lighting changes, static camera',
      alternatives: ['running_gaussian', 'mog2']
    },
    'outdoor-surveillance': {
      algorithm: 'mog2',
      config: { history: 200, varThreshold: 25, detectShadows: true },
      reason: 'Best for outdoor, handles lighting changes and shadows',
      alternatives: ['gmg', 'running_gaussian']
    },
    'battery-powered': {
      algorithm: 'pir_hybrid',
      config: { pirSensitivity: 0.7, enableVision: true },
      reason: 'Lowest power consumption, PIR + vision hybrid',
      alternatives: ['frame_diff_2']
    },
    'object-tracking': {
      algorithm: 'optical_flow_sparse',
      config: { maxCorners: 200, qualityLevel: 0.01 },
      reason: 'Tracks individual objects with motion vectors',
      alternatives: ['optical_flow_dense']
    },
    'zone-detection': {
      algorithm: 'block_based',
      config: { blockSize: 16, threshold: 15 },
      reason: 'Divides frame into blocks, detect motion per zone',
      alternatives: ['adaptive_background']
    }
  }

  // Simple selection method
  static selectByUseCase(useCase: UseCase): AlgorithmRecommendation {
    return this.USE_CASE_MAP[useCase]
  }

  // Get all use cases
  static getAvailableUseCases(): UseCase[] {
    return Object.keys(this.USE_CASE_MAP) as UseCase[]
  }

  // Get quick start guide
  static getQuickStartGuide(useCase: UseCase): QuickStartGuide {
    const recommendation = this.selectByUseCase(useCase)
    const algorithm = AlgorithmRegistry.getAlgorithm(recommendation.algorithm)

    return {
      algorithm: recommendation.algorithm,
      description: recommendation.reason,
      config: recommendation.config,
      steps: algorithm.getSuitableScenarios()[0]?.steps || [],
      exampleCode: algorithm.getDocumentation().examples[0]?.code || ''
    }
  }
}
```

**Example Usage:**
```typescript
// Simple selection based on use case
const recommendation = AlgorithmSelector.selectByUseCase('trigger-system')

console.log(recommendation)
// {
//   algorithm: 'frame_diff_2',
//   config: { pixelThreshold: 10, minMotionPixels: 500 },
//   reason: 'Ultra-fast (<1ms), perfect for triggering external systems',
//   alternatives: ['temporal_diff_3']
// }

// Use it directly
const detector = AlgorithmRegistry.getAlgorithm(recommendation.algorithm)
detector.configure(recommendation.config)
```

---

### 4. WebSocket Server (`src/server.ts`)

**Responsibilities:**
- Initialize WebSocket server
- Manage client connections
- Handle connection lifecycle (connect, disconnect, error)
- Route messages to appropriate handlers

**Key Methods:**
```typescript
class WebSocketServer {
  start(port: number): void
  handleConnection(socket: WebSocket): void
  handleMessage(socket: WebSocket, message: Buffer): void
  broadcast(message: any): void
  close(): void
}
```

---

### 5. Frame Processor (`src/processors/frameProcessor.ts`)

**Responsibilities:**
- Decode incoming frame data
- Normalize frame dimensions
- Convert color spaces
- Apply optimizations (downscaling, ROI, SIMD)

**Key Methods:**
```typescript
class FrameProcessor {
  decodeFrame(data: Buffer): Frame
  resize(frame: Frame, width: number, height: number): Frame
  toGrayscale(frame: Frame): Frame
  applyROI(frame: Frame, roi: Region): Frame
  optimize(frame: Frame, options: OptimizationOptions): Frame
}
```

---

### 6. WebSocket Service (`src/services/websocketService.ts`)

**Responsibilities:**
- Track active connections
- Manage per-connection algorithm instances
- Handle message serialization
- Implement connection pooling

**Key Methods:**
```typescript
class WebSocketService {
  addConnection(id: string, socket: WebSocket): void
  removeConnection(id: string): void
  sendToClient(id: string, message: any): void
  broadcastToAll(message: any): void
  getConnectionCount(): number

  // Per-connection algorithm management
  setConnectionAlgorithm(id: string, algorithm: string): void
  getConnectionAlgorithm(id: string): IMotionDetector
}
```

## Data Flow

### Frame Processing Pipeline

```
1. Client Captures Frame
          ↓
2. Encode to Buffer (Base64/Binary)
          ↓
3. Send via WebSocket
          ↓
4. Server Receives → Validate
          ↓
5. Decode Frame Data
          ↓
6. Preprocess (Resize, Grayscale)
          ↓
7. Compare with Previous Frame
          ↓
8. Calculate Difference Score
          ↓
9. Apply Motion Threshold
          ↓
10. Generate Motion Event
          ↓
11. Send Result to Client
```

### State Management

```typescript
// Per-connection state
interface ConnectionState {
  id: string
  socket: WebSocket
  previousFrame: Buffer | null
  frameCount: number
  lastMotionTime: number
  config: ClientConfig
}
```

## WebSocket Protocol

### Message Format

All messages use JSON format:

```typescript
interface WebSocketMessage {
  type: MessageType
  timestamp: number
  data: any
}

enum MessageType {
  FRAME = 'frame',
  MOTION_DETECTED = 'motion_detected',
  CONFIG = 'config',
  PING = 'ping',
  PONG = 'pong',
  ERROR = 'error'
}
```

### Client → Server Messages

#### 1. Frame Data
```json
{
  "type": "frame",
  "timestamp": 1700000000000,
  "data": {
    "frame": "base64_encoded_image_data",
    "width": 640,
    "height": 480,
    "format": "jpeg"
  }
}
```

#### 2. Configuration Update
```json
{
  "type": "config",
  "timestamp": 1700000000000,
  "data": {
    "sensitivity": 0.15,
    "minMotionArea": 100,
    "frameRate": 30
  }
}
```

### Server → Client Messages

#### 1. Motion Detection Result
```json
{
  "type": "motion_detected",
  "timestamp": 1700000000000,
  "data": {
    "detected": true,
    "confidence": 0.85,
    "regions": [
      {
        "x": 100,
        "y": 150,
        "width": 200,
        "height": 150,
        "score": 0.9
      }
    ],
    "totalMotion": 0.42
  }
}
```

#### 2. Error Message
```json
{
  "type": "error",
  "timestamp": 1700000000000,
  "data": {
    "code": "INVALID_FRAME",
    "message": "Frame format not supported",
    "details": {}
  }
}
```

## Algorithm Package System

### Built-in Algorithm Documentation

Each algorithm in `src/algorithms/` includes embedded documentation accessible programmatically:

```typescript
// Get algorithm information
const frameDiff = AlgorithmRegistry.getAlgorithm('frame_diff_2')

console.log(frameDiff.name)           // "Frame Differencing (2-Frame)"
console.log(frameDiff.description)    // "Ultra-fast motion detection..."
console.log(frameDiff.useCases)       // ["trigger", "low-power", "battery"]

// Get algorithm documentation
const docs = frameDiff.getDocumentation()
console.log(docs)
// {
//   overview: "Fast motion detection using frame-to-frame comparison...",
//   useWhen: ["Motion trigger for external systems", "Ultra-low power critical", ...],
//   dontUseWhen: ["Need precise boundaries", "Lighting changes frequently", ...],
//   parameters: {
//     pixelThreshold: {
//       description: "Threshold for pixel difference detection",
//       range: [5, 20],
//       default: 10,
//       impact: "Lower = more sensitive, higher false positives"
//     },
//     ...
//   },
//   examples: [...],
//   benchmarks: {...}
// }

// Get suitable scenarios
const scenarios = frameDiff.getSuitableScenarios()
// [
//   {
//     name: "Classroom Entry Trigger",
//     environment: "indoor",
//     description: "Trigger face detection when student enters",
//     config: { pixelThreshold: 10, minMotionPixels: 800 }
//   },
//   ...
// ]
```

### Algorithm Selection Helper

The package includes a simple algorithm selector using lookup tables:

```typescript
import { AlgorithmSelector } from './services/algorithmSelector'

// Simple selection by use case
const recommendation = AlgorithmSelector.selectByUseCase('trigger-system')

console.log(recommendation)
// {
//   algorithm: 'frame_diff_2',
//   config: { pixelThreshold: 10, minMotionPixels: 500 },
//   reason: 'Ultra-fast (<1ms), perfect for triggering external systems',
//   alternatives: ['temporal_diff_3']
// }

// Get the algorithm instance
const algorithm = AlgorithmRegistry.getAlgorithm(recommendation.algorithm)
algorithm.configure(recommendation.config)

// Get quick start guide
const guide = AlgorithmSelector.getQuickStartGuide('trigger-system')
console.log(guide)
// {
//   algorithm: 'frame_diff_2',
//   description: 'Ultra-fast (<1ms), perfect for triggering external systems',
//   config: { pixelThreshold: 10, minMotionPixels: 500 },
//   steps: [...],
//   exampleCode: "..."
// }

// List all available use cases
const useCases = AlgorithmSelector.getAvailableUseCases()
console.log(useCases)
// ['trigger-system', 'indoor-surveillance', 'outdoor-surveillance',
//  'battery-powered', 'object-tracking', 'zone-detection']
```

### Algorithm Listing API

List all available algorithms with metadata:

```typescript
import { AlgorithmRegistry } from './algorithms/base/AlgorithmRegistry'

// List all algorithms
const algorithms = AlgorithmRegistry.listAlgorithms()

console.log(algorithms)
// [
//   {
//     name: 'frame_diff_2',
//     displayName: 'Frame Differencing (2-Frame)',
//     category: 'frame-differencing',
//     speed: '<1ms',
//     cpuUsage: 'ultra-low',
//     accuracy: 'low',
//     useCases: ['trigger', 'low-power', 'battery'],
//     documentation: '/docs/algorithms/frame-differencing.md'
//   },
//   {
//     name: 'temporal_diff_3',
//     displayName: 'Temporal Differencing (3-Frame)',
//     category: 'frame-differencing',
//     speed: '1-2ms',
//     cpuUsage: 'ultra-low',
//     accuracy: 'medium',
//     useCases: ['trigger', 'low-power', 'noise-filtering'],
//     documentation: '/docs/algorithms/frame-differencing.md'
//   },
//   {
//     name: 'adaptive_background',
//     displayName: 'Adaptive Background Subtraction',
//     category: 'background-subtraction',
//     speed: '2-5ms',
//     cpuUsage: 'low',
//     accuracy: 'high',
//     useCases: ['surveillance', 'indoor', 'static-camera'],
//     documentation: '/docs/algorithms/background-subtraction.md'
//   },
//   ...
// ]

// Get algorithm by name
const mog2 = AlgorithmRegistry.getAlgorithm('mog2')

// Simple recommendation using AlgorithmSelector
const recommendation = AlgorithmSelector.selectByUseCase('outdoor-surveillance')

console.log(recommendation)
// {
//   algorithm: 'mog2',
//   config: {
//     history: 200,
//     varThreshold: 25,
//     detectShadows: true
//   },
//   reason: 'Best for outdoor, handles lighting changes and shadows',
//   alternatives: ['gmg', 'running_gaussian']
// }
```

### User-Facing Documentation Structure

The package includes comprehensive user-facing documentation:

```
docs/
├── ALGORITHM.md                    # Main algorithm selection guide
│   ├── Overview
│   ├── Algorithm Comparison Table
│   ├── Use Case Recommendations
│   ├── Decision Tree
│   └── Configuration Examples
│
├── algorithms/                     # Detailed algorithm docs
│   ├── frame-differencing.md
│   │   ├── How it works
│   │   ├── When to use
│   │   ├── Configuration parameters
│   │   ├── Performance benchmarks
│   │   └── Example code
│   │
│   ├── background-subtraction.md
│   ├── optical-flow.md
│   └── hybrid.md
│
├── use-cases/                      # Use case guides
│   ├── classroom-trigger.md
│   ├── surveillance.md
│   ├── battery-powered.md
│   └── object-tracking.md
│
└── api/                           # API documentation
    ├── algorithm-interface.md
    ├── configuration.md
    └── websocket-protocol.md
```

### Example: Complete Algorithm Implementation

```typescript
// src/algorithms/frame-differencing/FrameDiffDetector.ts

import { MotionDetectorBase } from '../base/MotionDetectorBase'
import { Frame, DetectionResult, AlgorithmDoc, Scenario } from '../../types'

export class FrameDiffDetector extends MotionDetectorBase {
  // Metadata
  readonly name = 'frame_diff_2'
  readonly version = '1.0.0'
  readonly description = 'Ultra-fast motion detection using 2-frame differencing'
  readonly useCases = ['trigger', 'low-power', 'battery', 'high-fps']

  private previousFrame: Uint8Array | null = null

  // Built-in documentation
  getDocumentation(): AlgorithmDoc {
    return {
      overview: `
        Frame Differencing compares consecutive frames pixel-by-pixel to detect
        changes. It's the fastest algorithm available, making it perfect for
        low-power applications where motion serves as a trigger.
      `,
      useWhen: [
        'Motion is a trigger for external systems (face detection, recording)',
        'Ultra-low power is critical (5-10% CPU)',
        'System is idle 90%+ of the time',
        'False positives are acceptable',
        'Simple "motion: yes/no" is sufficient'
      ],
      dontUseWhen: [
        'Need precise motion boundaries',
        'Lighting changes frequently',
        'Slow-moving objects must be detected',
        'High accuracy required'
      ],
      parameters: {
        pixelThreshold: {
          description: 'Pixel difference threshold for motion detection',
          range: [5, 20],
          default: 10,
          unit: 'grayscale levels (0-255)',
          impact: 'Lower = more sensitive (more false positives), Higher = less sensitive (may miss subtle motion)'
        },
        minMotionPixels: {
          description: 'Minimum number of changed pixels to trigger motion',
          range: [100, 2000],
          default: 500,
          unit: 'pixels',
          impact: 'Higher values filter out small movements (noise, insects, shadows)'
        }
      },
      benchmarks: {
        processingTime: '0.5-1ms',
        cpuUsage: '5-10%',
        memoryFootprint: '1.3MB',
        powerConsumption: '0.5-1W',
        falsePositiveRate: '15%',
        falseNegativeRate: '<0.1%'
      },
      examples: [
        {
          title: 'Classroom Entry Trigger',
          code: `
const detector = new FrameDiffDetector(640, 480, {
  pixelThreshold: 10,
  minMotionPixels: 800
})

function onFrame(grayFrame) {
  const result = detector.process(grayFrame)

  if (result.motionDetected) {
    triggerFaceDetection()
  }
}
          `
        }
      ]
    }
  }

  getSuitableScenarios(): Scenario[] {
    return [
      {
        name: 'Classroom Entry Trigger',
        environment: 'indoor',
        description: 'Trigger face detection when student enters',
        config: { pixelThreshold: 10, minMotionPixels: 800 },
        expectedPerformance: { processingTime: '0.8ms', falsePositives: '10%' }
      },
      {
        name: 'Access Control Trigger',
        environment: 'indoor',
        description: 'Activate authentication system on approach',
        config: { pixelThreshold: 8, minMotionPixels: 1000 },
        expectedPerformance: { processingTime: '0.7ms', falsePositives: '12%' }
      },
      {
        name: 'Battery-Powered Camera',
        environment: 'outdoor',
        description: 'Minimal power consumption for extended operation',
        config: { pixelThreshold: 15, minMotionPixels: 500 },
        expectedPerformance: { processingTime: '0.6ms', falsePositives: '20%' }
      }
    ]
  }

  getDefaultConfig(): AlgorithmConfig {
    return {
      pixelThreshold: 10,
      minMotionPixels: 500,
      noiseReduction: 'auto'
    }
  }

  // Main detection logic
  process(frame: Frame): DetectionResult {
    const startTime = performance.now()

    if (!this.previousFrame) {
      this.previousFrame = new Uint8Array(frame.data)
      return {
        motionDetected: false,
        confidence: 0,
        motionPixels: 0,
        regions: [],
        timestamp: Date.now(),
        algorithmName: this.name,
        processingTime: performance.now() - startTime
      }
    }

    let motionPixels = 0
    const threshold = this.config.pixelThreshold

    // Fast pixel differencing
    for (let i = 0; i < frame.data.length; i++) {
      const diff = Math.abs(frame.data[i] - this.previousFrame[i])
      if (diff > threshold) {
        motionPixels++
      }
    }

    this.previousFrame.set(frame.data)

    const detected = motionPixels >= this.config.minMotionPixels
    const processingTime = performance.now() - startTime

    this.trackPerformance('process', processingTime)

    return {
      motionDetected: detected,
      confidence: detected ? Math.min(motionPixels / (frame.width * frame.height), 1) : 0,
      motionPixels,
      regions: [],  // Frame diff doesn't provide region info
      timestamp: Date.now(),
      algorithmName: this.name,
      processingTime
    }
  }

  reset(): void {
    this.previousFrame = null
  }
}
```

### Motion Detection Algorithms

```typescript
interface MotionConfig {
  sensitivity: number        // 0.0 - 1.0, threshold for pixel difference
  minMotionArea: number      // Minimum pixels for valid motion region
  morphKernelSize: number    // Kernel size for noise reduction
  frameDiffMethod: 'simple' | 'weighted' | 'background'
  smoothingFactor: number    // For temporal smoothing
}
```

### Advanced Techniques

1. **Background Subtraction**: Maintain running average of background
2. **Temporal Filtering**: Smooth detection over multiple frames
3. **Region Tracking**: Track motion regions across frames
4. **Adaptive Thresholding**: Adjust sensitivity based on lighting

## Setup and Configuration

### Installation

```bash
# Initialize project
npm init -y

# Install dependencies
npm install ws sharp dotenv

# Install dev dependencies
npm install -D typescript @types/node @types/ws ts-node nodemon \
  eslint @typescript-eslint/parser @typescript-eslint/eslint-plugin \
  prettier jest @types/jest ts-jest
```

### TypeScript Configuration (`tsconfig.json`)

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "moduleResolution": "node"
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

### Environment Variables (`.env`)

```bash
# Server Configuration
PORT=8080
HOST=0.0.0.0

# Motion Detection
MOTION_SENSITIVITY=0.15
MIN_MOTION_AREA=100
FRAME_RATE=30

# Performance
MAX_CONNECTIONS=100
FRAME_BUFFER_SIZE=2

# Logging
LOG_LEVEL=info
LOG_FORMAT=json

# Security (optional)
ENABLE_AUTH=false
API_KEY=your_secret_key
```

### Package Scripts (`package.json`)

```json
{
  "scripts": {
    "dev": "nodemon --exec ts-node src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "test": "jest",
    "test:watch": "jest --watch",
    "lint": "eslint src/**/*.ts",
    "format": "prettier --write src/**/*.ts"
  }
}
```

## API Reference

### Server Events

```typescript
// Connection established
server.on('connection', (socket: WebSocket, request: IncomingMessage) => {
  // Handle new connection
})

// Message received
socket.on('message', (data: Buffer) => {
  // Process incoming message
})

// Connection closed
socket.on('close', (code: number, reason: string) => {
  // Cleanup connection
})

// Error occurred
socket.on('error', (error: Error) => {
  // Handle error
})
```

### Client Usage Example

```typescript
// JavaScript client example
const ws = new WebSocket('ws://localhost:8080')

ws.onopen = () => {
  console.log('Connected to motion detection server')

  // Send configuration
  ws.send(JSON.stringify({
    type: 'config',
    timestamp: Date.now(),
    data: {
      sensitivity: 0.2,
      minMotionArea: 150
    }
  }))
}

ws.onmessage = (event) => {
  const message = JSON.parse(event.data)

  if (message.type === 'motion_detected') {
    console.log('Motion detected:', message.data)
    // Handle motion event
  }
}

// Sending frame from video element
function sendFrame(videoElement) {
  const canvas = document.createElement('canvas')
  canvas.width = videoElement.videoWidth
  canvas.height = videoElement.videoHeight

  const ctx = canvas.getContext('2d')
  ctx.drawImage(videoElement, 0, 0)

  canvas.toBlob((blob) => {
    blob.arrayBuffer().then(buffer => {
      const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)))

      ws.send(JSON.stringify({
        type: 'frame',
        timestamp: Date.now(),
        data: {
          frame: base64,
          width: canvas.width,
          height: canvas.height,
          format: 'jpeg'
        }
      }))
    })
  }, 'image/jpeg', 0.8)
}

// Send frames at specified rate
setInterval(() => sendFrame(videoElement), 1000 / 30) // 30 FPS
```

## Performance Considerations

### Optimization Strategies

1. **Frame Rate Control**
   - Limit processing to necessary frame rate (e.g., 10-15 FPS)
   - Skip frames when server is under load

2. **Image Downscaling**
   - Resize frames to smaller dimensions (e.g., 320x240)
   - Reduces processing time significantly

3. **Buffer Management**
   - Reuse buffers to avoid garbage collection
   - Implement buffer pooling

4. **Parallel Processing**
   - Use worker threads for CPU-intensive tasks
   - Process multiple connections concurrently

5. **Memory Management**
   - Set frame buffer limits per connection
   - Implement automatic cleanup of old frames

### Performance Metrics

```typescript
interface PerformanceMetrics {
  framesProcessed: number
  averageProcessingTime: number  // ms
  motionDetectionRate: number    // detections per second
  activeConnections: number
  memoryUsage: number            // MB
  cpuUsage: number               // percentage
}
```

### Resource Limits

```typescript
const LIMITS = {
  maxConnections: 100,
  maxFrameSize: 5 * 1024 * 1024,     // 5MB
  maxFrameRate: 60,                   // FPS
  processingTimeout: 5000,            // ms
  connectionTimeout: 30000,           // ms
  maxBufferSize: 10 * 1024 * 1024    // 10MB
}
```

## Security

### Authentication (Optional)

```typescript
// Simple API key authentication
function authenticateConnection(request: IncomingMessage): boolean {
  const apiKey = request.headers['x-api-key']
  return apiKey === process.env.API_KEY
}
```

### Input Validation

```typescript
function validateFrameMessage(message: any): boolean {
  return (
    message.type === 'frame' &&
    typeof message.data.frame === 'string' &&
    typeof message.data.width === 'number' &&
    typeof message.data.height === 'number' &&
    message.data.width > 0 &&
    message.data.width <= 1920 &&
    message.data.height > 0 &&
    message.data.height <= 1080
  )
}
```

### Rate Limiting

```typescript
class RateLimiter {
  private requestCounts: Map<string, number> = new Map()

  checkLimit(clientId: string, maxRequests: number, windowMs: number): boolean {
    const count = this.requestCounts.get(clientId) || 0

    if (count >= maxRequests) {
      return false
    }

    this.requestCounts.set(clientId, count + 1)

    setTimeout(() => {
      this.requestCounts.set(clientId, Math.max(0, this.requestCounts.get(clientId)! - 1))
    }, windowMs)

    return true
  }
}
```

## Testing Strategy

### Unit Tests

```typescript
// Example: motionService.test.ts
describe('MotionService', () => {
  let motionService: MotionService

  beforeEach(() => {
    motionService = new MotionService({
      sensitivity: 0.15,
      minMotionArea: 100
    })
  })

  test('should detect motion between different frames', () => {
    const frame1 = createTestFrame(/* static scene */)
    const frame2 = createTestFrame(/* with motion */)

    const result = motionService.detectMotion(frame2, frame1)

    expect(result.detected).toBe(true)
    expect(result.score).toBeGreaterThan(0.5)
  })

  test('should not detect motion in identical frames', () => {
    const frame1 = createTestFrame()
    const frame2 = createTestFrame()

    const result = motionService.detectMotion(frame2, frame1)

    expect(result.detected).toBe(false)
    expect(result.score).toBe(0)
  })
})
```

### Integration Tests

```typescript
// Example: websocket.test.ts
describe('WebSocket Server Integration', () => {
  let server: WebSocketServer
  let client: WebSocket

  beforeAll(async () => {
    server = new WebSocketServer()
    await server.start(8081)
  })

  afterAll(() => {
    server.close()
  })

  test('should establish connection', (done) => {
    client = new WebSocket('ws://localhost:8081')

    client.on('open', () => {
      expect(client.readyState).toBe(WebSocket.OPEN)
      done()
    })
  })

  test('should process frame and return result', (done) => {
    const frameMessage = {
      type: 'frame',
      timestamp: Date.now(),
      data: {
        frame: 'base64_test_data',
        width: 640,
        height: 480,
        format: 'jpeg'
      }
    }

    client.on('message', (data) => {
      const message = JSON.parse(data.toString())
      expect(message.type).toBe('motion_detected')
      done()
    })

    client.send(JSON.stringify(frameMessage))
  })
})
```

## Deployment

### Docker Deployment

```dockerfile
# Dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY dist ./dist

EXPOSE 8080

CMD ["node", "dist/index.js"]
```

```yaml
# docker-compose.yml
version: '3.8'

services:
  motion-detection:
    build: .
    ports:
      - "8080:8080"
    environment:
      - PORT=8080
      - MOTION_SENSITIVITY=0.15
      - LOG_LEVEL=info
    restart: unless-stopped
    resources:
      limits:
        cpus: '2'
        memory: 2G
```

### Production Checklist

- [ ] Set up environment variables
- [ ] Configure logging (Winston, structured logs)
- [ ] Implement health check endpoint
- [ ] Set up monitoring (Prometheus, Grafana)
- [ ] Configure reverse proxy (nginx)
- [ ] Enable SSL/TLS for WebSocket (wss://)
- [ ] Set up error tracking (Sentry)
- [ ] Configure auto-scaling policies
- [ ] Implement graceful shutdown
- [ ] Set up backup and recovery
- [ ] Document API and deployment process
- [ ] Load testing and performance tuning

### Monitoring

```typescript
// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    uptime: process.uptime(),
    connections: wsService.getConnectionCount(),
    memory: process.memoryUsage(),
    timestamp: Date.now()
  })
})

// Metrics endpoint (Prometheus format)
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType)
  res.send(await register.metrics())
})
```

---

## Quick Start Guide

### For Users: Selecting an Algorithm

1. **Read the Algorithm Guide**
   ```bash
   # Open ALGORITHM.md to understand available algorithms
   cat docs/ALGORITHM.md
   ```

2. **Use the Decision Tree**
   - Answer a few questions about your use case
   - Get algorithm recommendation with config
   - See [ALGORITHM.md Decision Tree](./ALGORITHM.md#quick-decision-tree)

3. **Programmatic Selection**
   ```typescript
   import { AlgorithmSelector } from 'motion-detection-ws'

   // Simple selection by use case
   const recommendation = AlgorithmSelector.selectByUseCase('trigger-system')

   console.log(recommendation)
   // {
   //   algorithm: 'frame_diff_2',
   //   config: { pixelThreshold: 10, minMotionPixels: 500 },
   //   reason: 'Ultra-fast (<1ms), perfect for triggering external systems',
   //   alternatives: ['temporal_diff_3']
   // }

   // Get quick start guide
   const guide = AlgorithmSelector.getQuickStartGuide('trigger-system')
   console.log(guide.steps)
   ```

4. **Configure and Run**
   ```typescript
   import { MotionDetector } from 'motion-detection-ws'

   const detector = new MotionDetector({
     algorithm: 'frame_diff_2',  // Selected algorithm
     width: 640,
     height: 480,
     params: {
       pixelThreshold: 10,
       minMotionPixels: 500
     }
   })

   // Process frames
   const result = detector.process(frameData)

   if (result.motionDetected) {
     console.log('Motion detected!', result)
   }
   ```

### For Developers: Setting Up the Project

1. **Clone and Install**
   ```bash
   git clone <repository-url>
   cd motion-detection-ws
   npm install
   ```

2. **Configure Environment**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Development**
   ```bash
   npm run dev
   ```

4. **Build and Run**
   ```bash
   npm run build
   npm start
   ```

5. **Test**
   ```bash
   npm test
   ```

---

## Package Philosophy

### Design Principles

1. **Pluggable Algorithms** - All algorithms implement the same interface, making them interchangeable
2. **Self-Documenting** - Each algorithm includes embedded documentation accessible at runtime
3. **Simple Selection** - Use lookup tables instead of complex scoring systems for algorithm selection
4. **Performance Transparent** - All algorithms track and report their own performance metrics
5. **Production-Ready** - Each algorithm is tested, benchmarked, and documented for real-world use

**Why Simple Lookup Tables?**
- ✅ Clear, predictable recommendations
- ✅ Easy to understand and maintain
- ✅ No magic scoring to debug
- ✅ One clear best choice per use case
- ✅ Users can easily override if needed
- ❌ Avoid complex confidence scores and multi-criteria optimization

### Documentation Strategy

This package uses a **three-tier documentation approach**:

#### 1. **User-Facing Documentation** (`docs/`)
- **ALGORITHM.md** - Main algorithm selection guide
  - Quick decision tree
  - Use case recommendations
  - Configuration examples
  - When to use each algorithm

- **Use case guides** - Practical examples
  - Classroom trigger setup
  - Surveillance system
  - Battery-powered deployment

- **API documentation** - Technical reference
  - WebSocket protocol
  - Configuration options
  - Type definitions

#### 2. **Embedded Documentation** (In code)
- Each algorithm class includes:
  - `getDocumentation()` - Full algorithm docs
  - `getSuitableScenarios()` - Example configurations
  - `getDefaultConfig()` - Sensible defaults
  - Inline comments explaining trade-offs

#### 3. **Algorithm Selection Helpers** (Programmatic)
- `AlgorithmSelector` - Simple lookup table for use case → algorithm mapping
- `AlgorithmRegistry` - Algorithm discovery and retrieval
- `QuickStartGuide` - Get up and running fast with recommended config

### Adding New Algorithms

To add a new algorithm to the package:

1. **Create algorithm class**
   ```typescript
   // src/algorithms/your-category/YourDetector.ts
   export class YourDetector extends MotionDetectorBase {
     readonly name = 'your_algorithm'
     readonly version = '1.0.0'
     readonly description = 'Your algorithm description'
     readonly useCases = ['your', 'use', 'cases']

     getDocumentation(): AlgorithmDoc { /* ... */ }
     getSuitableScenarios(): Scenario[] { /* ... */ }
     process(frame: Frame): DetectionResult { /* ... */ }
   }
   ```

2. **Register algorithm**
   ```typescript
   // src/algorithms/index.ts
   import { YourDetector } from './your-category/YourDetector'
   AlgorithmRegistry.register(new YourDetector())
   ```

3. **Add documentation**
   ```markdown
   <!-- docs/algorithms/your-category.md -->
   # Your Algorithm Category

   ## Overview
   ## How It Works
   ## When to Use
   ## Configuration
   ## Examples
   ```

4. **Update selection guide**
   ```typescript
   // src/services/algorithmSelector.ts
   // Add your algorithm to the USE_CASE_MAP if it's best for a specific use case
   // Or add it as an alternative for existing use cases

   'your-new-use-case': {
     algorithm: 'your_algorithm',
     config: { /* default config */ },
     reason: 'Why this algorithm is best for this use case',
     alternatives: ['other_algorithms']
   }
   ```

5. **Write tests**
   ```typescript
   // tests/unit/algorithms/yourAlgorithm.test.ts
   describe('YourDetector', () => {
     test('detects motion correctly', () => { /* ... */ })
     test('handles edge cases', () => { /* ... */ })
   })
   ```

6. **Add benchmarks**
   ```typescript
   // tests/benchmarks/yourAlgorithm.bench.ts
   benchmark('YourDetector performance', () => {
     detector.process(testFrame)
   })
   ```

All algorithms are equal citizens in the package - they all get the same:
- ✅ Automatic registration
- ✅ Discoverable via API
- ✅ Included in comparisons
- ✅ Accessible to selection helpers
- ✅ Performance tracking
- ✅ Type safety

---

## Documentation Quick Reference

| Document | Purpose | Audience |
|----------|---------|----------|
| **README.md** | Project overview, quick start | All users |
| **ALGORITHM.md** | Algorithm selection guide | Users choosing an algorithm |
| **IMPLEMENTATION.md** | Technical architecture | Developers contributing |
| **MOTION-TRIGGERED-SYSTEMS.md** | Specific use case guide | Users with trigger use case |
| **CLIENT-GUIDE.md** | Client-side integration examples | Frontend developers |
| **docs/algorithms/*.md** | Detailed algorithm docs | Users wanting deep knowledge |
| **docs/api/*.md** | API reference | Developers integrating |
| **examples/** | Working code examples | Users getting started |

---

## Contributing

### Adding New Algorithms
Please follow these guidelines when contributing algorithms:

1. **Follow the interface** - Implement `IMotionDetector` completely
2. **Include documentation** - Embed docs in the algorithm class
3. **Provide scenarios** - Give 3+ example use case configurations
4. **Write tests** - Unit tests + benchmarks required
5. **Update guides** - Add to ALGORITHM.md selection guide
6. **Add examples** - Include working example in `examples/`

### Code Quality
- Follow TypeScript best practices
- Use conventional commit messages
- Maintain test coverage >80%
- Document trade-offs and limitations
- Include performance benchmarks

### Documentation
- Update ALGORITHM.md when adding algorithms
- Add algorithm-specific docs to `docs/algorithms/`
- Include real-world examples
- Document configuration parameters with ranges
- Explain when to use (and when NOT to use)

---

## License

MIT License - See LICENSE file for details

---

## Additional Resources

- **Algorithm Comparison Table**: [ALGORITHM.md#comparison-table](./ALGORITHM.md#algorithm-comparison-table)
- **Decision Tree**: [ALGORITHM.md#quick-decision-tree](./ALGORITHM.md#quick-decision-tree)
- **Motion-Triggered Systems**: [MOTION-TRIGGERED-SYSTEMS.md](./MOTION-TRIGGERED-SYSTEMS.md)
- **Client Integration Guide**: [CLIENT-GUIDE.md](./CLIENT-GUIDE.md)
- **Use Case Examples**: [docs/use-cases/](./docs/use-cases/)
- **Performance Benchmarks**: [tests/benchmarks/](./tests/benchmarks/)
- **WebSocket Protocol**: [docs/api/websocket-protocol.md](./docs/api/websocket-protocol.md)
