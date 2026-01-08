# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Status

**Current Phase**: Planning/Documentation
**Implementation Status**: Not started - only architectural documentation exists

This repository contains comprehensive architectural documentation for a real-time motion detection WebSocket server that has not yet been implemented. All code examples in `docs/` are **design specifications**, not actual implementations.

## Project Overview

A TypeScript-based WebSocket server for real-time motion detection with multiple pluggable algorithms optimized for resource-constrained devices processing 30 FPS video streams.

**Core Use Case**: Ultra-low-power motion detection running continuously (idle 90-95% of time) as a trigger for expensive operations (face detection, recording, alerts).

## Key Architectural Decisions

### 1. Pluggable Algorithm System

All motion detection algorithms implement `IMotionDetector` interface (see `docs/IMPLEMENTATION.md:231-252`):
- **Metadata**: name, version, description, useCases, performance
- **Configuration**: configure(), getConfig(), getDefaultConfig()
- **Detection**: process(frame), reset()
- **Documentation**: getDocumentation(), getSuitableScenarios()

Algorithms are registered in `AlgorithmRegistry` and discoverable at runtime.

### 2. Simple Algorithm Selection (IMPORTANT)

**Use simple lookup tables, NOT complex scoring systems**

The `AlgorithmSelector` service uses a static `USE_CASE_MAP` that directly maps use cases to algorithms (see `docs/IMPLEMENTATION.md:335-372`):

```typescript
USE_CASE_MAP = {
  'trigger-system': { algorithm: 'frame_diff_2', config: {...}, reason: '...', alternatives: [...] },
  'indoor-surveillance': { algorithm: 'adaptive_background', ... },
  'outdoor-surveillance': { algorithm: 'mog2', ... },
  // ... 6 total use cases
}
```

**Why**: Clear, predictable, maintainable. Avoid confidence scores, complex optimization, or multi-criteria selection.

### 3. Available Algorithms

8 algorithms planned (speed/power optimized for 30 FPS):
- **Frame Differencing** (<1ms) - Trigger systems, ultra-low power
- **Temporal Differencing** (1-2ms) - Noise-filtered triggers
- **Adaptive Background** (2-5ms) - Indoor surveillance
- **Running Gaussian** (1-3ms) - Long-running deployments
- **MOG2** (5-12ms) - Outdoor/complex scenes
- **Block-Based** (5-10ms) - Zone detection
- **PIR Hybrid** (<0.5ms) - Battery-powered devices
- **Optical Flow** (3-8ms) - Object tracking

See `docs/ALGORITHM.md` for detailed comparison.

## Project Structure

```
src/
├── algorithms/              # Pluggable motion detection algorithms
│   ├── base/               # IMotionDetector interface, AlgorithmRegistry
│   ├── frame-differencing/ # Fast differencing algorithms
│   ├── background-subtraction/
│   ├── optical-flow/
│   ├── block-based/
│   └── hybrid/
├── services/               # Core business logic
│   ├── algorithmSelector.ts   # Simple lookup table selector
│   ├── motionService.ts       # Algorithm orchestration
│   └── websocketService.ts    # Connection management
├── processors/             # Frame preprocessing
├── controllers/            # Request handlers
├── types/                  # TypeScript definitions
└── utils/                  # Helpers (logger, validator, etc.)

tests/
├── unit/algorithms/        # Test each algorithm
├── integration/            # WebSocket + algorithm switching
└── benchmarks/             # Performance comparisons

docs/                       # Comprehensive documentation
├── ALGORITHM.md           # Algorithm selection guide
├── IMPLEMENTATION.md      # Technical architecture
├── MOTION-TRIGGERED-SYSTEMS.md  # Trigger system patterns
└── CLIENT-GUIDE.md        # Client integration examples
```

## Development Commands (When Implemented)

```bash
# Development
npm run dev          # Start dev server with hot reload (nodemon + ts-node)

# Building
npm run build        # Compile TypeScript to dist/
npm start           # Run compiled code from dist/

# Testing
npm test            # Run all tests with Jest
npm run test:watch  # Watch mode for tests

# Code Quality
npm run lint        # ESLint on src/**/*.ts
npm run format      # Prettier formatting
```

