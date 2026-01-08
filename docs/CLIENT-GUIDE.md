# Client-Side Integration Guide

## Overview

This guide shows how to connect to the motion detection WebSocket server and stream video frames at 30 Hz (30 FPS) from various client platforms.

## Quick Start

### Browser (JavaScript/TypeScript)

```javascript
// Connect to WebSocket server
const ws = new WebSocket('ws://localhost:8080')

// Get video stream from webcam
const video = document.getElementById('video')
navigator.mediaDevices.getUserMedia({
  video: {
    width: 640,
    height: 480,
    frameRate: 30
  }
})
.then(stream => {
  video.srcObject = stream
  video.play()
  startSendingFrames(video, ws)
})

function startSendingFrames(videoElement, websocket) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 480
  const ctx = canvas.getContext('2d')

  // Send frames at 30 FPS
  setInterval(() => {
    if (websocket.readyState === WebSocket.OPEN) {
      // Draw current video frame to canvas
      ctx.drawImage(videoElement, 0, 0, 640, 480)

      // Convert to JPEG and send
      canvas.toBlob(blob => {
        websocket.send(blob)
      }, 'image/jpeg', 0.8)  // 80% quality
    }
  }, 1000 / 30)  // 30 FPS = 33.33ms per frame
}

// Handle motion detection results
ws.onmessage = (event) => {
  const result = JSON.parse(event.data)

  if (result.type === 'motion_detected' && result.data.detected) {
    console.log('Motion detected!', result.data)
    // Trigger your external system here
  }
}
```

---

## Platform-Specific Implementations

### 1. Browser (Web Application)

#### HTML Setup
```html
<!DOCTYPE html>
<html>
<head>
  <title>Motion Detection Client</title>
</head>
<body>
  <h1>Motion Detection Stream</h1>

  <!-- Video preview -->
  <video id="video" width="640" height="480" autoplay></video>

  <!-- Status display -->
  <div id="status">
    <p>Connection: <span id="connection-status">Disconnected</span></p>
    <p>Motion: <span id="motion-status">None</span></p>
    <p>FPS: <span id="fps">0</span></p>
  </div>

  <button id="start-btn">Start Streaming</button>
  <button id="stop-btn" disabled>Stop Streaming</button>

  <script src="client.js"></script>
</body>
</html>
```

