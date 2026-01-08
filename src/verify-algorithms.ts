/**
 * Algorithm verification script
 * Tests that all algorithms can be instantiated and accessed
 */

import { registerAlgorithms, algorithmRegistry } from './algorithms'

// Register all algorithms
registerAlgorithms()

// List all registered algorithms
console.log('\n=== Registered Motion Detection Algorithms ===\n')

const algorithms = algorithmRegistry.listAll()

algorithms.forEach((algo, index) => {
  console.log(`${index + 1}. ${algo.displayName} (${algo.name})`)
  console.log(`   Category: ${algo.category}`)
  console.log(`   Use Cases: ${algo.useCases.join(', ')}`)
  console.log(`   Performance: ${algo.performance.avgProcessingTime}ms avg`)
  console.log('')
})

console.log(`Total algorithms: ${algorithms.length}`)

// Test instantiation
console.log('\n=== Testing Algorithm Instantiation ===\n')

algorithms.forEach((algo) => {
  try {
    const instance = algorithmRegistry.create(algo.name)
    const config = instance.getDefaultConfig()
    console.log(`✅ ${algo.name} - instantiated successfully`)
    console.log(`   Default sensitivity: ${config.sensitivity}`)
    console.log(`   Default minMotionArea: ${config.minMotionArea}`)
  } catch (error) {
    console.log(`❌ ${algo.name} - failed: ${error}`)
  }
  console.log('')
})

console.log('Verification complete!\n')