## WebSocket Protocol

### Client → Server
- **frame**: Binary JPEG blob or JSON with base64 frame data
- **config**: Update detection parameters

### Server → Client
- **motion_detected**: Detection result with regions, confidence, timestamp
- **error**: Error messages

Frame rate: 30 FPS (33.33ms per frame)
Recommended JPEG quality: 0.8

See `docs/CLIENT-GUIDE.md` for client implementation examples (Browser, Node.js, Python, React Native).

## Implementation Guidelines

### Adding New Algorithms

1. Extend `MotionDetectorBase` in `src/algorithms/[category]/`
2. Implement all `IMotionDetector` methods
3. Include embedded documentation via `getDocumentation()` and `getSuitableScenarios()`
4. Register in `src/algorithms/index.ts`
5. Add to `AlgorithmSelector.USE_CASE_MAP` if it's best for a use case (or as alternative)
6. Write unit tests in `tests/unit/algorithms/`
7. Add benchmark in `tests/benchmarks/`

### Algorithm Implementation Pattern

```typescript
export class YourDetector extends MotionDetectorBase {
  readonly name = 'your_algorithm'
  readonly version = '1.0.0'
  readonly description = 'What it does'
  readonly useCases = ['use-case-1', 'use-case-2']

  getDocumentation(): AlgorithmDoc {
    return {
      overview: '...',
      useWhen: ['scenario 1', 'scenario 2'],
      dontUseWhen: ['anti-pattern 1'],
      parameters: { /* param details */ },
      benchmarks: { /* performance data */ }
    }
  }

  process(frame: Frame): DetectionResult {
    // Detection logic
    // Must complete in <33ms for 30 FPS
  }
}
```

### Performance Requirements

- Frame processing: <33ms (to support 30 FPS)
- Memory footprint: <100MB per connection
- Idle CPU usage: <10% (for trigger systems)
- False negative rate: Minimize (missed detections critical)
- False positive rate: Acceptable (wastes ~100ms triggering external system)

### Motion-Triggered Systems

Implement cooldown/grace period (see `docs/MOTION-TRIGGERED-SYSTEMS.md`):
- Keep trigger active for N seconds after motion stops
- Reset timer if new motion detected during cooldown
- Prevents flickering of external systems
- Typical cooldown: 3-5 seconds

## Technology Stack

- **Runtime**: Node.js v18+
- **Language**: TypeScript v5+ (strict mode)
- **WebSocket**: `ws` library
- **Image Processing**: `sharp`
- **Testing**: Jest
- **Dev Tools**: nodemon, ts-node, ESLint, Prettier

## Configuration

Environment variables (`.env`):
```bash
PORT=8080
MOTION_SENSITIVITY=0.15
MIN_MOTION_AREA=100
FRAME_RATE=30
MAX_CONNECTIONS=100
LOG_LEVEL=info
```

TypeScript config: Target ES2022, strict mode, output to `dist/`

## Documentation Philosophy

Three-tier approach:
1. **User-facing docs** (`docs/`) - Algorithm selection, use cases, client integration
2. **Embedded docs** (in code) - `getDocumentation()` methods on each algorithm
3. **Programmatic helpers** - `AlgorithmSelector` for runtime recommendations

Keep algorithm selection simple - no complex scoring systems or ML-based selection.

## Reference Documentation

- **Algorithm Selection**: `docs/ALGORITHM.md` - Comparison table, use cases, decision tree
- **Architecture**: `docs/IMPLEMENTATION.md` - Technical design, interfaces, examples
- **Trigger Systems**: `docs/MOTION-TRIGGERED-SYSTEMS.md` - Cooldown patterns, power analysis
- **Client Integration**: `docs/CLIENT-GUIDE.md` - Browser, Node.js, Python, React Native examples

## Important Constraints

- Optimize for 30 FPS (33.33ms budget per frame)
- Prioritize low-power algorithms (target: idle 90-95% of time)
- Frame Differencing is default for trigger systems (<1ms, 5-10% CPU)
- All algorithms must be pluggable and implement full `IMotionDetector` interface
- Avoid premature optimization - measure first, optimize second