#### Complete JavaScript Client
```javascript
// client.js

class MotionDetectionClient {
  constructor(serverUrl, videoElement) {
    this.serverUrl = serverUrl
    this.videoElement = videoElement
    this.ws = null
    this.stream = null
    this.isStreaming = false
    this.intervalId = null

    // Canvas for frame extraction
    this.canvas = document.createElement('canvas')
    this.ctx = this.canvas.getContext('2d')

    // Statistics
    this.framesSent = 0
    this.lastFpsUpdate = Date.now()
    this.currentFps = 0

    // Configuration
    this.config = {
      width: 640,
      height: 480,
      frameRate: 30,
      quality: 0.8,  // JPEG quality (0-1)
      format: 'image/jpeg'
    }
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.serverUrl)

      this.ws.onopen = () => {
        console.log('Connected to server')
        this.updateStatus('connection-status', 'Connected', 'green')

        // Send configuration
        this.sendConfig({
          algorithm: 'frame_diff_2',
          cooldownPeriod: 3000,
          pixelThreshold: 10,
          minMotionPixels: 500
        })

        resolve()
      }

      this.ws.onclose = () => {
        console.log('Disconnected from server')
        this.updateStatus('connection-status', 'Disconnected', 'red')
        this.stop()
      }

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error)
        reject(error)
      }

      this.ws.onmessage = (event) => {
        this.handleServerMessage(event.data)
      }
    })
  }

  async startCamera() {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: this.config.width,
          height: this.config.height,
          frameRate: this.config.frameRate
        }
      })

      this.videoElement.srcObject = this.stream
      await this.videoElement.play()

      // Set canvas size
      this.canvas.width = this.config.width
      this.canvas.height = this.config.height

      console.log('Camera started')
      return true
    } catch (error) {
      console.error('Failed to start camera:', error)
      alert('Camera access denied or not available')
      return false
    }
  }

  startStreaming() {
    if (this.isStreaming) return

    this.isStreaming = true
    this.framesSent = 0
    this.lastFpsUpdate = Date.now()

    // Send frames at configured FPS
    const frameInterval = 1000 / this.config.frameRate

    this.intervalId = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.sendFrame()
      }
    }, frameInterval)

    console.log(`Started streaming at ${this.config.frameRate} FPS`)
  }

  sendFrame() {
    // Draw current video frame to canvas
    this.ctx.drawImage(
      this.videoElement,
      0, 0,
      this.config.width,
      this.config.height
    )

    // Convert to blob and send
    this.canvas.toBlob(
      (blob) => {
        if (blob && this.ws.readyState === WebSocket.OPEN) {
          // Send as binary
          this.ws.send(blob)

          // Update statistics
          this.framesSent++
          this.updateFps()
        }
      },
      this.config.format,
      this.config.quality
    )
  }

  stop() {
    this.isStreaming = false

    if (this.intervalId) {
      clearInterval(this.intervalId)
      this.intervalId = null
    }

    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop())
      this.stream = null
    }

    console.log('Stopped streaming')
  }

  disconnect() {
    this.stop()

    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
  }

  sendConfig(config) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'config',
        timestamp: Date.now(),
        data: config
      }))
    }
  }

  handleServerMessage(data) {
    try {
      const message = JSON.parse(data)

      switch (message.type) {
        case 'motion_detected':
          this.handleMotionDetection(message.data)
          break

        case 'error':
          console.error('Server error:', message.data)
          break

        case 'pong':
          // Heartbeat response
          break

        default:
          console.log('Unknown message type:', message.type)
      }
    } catch (error) {
      console.error('Failed to parse server message:', error)
    }
  }

  handleMotionDetection(data) {
    if (data.motionDetected) {
      this.updateStatus('motion-status', 'DETECTED', 'red')

      // Trigger external system
      this.onMotionDetected(data)

      // Reset status after 500ms
      setTimeout(() => {
        this.updateStatus('motion-status', 'None', 'gray')
      }, 500)
    }
  }

  onMotionDetected(data) {
    // Override this method to handle motion events
    console.log('Motion detected:', data)

    // Example: Trigger face detection
    // triggerFaceDetection()

    // Example: Send notification
    // sendNotification('Motion detected!')
  }

  updateFps() {
    const now = Date.now()
    const elapsed = now - this.lastFpsUpdate

    if (elapsed >= 1000) {
      this.currentFps = this.framesSent
      this.updateStatus('fps', this.currentFps, 'black')

      this.framesSent = 0
      this.lastFpsUpdate = now
    }
  }

  updateStatus(elementId, text, color = 'black') {
    const element = document.getElementById(elementId)
    if (element) {
      element.textContent = text
      element.style.color = color
    }
  }

  // Change configuration on the fly
  setFrameRate(fps) {
    this.config.frameRate = fps

    if (this.isStreaming) {
      // Restart streaming with new FPS
      this.stop()
      this.startStreaming()
    }
  }

  setQuality(quality) {
    this.config.quality = Math.max(0.1, Math.min(1.0, quality))
  }
}

// Usage
let client = null

document.getElementById('start-btn').addEventListener('click', async () => {
  if (!client) {
    const video = document.getElementById('video')
    client = new MotionDetectionClient('ws://localhost:8080', video)

    // Connect to server
    await client.connect()

    // Start camera
    const cameraStarted = await client.startCamera()

    if (cameraStarted) {
      // Start streaming
      client.startStreaming()

      document.getElementById('start-btn').disabled = true
      document.getElementById('stop-btn').disabled = false
    }
  }
})

document.getElementById('stop-btn').addEventListener('click', () => {
  if (client) {
    client.disconnect()
    client = null

    document.getElementById('start-btn').disabled = false
    document.getElementById('stop-btn').disabled = true
  }
})
```

---

### 2. Node.js Client (Server-to-Server)

```javascript
// node-client.js
const WebSocket = require('ws')
const fs = require('fs')
const path = require('path')

class NodeMotionClient {
  constructor(serverUrl) {
    this.serverUrl = serverUrl
    this.ws = null
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.serverUrl)

      this.ws.on('open', () => {
        console.log('Connected to motion detection server')
        resolve()
      })

      this.ws.on('message', (data) => {
        const message = JSON.parse(data)

        if (message.type === 'motion_detected') {
          console.log('Motion detected:', message.data)
        }
      })

      this.ws.on('error', reject)
    })
  }

  sendFrame(imageBuffer) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(imageBuffer)
    }
  }

  // Stream frames from video file or camera
  async streamFromImages(imagesDir, fps = 30) {
    const files = fs.readdirSync(imagesDir)
      .filter(f => f.endsWith('.jpg') || f.endsWith('.png'))
      .sort()

    const interval = 1000 / fps

    for (const file of files) {
      const imagePath = path.join(imagesDir, file)
      const imageBuffer = fs.readFileSync(imagePath)

      this.sendFrame(imageBuffer)

      await new Promise(resolve => setTimeout(resolve, interval))
    }
  }
}

// Usage
async function main() {
  const client = new NodeMotionClient('ws://localhost:8080')

  await client.connect()

  // Stream frames from directory
  await client.streamFromImages('./frames', 30)
}

main()
```

---

### 3. Python Client (OpenCV)

```python
# python_client.py
import cv2
import websocket
import json
import time
import base64
from threading import Thread

class MotionDetectionClient:
    def __init__(self, server_url, camera_index=0):
        self.server_url = server_url
        self.camera_index = camera_index
        self.ws = None
        self.cap = None
        self.is_streaming = False
        self.fps = 30

    def connect(self):
        """Connect to WebSocket server"""
        self.ws = websocket.WebSocketApp(
            self.server_url,
            on_open=self.on_open,
            on_message=self.on_message,
            on_error=self.on_error,
            on_close=self.on_close
        )

        # Run WebSocket in separate thread
        ws_thread = Thread(target=self.ws.run_forever)
        ws_thread.daemon = True
        ws_thread.start()

        time.sleep(1)  # Wait for connection

    def on_open(self, ws):
        print("Connected to server")

        # Send configuration
        config = {
            "type": "config",
            "timestamp": int(time.time() * 1000),
            "data": {
                "algorithm": "frame_diff_2",
                "pixelThreshold": 10,
                "minMotionPixels": 500
            }
        }
        ws.send(json.dumps(config))

    def on_message(self, ws, message):
        """Handle server messages"""
        try:
            data = json.loads(message)

            if data['type'] == 'motion_detected':
                if data['data']['motionDetected']:
                    print(f"Motion detected! Score: {data['data']['confidence']}")
                    # Trigger your external system here

        except json.JSONDecodeError:
            print("Failed to parse server message")

    def on_error(self, ws, error):
        print(f"WebSocket error: {error}")

    def on_close(self, ws, close_status_code, close_msg):
        print("Disconnected from server")

    def start_camera(self):
        """Initialize camera"""
        self.cap = cv2.VideoCapture(self.camera_index)

        # Set camera properties
        self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
        self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
        self.cap.set(cv2.CAP_PROP_FPS, self.fps)

        if not self.cap.isOpened():
            raise Exception("Failed to open camera")

        print("Camera started")

    def stream_frames(self):
        """Stream frames to server"""
        self.is_streaming = True
        frame_interval = 1.0 / self.fps

        frame_count = 0
        start_time = time.time()

        try:
            while self.is_streaming:
                loop_start = time.time()

                # Capture frame
                ret, frame = self.cap.read()

                if not ret:
                    print("Failed to capture frame")
                    break

                # Encode frame as JPEG
                _, buffer = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 80])

                # Send to server
                if self.ws and self.ws.sock and self.ws.sock.connected:
                    self.ws.send(buffer.tobytes(), opcode=websocket.ABNF.OPCODE_BINARY)

                frame_count += 1

                # Calculate actual FPS
                if frame_count % 30 == 0:
                    elapsed = time.time() - start_time
                    actual_fps = frame_count / elapsed
                    print(f"Streaming at {actual_fps:.2f} FPS")

                # Sleep to maintain frame rate
                elapsed = time.time() - loop_start
                sleep_time = max(0, frame_interval - elapsed)
                time.sleep(sleep_time)

        except KeyboardInterrupt:
            print("Streaming interrupted")
        finally:
            self.stop()

    def stop(self):
        """Stop streaming and release resources"""
        self.is_streaming = False

        if self.cap:
            self.cap.release()

        if self.ws:
            self.ws.close()

        print("Stopped streaming")

# Usage
if __name__ == "__main__":
    client = MotionDetectionClient("ws://localhost:8080", camera_index=0)

    client.connect()
    client.start_camera()
    client.stream_frames()
```

---

### 4. React Native (Mobile App)

```javascript
// ReactNativeClient.js
import React, { useState, useEffect, useRef } from 'react'
import { View, Text, Button } from 'react-native'
import { Camera } from 'expo-camera'

const MotionDetectionApp = () => {
  const [hasPermission, setHasPermission] = useState(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const [motionStatus, setMotionStatus] = useState('None')

  const cameraRef = useRef(null)
  const wsRef = useRef(null)
  const intervalRef = useRef(null)

  useEffect(() => {
    // Request camera permission
    (async () => {
      const { status } = await Camera.requestCameraPermissionsAsync()
      setHasPermission(status === 'granted')
    })()

    return () => {
      stopStreaming()
    }
  }, [])

  const connectWebSocket = () => {
    wsRef.current = new WebSocket('ws://192.168.1.100:8080')

    wsRef.current.onopen = () => {
      console.log('Connected to server')
    }

    wsRef.current.onmessage = (event) => {
      const message = JSON.parse(event.data)

      if (message.type === 'motion_detected' && message.data.motionDetected) {
        setMotionStatus('DETECTED')
        setTimeout(() => setMotionStatus('None'), 1000)
      }
    }

    wsRef.current.onerror = (error) => {
      console.error('WebSocket error:', error)
    }
  }

  const startStreaming = async () => {
    connectWebSocket()
    setIsStreaming(true)

    // Capture and send frames at 30 FPS
    intervalRef.current = setInterval(async () => {
      if (cameraRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.8,
          base64: true,
          skipProcessing: true
        })

        // Convert base64 to blob and send
        const blob = await fetch(`data:image/jpeg;base64,${photo.base64}`).then(r => r.blob())
        wsRef.current.send(blob)
      }
    }, 1000 / 30)  // 30 FPS
  }

  const stopStreaming = () => {
    setIsStreaming(false)

    if (intervalRef.current) {
      clearInterval(intervalRef.current)
    }

    if (wsRef.current) {
      wsRef.current.close()
    }
  }

  if (hasPermission === null) {
    return <View><Text>Requesting camera permission...</Text></View>
  }

  if (hasPermission === false) {
    return <View><Text>No access to camera</Text></View>
  }

  return (
    <View style={{ flex: 1 }}>
      <Camera
        style={{ flex: 1 }}
        ref={cameraRef}
        type={Camera.Constants.Type.back}
      />

      <View style={{ padding: 20 }}>
        <Text>Motion Status: {motionStatus}</Text>

        <Button
          title={isStreaming ? "Stop Streaming" : "Start Streaming"}
          onPress={isStreaming ? stopStreaming : startStreaming}
        />
      </View>
    </View>
  )
}

export default MotionDetectionApp
```

---

## Performance Optimization Tips

### 1. Reduce Frame Size
```javascript
// Lower resolution for motion detection
const config = {
  width: 320,   // Instead of 640
  height: 240,  // Instead of 480
  frameRate: 30
}
```

**Benefit:** 75% less data, 4× faster processing

### 2. Adjust JPEG Quality
```javascript
canvas.toBlob(blob => {
  ws.send(blob)
}, 'image/jpeg', 0.6)  // Lower quality = smaller file
```

**Quality vs Size:**
- 1.0 (100%): ~60KB per frame
- 0.8 (80%): ~25KB per frame ⭐ **Recommended**
- 0.6 (60%): ~15KB per frame
- 0.4 (40%): ~10KB per frame (artifacts visible)

### 3. Dynamic Frame Rate
```javascript
// Adjust FPS based on network conditions
let currentFps = 30

ws.addEventListener('message', (event) => {
  const latency = Date.now() - event.timestamp

  if (latency > 100) {
    currentFps = Math.max(15, currentFps - 5)  // Reduce FPS
  } else if (latency < 50) {
    currentFps = Math.min(30, currentFps + 5)  // Increase FPS
  }
})
```

### 4. Use WebCodecs API (Modern Browsers)
```javascript
// Hardware-accelerated video encoding
const encoder = new VideoEncoder({
  output: (chunk) => {
    ws.send(chunk)
  },
  error: (e) => console.error(e)
})

encoder.configure({
  codec: 'vp8',
  width: 640,
  height: 480,
  bitrate: 500000,  // 500 kbps
  framerate: 30
})
```

---

## Troubleshooting

### Problem: High Latency
**Solutions:**
- Reduce frame size (320×240)
- Lower JPEG quality (0.6-0.7)
- Reduce FPS to 15-20
- Check network bandwidth

### Problem: Frames Dropping
**Solutions:**
- Check `ws.bufferedAmount` before sending
- Implement frame skipping when buffer is full
- Use binary frames (not base64)

```javascript
function sendFrame() {
  // Check if buffer is full
  if (ws.bufferedAmount > 100000) {  // 100KB
    console.log('Buffer full, skipping frame')
    return
  }

  // Send frame
  canvas.toBlob(blob => ws.send(blob), 'image/jpeg', 0.8)
}
```

### Problem: Connection Drops
**Solutions:**
- Implement reconnection logic
- Send heartbeat pings
- Handle network changes

```javascript
function connectWithRetry(url, maxRetries = 5) {
  let retries = 0

  function connect() {
    const ws = new WebSocket(url)

    ws.onclose = () => {
      if (retries < maxRetries) {
        retries++
        console.log(`Reconnecting... (${retries}/${maxRetries})`)
        setTimeout(connect, 2000 * retries)  // Exponential backoff
      }
    }

    return ws
  }

  return connect()
}
```

---

## Example: Complete React Application

```jsx
// App.jsx
import React, { useState, useRef, useEffect } from 'react'

function App() {
  const [connected, setConnected] = useState(false)
  const [streaming, setStreaming] = useState(false)
  const [motionDetected, setMotionDetected] = useState(false)
  const [fps, setFps] = useState(0)

  const videoRef = useRef(null)
  const wsRef = useRef(null)
  const streamRef = useRef(null)
  const intervalRef = useRef(null)

  const connect = async () => {
    // Connect WebSocket
    wsRef.current = new WebSocket('ws://localhost:8080')

    wsRef.current.onopen = () => {
      setConnected(true)
      console.log('Connected')
    }

    wsRef.current.onmessage = (event) => {
      const data = JSON.parse(event.data)

      if (data.type === 'motion_detected' && data.data.motionDetected) {
        setMotionDetected(true)
        setTimeout(() => setMotionDetected(false), 500)
      }
    }

    wsRef.current.onclose = () => {
      setConnected(false)
      setStreaming(false)
    }

    // Start camera
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, frameRate: 30 }
    })

    videoRef.current.srcObject = stream
    streamRef.current = stream
  }

  const startStreaming = () => {
    setStreaming(true)

    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 480
    const ctx = canvas.getContext('2d')

    let frameCount = 0
    let lastFpsUpdate = Date.now()

    intervalRef.current = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        ctx.drawImage(videoRef.current, 0, 0, 640, 480)

        canvas.toBlob(blob => {
          wsRef.current.send(blob)
          frameCount++

          // Update FPS
          const now = Date.now()
          if (now - lastFpsUpdate >= 1000) {
            setFps(frameCount)
            frameCount = 0
            lastFpsUpdate = now
          }
        }, 'image/jpeg', 0.8)
      }
    }, 1000 / 30)
  }

  const stop = () => {
    setStreaming(false)

    if (intervalRef.current) {
      clearInterval(intervalRef.current)
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
    }

    if (wsRef.current) {
      wsRef.current.close()
    }
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>Motion Detection Client</h1>

      <video
        ref={videoRef}
        autoPlay
        style={{ width: 640, height: 480, border: '2px solid black' }}
      />

      <div style={{ marginTop: 20 }}>
        <p>Status: {connected ? '🟢 Connected' : '🔴 Disconnected'}</p>
        <p>Streaming: {streaming ? '📹 Active' : '⏸️ Paused'}</p>
        <p>Motion: {motionDetected ? '🚨 DETECTED' : '✅ None'}</p>
        <p>FPS: {fps}</p>
      </div>

      <div style={{ marginTop: 20 }}>
        {!connected && (
          <button onClick={connect}>Connect</button>
        )}

        {connected && !streaming && (
          <button onClick={startStreaming}>Start Streaming</button>
        )}

        {streaming && (
          <button onClick={stop}>Stop</button>
        )}
      </div>
    </div>
  )
}

export default App
```

---

## WebSocket Protocol Reference

### Client → Server Messages

#### 1. Frame Data (Binary)
```
Send JPEG/PNG image as binary blob
```

#### 2. Configuration (JSON)
```json
{
  "type": "config",
  "timestamp": 1234567890,
  "data": {
    "algorithm": "frame_diff_2",
    "pixelThreshold": 10,
    "minMotionPixels": 500,
    "cooldownPeriod": 3000
  }
}
```

### Server → Client Messages

#### 1. Motion Detection Result
```json
{
  "type": "motion_detected",
  "timestamp": 1234567890,
  "data": {
    "motionDetected": true,
    "triggerActive": true,
    "cooldownActive": false,
    "motionPercentage": 2.5,
    "confidence": 0.85
  }
}
```

#### 2. Error Message
```json
{
  "type": "error",
  "timestamp": 1234567890,
  "data": {
    "code": "INVALID_FRAME",
    "message": "Frame format not supported"
  }
}
```

---

## Next Steps

- See [ALGORITHM.md](./ALGORITHM.md) to choose the right motion detection algorithm
- See [MOTION-TRIGGERED-SYSTEMS.md](./MOTION-TRIGGERED-SYSTEMS.md) to understand cooldown and trigger systems
- See [IMPLEMENTATION.md](./IMPLEMENTATION.md) for server-side architecture

---

## Support

For issues and questions:
- GitHub Issues: [repository-url]
- Documentation: [docs-url]
